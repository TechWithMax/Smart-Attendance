import { Router } from 'express';
import express from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Office } from '../models/Office.js';
import { Subsidiary } from '../models/Subsidiary.js';
import { requireAuth, requireRole, blockIfMustChangePassword, subsidiaryScope, assertCanManage } from '../middleware/auth.js';
import { notFound, badRequest, forbidden } from '../lib/errors.js';
import { hashPassword, tempPassword } from '../lib/password.js';
import { userDto } from '../lib/dto.js';
import { parseCsv } from '../lib/csv.js';

const r = Router();
r.use(requireAuth, blockIfMustChangePassword, requireRole('super_admin', 'hr_admin'));

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

r.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const filter = { ...subsidiaryScope(req.user) };
  if (req.query.subsidiary && req.user.role === 'super_admin') filter.subsidiary = req.query.subsidiary;
  if (req.query.role) filter.role = String(req.query.role);
  if (req.query.office) filter.offices = req.query.office;
  // face=pending → not registered yet; face=registered → registered
  if (req.query.face === 'pending') filter['face.enrolledAt'] = { $exists: false };
  if (req.query.face === 'registered') filter['face.enrolledAt'] = { $exists: true };
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 60)), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { employeeId: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort('name').skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ items: items.map(userDto), total, page, limit });
});

const createSchema = z.object({
  employeeId: z.string().min(1).max(40),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  role: z.enum(['hr_admin', 'employee']).default('employee'),
  subsidiary: z.string().min(1),
  offices: z.array(z.string()).default([]),
  password: z.string().min(8).max(200).optional(),
});

/** Every assigned office must belong to the user's subsidiary. */
async function assertOfficesInSubsidiary(officeIds, subsidiaryId) {
  if (!officeIds.length) return;
  const n = await Office.countDocuments({ _id: { $in: officeIds }, subsidiary: subsidiaryId });
  if (n !== new Set(officeIds.map(String)).size) throw badRequest('Offices must belong to the employee\'s subsidiary.', 'office_mismatch');
}

function assertCanGrantRole(actor, role) {
  if (role === 'hr_admin' && actor.role !== 'super_admin') throw forbidden('Only a super admin can create HR admins.');
}

r.post('/', async (req, res) => {
  const body = createSchema.parse(req.body);
  assertCanManage(req.user, body.subsidiary);
  assertCanGrantRole(req.user, body.role);
  if (!(await Subsidiary.exists({ _id: body.subsidiary }))) throw badRequest('Unknown subsidiary');
  await assertOfficesInSubsidiary(body.offices, body.subsidiary);
  const temp = body.password ?? tempPassword();
  const u = await User.create({
    ...body,
    email: body.email.toLowerCase(),
    passwordHash: await hashPassword(temp),
    mustChangePassword: true,
  });
  // The temporary password is shown exactly once.
  res.status(201).json({ user: userDto(u), temporaryPassword: temp });
});

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  email: z.string().email().optional(),
  employeeId: z.string().min(1).max(40).optional(),
  offices: z.array(z.string()).optional(),
  active: z.boolean().optional(),
});

async function loadManaged(req) {
  const u = await User.findById(req.params.id);
  if (!u) throw notFound();
  if (u.role === 'super_admin' && req.user.role !== 'super_admin') throw forbidden();
  assertCanManage(req.user, u.subsidiary);
  if (u.role === 'hr_admin' && req.user.role !== 'super_admin') throw forbidden();
  return u;
}

r.patch('/:id', async (req, res) => {
  const u = await loadManaged(req);
  const patch = patchSchema.parse(req.body);
  if (patch.active === false && String(u._id) === String(req.user._id)) throw badRequest('You cannot deactivate yourself.');
  if (patch.offices) await assertOfficesInSubsidiary(patch.offices, u.subsidiary);
  if (patch.email) patch.email = patch.email.toLowerCase();
  Object.assign(u, patch);
  await u.save();
  res.json({ user: userDto(u) });
});

r.post('/:id/reset-password', async (req, res) => {
  const u = await loadManaged(req);
  const temp = tempPassword();
  u.passwordHash = await hashPassword(temp);
  u.mustChangePassword = true;
  await u.save();
  res.json({ temporaryPassword: temp });
});

/** Erase the enrolled face (e.g. appearance change, left the company, withdrawn consent). */
r.delete('/:id/face', async (req, res) => {
  const u = await loadManaged(req);
  u.face = { samples: 0 };
  u.set('face.encrypted', undefined);
  await u.save();
  res.json({ user: userDto(u) });
});

/**
 * Bulk import employees. Body: raw CSV (Content-Type: text/csv).
 * Columns: employee_id,name,email,subsidiary_code,office_codes,role
 * `office_codes` is semicolon-separated. Existing employee_ids are skipped, not overwritten.
 * Response includes each new person's one-time temporary password.
 */
r.post('/import', express.text({ type: ['text/csv', 'text/plain'], limit: '2mb' }), async (req, res) => {
  if (typeof req.body !== 'string' || !req.body.trim()) throw badRequest('Send the CSV as the request body (Content-Type: text/csv).');
  let rows;
  try {
    rows = parseCsv(req.body);
  } catch (e) {
    throw badRequest(`Could not read CSV: ${e.message}`, 'bad_csv');
  }
  if (rows.length > 2000) throw badRequest('Maximum 2000 rows per import.');

  const subs = new Map((await Subsidiary.find()).map((s) => [s.code, s]));
  const offices = await Office.find().lean();
  const officeByCode = new Map(offices.map((o) => [o.code, o]));
  const result = { created: [], skipped: [], errors: [] };

  for (const [i, row] of rows.entries()) {
    const line = i + 2;
    try {
      const sub = subs.get(String(row.subsidiary_code || '').toUpperCase());
      if (!sub) throw new Error(`Unknown subsidiary_code "${row.subsidiary_code}"`);
      const codes = (row.office_codes || '').split(';').map((s) => s.trim().toUpperCase()).filter(Boolean);
      const officeIds = codes.map((c) => {
        const o = officeByCode.get(c);
        if (!o) throw new Error(`Unknown office code "${c}"`);
        if (String(o.subsidiary) !== String(sub._id)) throw new Error(`Office ${c} is not in subsidiary ${sub.code}`);
        return String(o._id);
      });
      const input = createSchema.parse({
        employeeId: row.employee_id,
        name: row.name,
        email: row.email,
        role: row.role || 'employee',
        subsidiary: String(sub._id),
        offices: officeIds,
      });
      assertCanManage(req.user, input.subsidiary);
      assertCanGrantRole(req.user, input.role);
      if (await User.exists({ $or: [{ employeeId: input.employeeId }, { email: input.email.toLowerCase() }] })) {
        result.skipped.push({ line, employeeId: input.employeeId, reason: 'employee_id or email already exists' });
        continue;
      }
      const temp = tempPassword();
      await User.create({ ...input, email: input.email.toLowerCase(), passwordHash: await hashPassword(temp), mustChangePassword: true });
      result.created.push({ line, employeeId: input.employeeId, email: input.email.toLowerCase(), temporaryPassword: temp });
    } catch (e) {
      const msg = e.issues ? e.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') : e.message;
      result.errors.push({ line, employeeId: row.employee_id, message: msg });
    }
  }
  res.json(result);
});

export default r;
