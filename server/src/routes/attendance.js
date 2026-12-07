import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Office } from '../models/Office.js';
import { Attendance } from '../models/Attendance.js';
import { Challenge } from '../models/Challenge.js';
import { requireAuth, requireRole, blockIfMustChangePassword, subsidiaryScope } from '../middleware/auth.js';
import { HttpError, badRequest, tooMany } from '../lib/errors.js';
import { config } from '../config.js';
import { decryptJson } from '../lib/crypto.js';
import { isValidDescriptor, matchFace, euclidean } from '../lib/face.js';
import { evaluateLocation } from '../lib/location.js';
import { validatePunch, pickTurn, turnSatisfied, isFrontalYaw } from '../lib/punch.js';
import { localDateKey } from '../lib/time.js';
import { toCsv } from '../lib/csv.js';
import { ensureSwept } from '../services/autoClockOut.js';

const r = Router();
r.use(requireAuth, blockIfMustChangePassword);

/** Step 1: ask for a one-time challenge: which way to turn the head for the second photo. */
r.post('/challenge', async (req, res) => {
  if (!req.user.face?.enrolledAt) throw new HttpError(409, 'Enrol your face first.', 'face_not_enrolled');
  await Challenge.deleteMany({ user: req.user._id, usedAt: null }); // one open challenge per user
  const c = await Challenge.create({
    user: req.user._id,
    nonce: crypto.randomBytes(16).toString('hex'),
    actions: [pickTurn()],
    expiresAt: new Date(Date.now() + config.challengeTtlS * 1000),
  });
  res.json({ challengeId: c.nonce, actions: c.actions, expiresInSeconds: config.challengeTtlS });
});

const punchSchema = z.object({
  type: z.enum(['in', 'out']),
  challengeId: z.string().length(32),
  // photos[0]: facing the camera. photos[1]: head turned the way the challenge asked.
  photos: z.tuple([
    z.object({ descriptor: z.array(z.number()), yaw: z.number().min(-3).max(4) }),
    z.object({ descriptor: z.array(z.number()), yaw: z.number().min(-3).max(4) }),
  ]),
  location: z
    .object({
      lat: z.number(),
      lng: z.number(),
      accuracy: z.number(),
      timestamp: z.number(), // ms epoch of the GPS fix (Geolocation API `position.timestamp`)
    })
    .nullable()
    .optional(),
  deviceId: z.string().max(100).optional(),
});

/** Record a rejected attempt (audit trail + face-attempt lockout) and tell the client why. */
async function reject(req, { type, reason, message, status = 422, extra, gps }) {
  const now = new Date();
  await Attendance.create({
    user: req.user._id,
    subsidiary: req.user.subsidiary,
    type,
    status: 'rejected',
    reason,
    at: now,
    date: localDateKey(now, config.timezone),
    ip: req.ip,
    gps,
    deviceId: req.body?.deviceId,
    userAgent: req.get('user-agent')?.slice(0, 300),
  });
  throw new HttpError(status, message, reason, extra);
}

