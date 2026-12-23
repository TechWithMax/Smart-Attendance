import { Router } from 'express';
import { z } from 'zod';
import { Subsidiary } from '../models/Subsidiary.js';
import { requireAuth, requireRole, blockIfMustChangePassword } from '../middleware/auth.js';
import { notFound } from '../lib/errors.js';

const r = Router();
r.use(requireAuth, blockIfMustChangePassword);

const dto = (s) => ({ id: String(s._id), name: s.name, code: s.code, active: s.active });

r.get('/', async (req, res) => {
  const filter = req.user.role === 'super_admin' ? {} : { _id: req.user.subsidiary };
  const list = await Subsidiary.find(filter).sort('name');
  res.json({ items: list.map(dto) });
});

const createSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(2).max(20).regex(/^[A-Za-z0-9_-]+$/),
});

r.post('/', requireRole('super_admin'), async (req, res) => {
  const s = await Subsidiary.create(createSchema.parse(req.body));
  res.status(201).json(dto(s));
});

r.patch('/:id', requireRole('super_admin'), async (req, res) => {
  const patch = createSchema.partial().extend({ active: z.boolean().optional() }).parse(req.body);
  const s = await Subsidiary.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators: true });
  if (!s) throw notFound();
  res.json(dto(s));
});

export default r;
