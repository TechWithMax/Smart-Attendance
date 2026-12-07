import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { checkPassword, hashPassword, DUMMY_HASH } from '../lib/password.js';
import { unauthorized, badRequest } from '../lib/errors.js';
import { userDto } from '../lib/dto.js';

const r = Router();

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1).max(200) });

r.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  const ok = await checkPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.active) throw unauthorized('Incorrect email or password', 'bad_credentials');
  res.json({ token: signToken(user), user: userDto(user) });
});

// The IP the server sees for this request. Admins use it to fill an office's company-network range.
r.get('/my-ip', requireAuth, (req, res) => res.json({ ip: req.ip }));

r.get('/me', requireAuth, (req, res) => res.json({ user: userDto(req.user) }));

const pwSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});

r.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = pwSchema.parse(req.body);
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await checkPassword(currentPassword, user.passwordHash))) {
    throw unauthorized('Current password is incorrect', 'bad_credentials');
  }
  if (currentPassword === newPassword) throw badRequest('Choose a different password', 'same_password');
  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  await user.save();
  res.json({ ok: true });
});

export default r;
