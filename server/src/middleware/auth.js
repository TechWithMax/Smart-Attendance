import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { unauthorized, forbidden } from '../lib/errors.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/** Verifies the bearer token and loads the (still active) user on every request. */
export async function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw unauthorized();
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw unauthorized('Session expired. Please sign in again.', 'token_invalid');
  }
  const user = await User.findById(payload.sub);
  if (!user || !user.active) throw unauthorized('Account disabled or removed', 'account_inactive');
  req.user = user;
  next();
}

export const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden();
  next();
};

/** Blocks everything except password change until the temporary password is replaced. */
export function blockIfMustChangePassword(req, _res, next) {
  if (req.user.mustChangePassword) {
    throw forbidden('You must change your temporary password first.', 'password_change_required');
  }
  next();
}

/** Mongo filter restricting a collection to what this admin may see. */
export function subsidiaryScope(user, field = 'subsidiary') {
  return user.role === 'super_admin' ? {} : { [field]: user.subsidiary };
}

/** Throws unless the admin may manage records belonging to `subsidiaryId`. */
export function assertCanManage(user, subsidiaryId) {
  if (user.role === 'super_admin') return;
  if (!subsidiaryId || String(subsidiaryId) !== String(user.subsidiary)) throw forbidden();
}