/** Step 2: submit the face + location and clock in/out. */
r.post('/punch', async (req, res) => {
  const body = punchSchema.parse(req.body);
  await ensureSwept(); // so a missed 6 pm auto clock-out is applied before we decide anything
  const user = await User.findById(req.user._id).select('+face.encrypted');
  if (!user.face?.enrolledAt) throw new HttpError(409, 'Enrol your face first.', 'face_not_enrolled');
  const gps = body.location ? { lat: body.location.lat, lng: body.location.lng, accuracy: body.location.accuracy } : undefined;
  const fail = (o) => reject(req, { type: body.type, gps, ...o });

  // Too many recent wrong-face attempts → temporary lock (brute-force / impersonation guard).
  const since = new Date(Date.now() - config.failedAttemptWindowMin * 60_000);
  const recentFails = await Attendance.countDocuments({
    user: user._id,
    status: 'rejected',
    reason: { $in: ['face_mismatch', 'liveness_failed'] },
    at: { $gte: since },
  });
  if (recentFails >= config.maxFailedFaceAttempts) {
    throw tooMany(`Too many failed attempts. Try again in ${config.failedAttemptWindowMin} minutes or contact HR.`);
  }

  // The challenge is single-use and consumed atomically, so a captured request cannot be replayed.
  const challenge = await Challenge.findOneAndUpdate(
    { nonce: body.challengeId, user: user._id, usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } },
  );
  if (!challenge) throw badRequest('Challenge expired or already used. Start again.', 'invalid_challenge');

  const [straight, turned] = body.photos;
  const poseOk = isFrontalYaw(straight.yaw) && turnSatisfied(challenge.actions[0], turned.yaw);
  // Two identical captures cannot be a straight shot and a turned shot of a live head.
  const identical = isValidDescriptor(straight.descriptor) && isValidDescriptor(turned.descriptor) && euclidean(straight.descriptor, turned.descriptor) < 0.01;
  if (!poseOk || identical) {
    return fail({ reason: 'liveness_failed', message: 'Take the first photo facing the camera, then turn your head the way the screen says for the second.' });
  }

  // Face match is done here on the server against the encrypted template.
  if (!isValidDescriptor(straight.descriptor) || !isValidDescriptor(turned.descriptor)) throw badRequest('Invalid face data.', 'bad_descriptor');
  const templates = decryptJson(user.face.encrypted, config.faceKey);
  const { matched, distance } = matchFace(straight.descriptor, templates, config.faceMatchThreshold);
  // The turned photo only has to be the same person as the straight one.
  const sameFace = euclidean(straight.descriptor, turned.descriptor) <= config.faceTurnThreshold;
  if (!matched || !sameFace) {
    return fail({ reason: 'face_mismatch', message: 'Face not recognised. Try again in good light.' });
  }

  // Location: GPS inside an assigned office OR on that office's company network.
  const offices = await Office.find({ _id: { $in: user.offices }, active: true, subsidiary: user.subsidiary }).lean();
  const loc = evaluateLocation({
    offices,
    ip: req.ip,
    gps: body.location ?? null,
    now: Date.now(),
    limits: { maxAccuracyM: config.gpsMaxAccuracyM, maxAgeS: config.gpsMaxAgeS },
  });
  if (!loc.allowed) {
    return fail({ reason: loc.reason, message: loc.message, extra: loc.nearestMeters != null ? { nearestOfficeMeters: loc.nearestMeters } : undefined });
  }

  // In/out rules: once in and once out per day.
  const now = new Date();
  const dateKey = localDateKey(now, config.timezone);
  const [last, todays] = await Promise.all([
    Attendance.findOne({ user: user._id, status: 'accepted' }).sort('-at').lean(),
    Attendance.find({ user: user._id, status: 'accepted', date: dateKey }).select('type').lean(),
  ]);
  const today = { in: todays.some((r) => r.type === 'in'), out: todays.some((r) => r.type === 'out') };
  const problem = validatePunch({ type: body.type, last, today, now: now.getTime(), minIntervalS: config.minPunchIntervalS });
  if (problem) return fail({ reason: problem.code, message: problem.message, status: 409 });

  let rec;
  try {
    rec = await Attendance.create({
      user: user._id,
      subsidiary: user.subsidiary,
      office: loc.office._id,
      type: body.type,
      status: 'accepted',
      at: now,
      date: dateKey,
      method: loc.method,
      distanceMeters: loc.distanceMeters ?? undefined,
      faceDistance: Number(distance.toFixed(4)),
      ip: req.ip,
      gps,
      deviceId: body.deviceId,
      userAgent: req.get('user-agent')?.slice(0, 300),
    });
  } catch (e) {
    // The unique index caught a simultaneous duplicate.
    if (e?.code === 11000) {
      const reason = body.type === 'in' ? 'already_in_today' : 'already_out_today';
      return fail({ reason, message: `You have already clocked ${body.type} today.`, status: 409 });
    }
    throw e;
  }

  res.status(201).json({
    id: String(rec._id),
    type: rec.type,
    at: rec.at,
    office: { id: String(loc.office._id), name: loc.office.name },
    method: loc.method,
  });
});

