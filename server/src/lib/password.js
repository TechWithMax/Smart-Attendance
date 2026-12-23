import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export const hashPassword = (pw) => bcrypt.hash(pw, 11);
export const checkPassword = (pw, hash) => bcrypt.compare(pw, hash);
// Valid bcrypt hash used to keep login timing similar when the email is unknown.
export const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 11);

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
export function tempPassword(len = 12) {
  const bytes = crypto.randomBytes(len);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}
