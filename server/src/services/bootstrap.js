import { User } from '../models/User.js';
import { config } from '../config.js';
import { hashPassword } from '../lib/password.js';

/** Create the first super admin from env when the database has no users. */
export async function ensureSuperAdmin() {
  if (await User.estimatedDocumentCount()) return;
  const { bootstrapAdminEmail: email, bootstrapAdminPassword: pw } = config;
  if (!email || !pw) {
    console.warn('No users exist and BOOTSTRAP_ADMIN_EMAIL/PASSWORD are not set; nobody can sign in.');
    return;
  }
  await User.create({
    employeeId: 'ADMIN',
    name: 'Group Administrator',
    email,
    role: 'super_admin',
    passwordHash: await hashPassword(pw),
    mustChangePassword: true,
  });
  console.log(`Created super admin ${email} (must change password on first sign-in).`);
}