const recDto = (a) => ({
  id: String(a._id),
  type: a.type,
  status: a.status,
  reason: a.reason,
  at: a.at,
  date: a.date,
  method: a.method,
  auto: !!a.auto,
  office: a.office ? { id: String(a.office._id ?? a.office), name: a.office.name } : null,
  user: a.user?.name ? { id: String(a.user._id), name: a.user.name, employeeId: a.user.employeeId } : String(a.user?._id ?? a.user),
  subsidiary: a.subsidiary ? { id: String(a.subsidiary._id ?? a.subsidiary), name: a.subsidiary.name } : null,
});

/** The employee's own recent records (accepted only). */
r.get('/me', async (req, res) => {
  await ensureSwept();
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  const items = await Attendance.find({ user: req.user._id, status: 'accepted' }).sort('-at').limit(limit).populate('office', 'name');
  const last = items[0];
  const dateKey = localDateKey(new Date(), config.timezone);
  const todays = items.filter((a) => a.date === dateKey);
  const at = (t) => todays.find((a) => a.type === t)?.at ?? null;
  res.json({ items: items.map(recDto), clockedIn: last?.type === 'in', today: { in: at('in'), out: at('out') }, autoClockOut: config.autoClockOutTime });
});

const dateRe = /^\d{4}-\d{2}-\d{2}$/;

function reportFilter(req) {
  const f = { ...subsidiaryScope(req.user) };
  const q = req.query;
  if (q.subsidiary && req.user.role === 'super_admin') f.subsidiary = q.subsidiary;
  if (q.office) f.office = q.office;
  if (q.user) f.user = q.user;
  if (q.type === 'in' || q.type === 'out') f.type = q.type;
  f.status = q.status === 'rejected' ? 'rejected' : 'accepted';
  if (q.from || q.to) {
    if ((q.from && !dateRe.test(q.from)) || (q.to && !dateRe.test(q.to))) throw badRequest('from/to must be YYYY-MM-DD');
    f.date = {};
    if (q.from) f.date.$gte = q.from;
    if (q.to) f.date.$lte = q.to;
  }
  return f;
}

const admin = requireRole('super_admin', 'hr_admin');

r.get('/', admin, async (req, res) => {
  await ensureSwept();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const f = reportFilter(req);
  const [items, total] = await Promise.all([
    Attendance.find(f).sort('-at').skip((page - 1) * limit).limit(limit)
      .populate('user', 'name employeeId').populate('office', 'name').populate('subsidiary', 'name'),
    Attendance.countDocuments(f),
  ]);
  res.json({ items: items.map(recDto), total, page, limit });
});

r.get('/export.csv', admin, async (req, res) => {
  await ensureSwept();
  const f = reportFilter(req);
  const items = await Attendance.find(f).sort('at').limit(50_000)
    .populate('user', 'name employeeId').populate('office', 'name').populate('subsidiary', 'name').lean();
  const headers = ['date', 'time', 'employee_id', 'name', 'subsidiary', 'office', 'type', 'method', 'status', 'reason'];
  const rows = items.map((a) => ({
    date: a.date,
    time: new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(a.at),
    employee_id: a.user?.employeeId,
    name: a.user?.name,
    subsidiary: a.subsidiary?.name,
    office: a.office?.name,
    type: a.type,
    method: a.method,
    status: a.status,
    reason: a.reason,
  }));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="attendance.csv"');
  res.send(toCsv(headers, rows));
});

export default r;
