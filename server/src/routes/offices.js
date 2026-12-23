import { Router } from 'express';
import express from 'express';
import { z } from 'zod';
import { Office } from '../models/Office.js';
import { Subsidiary } from '../models/Subsidiary.js';
import { requireAuth, requireRole, blockIfMustChangePassword, subsidiaryScope, assertCanManage } from '../middleware/auth.js';
import { notFound, badRequest } from '../lib/errors.js';
import { normalizeCidr } from '../lib/network.js';
import { parseCsv } from '../lib/csv.js';
import { checkUsable, mergeOfficeRow, parseFlag } from '../lib/officeImport.js';

const r = Router();
r.use(requireAuth, blockIfMustChangePassword);

const dto = (o) => ({
  id: String(o._id),
  subsidiary: String(o.subsidiary._id ?? o.subsidiary),
  name: o.name,
  code: o.code,
  address: o.address,
  location: o.location?.lat != null ? { lat: o.location.lat, lng: o.location.lng } : null,
  radiusMeters: o.radiusMeters,
  allowedCidrs: o.allowedCidrs,
  allowGps: o.allowGps,
  allowNetwork: o.allowNetwork,
  active: o.active,
});

const cidrList = z.array(z.string()).transform((arr, ctx) => {
  const out = [];
  for (const c of arr) {
    const n = normalizeCidr(c);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: `Invalid IP/CIDR: ${c}` });
      return z.NEVER;
    }
    out.push(n);
  }
  return out;
});

const base = z.object({
  subsidiary: z.string().min(1),
  name: z.string().min(1).max(160),
  code: z.string().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/),
  address: z.string().max(300).optional(),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable().optional(),
  radiusMeters: z.number().min(10).max(5000).optional(),
  allowedCidrs: cidrList.optional(),
  allowGps: z.boolean().optional(),
  allowNetwork: z.boolean().optional(),
  active: z.boolean().optional(),
});

r.get('/', async (req, res) => {
  const filter = { ...subsidiaryScope(req.user) };
  if (req.query.subsidiary && req.user.role === 'super_admin') filter.subsidiary = req.query.subsidiary;
  if (req.user.role === 'employee') {
    filter._id = { $in: req.user.offices };
    filter.subsidiary = req.user.subsidiary;
  }
  const list = await Office.find(filter).sort('name');
  res.json({ items: list.map(dto) });
});

const admin = requireRole('super_admin', 'hr_admin');

r.post('/', admin, async (req, res) => {
  const body = base.parse(req.body);
  assertCanManage(req.user, body.subsidiary);
  checkUsable({ allowGps: true, allowNetwork: false, ...body });
  if (!(await Subsidiary.exists({ _id: body.subsidiary }))) throw badRequest('Unknown subsidiary');
  const o = await Office.create({ ...body, location: body.location ?? undefined });
  res.status(201).json(dto(o));
});

r.patch('/:id', admin, async (req, res) => {
  const o = await Office.findById(req.params.id);
  if (!o) throw notFound();
  assertCanManage(req.user, o.subsidiary);
  const patch = base.omit({ subsidiary: true }).partial().parse(req.body);
  Object.assign(o, patch);
  if (patch.location === null) o.location = undefined;
  checkUsable(o);
  await o.save();
  res.json(dto(o));
});

/**
 * Bulk import (upsert by office code). Body: raw CSV (Content-Type: text/csv).
 * Columns: subsidiary_code,name,code,address,lat,lng,radius_m,cidrs,allow_gps,allow_network
 * `cidrs` is semicolon-separated. Rows are independent: bad rows are reported, good rows saved.
 */
r.post('/import', admin, express.text({ type: ['text/csv', 'text/plain'], limit: '2mb' }), async (req, res) => {
  if (typeof req.body !== 'string' || !req.body.trim()) throw badRequest('Send the CSV as the request body (Content-Type: text/csv).');
  let rows;
  try {
    rows = parseCsv(req.body);
  } catch (e) {
    throw badRequest(`Could not read CSV: ${e.message}`, 'bad_csv');
  }
  if (rows.length > 5000) throw badRequest('Maximum 5000 rows per import.');

  const subs = new Map((await Subsidiary.find()).map((s) => [s.code, s]));
  const result = { created: 0, updated: 0, errors: [], warnings: [] };

  for (const [i, row] of rows.entries()) {
    const line = i + 2; // header is line 1
    try {
      const sub = subs.get(String(row.subsidiary_code || '').toUpperCase());
      if (!sub) throw new Error(`Unknown subsidiary_code "${row.subsidiary_code}"`);
      assertCanManage(req.user, sub._id);
      const blank = (v) => v === undefined || String(v).trim() === '';
      const hasCoords = !blank(row.lat) && !blank(row.lng);
      // Only what the row actually contains; blank cells stay undefined (network columns are optional).
      const input = base.parse({
        subsidiary: String(sub._id),
        name: row.name,
        code: row.code,
        address: blank(row.address) ? undefined : row.address,
        location: hasCoords ? { lat: Number(row.lat), lng: Number(row.lng) } : undefined,
        radiusMeters: blank(row.radius_m) ? undefined : Number(row.radius_m),
        allowedCidrs: blank(row.cidrs) ? undefined : row.cidrs.split(';').map((x) => x.trim()).filter(Boolean),
        allowGps: parseFlag(row.allow_gps),
        allowNetwork: parseFlag(row.allow_network),
      });
      const code = input.code.toUpperCase();
      const existing = await Office.findOne({ code });
      if (existing) assertCanManage(req.user, existing.subsidiary);
      const { values, warnings } = mergeOfficeRow(existing, input);
      delete values.subsidiary; // never move an existing office between subsidiaries
      if (existing) {
        Object.assign(existing, values);
        checkUsable(existing);
        await existing.save();
        result.updated++;
      } else {
        const doc = { subsidiary: sub._id, ...values };
        checkUsable(doc);
        await Office.create(doc);
        result.created++;
      }
      for (const message of warnings) result.warnings.push({ line, code, message });
    } catch (e) {
      const msg = e.issues ? e.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') : e.message;
      result.errors.push({ line, code: row.code, message: msg });
    }
  }
  res.json(result);
});

export default r;
