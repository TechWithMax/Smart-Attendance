import 'dotenv/config';
import crypto from 'node:crypto';

const env = process.env;
const isProd = env.NODE_ENV === 'production';

function required(name) {
  const v = env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

const num = (name, def) => {
  const v = env[name];
  if (v === undefined || v === '') return def;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number`);
  return n;
};

// Daily automatic clock-out time (HH:MM in TIMEZONE). Set AUTO_CLOCKOUT_TIME to "off" to disable.
function clockTime(name, def) {
  const v = process.env[name];
  if (v === undefined) return def;
  if (v === '' || v.toLowerCase() === 'off') return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Error(`${name} must look like 18:00 (or "off")`);
  return v;
}

const jwtSecret = isProd ? required('JWT_SECRET') : env.JWT_SECRET || 'dev-only-secret';

let faceKey;
if (env.FACE_ENC_KEY) {
  const k = env.FACE_ENC_KEY;
  if (/^[0-9a-fA-F]{64}$/.test(k)) faceKey = Buffer.from(k, 'hex');
  else if (k.length >= 32) faceKey = crypto.createHash('sha256').update(k).digest(); // any high-entropy secret
  else throw new Error('FACE_ENC_KEY must be at least 32 characters (or 64 hex characters)');
} else if (isProd) {
  throw new Error('FACE_ENC_KEY is required in production');
} else {
  faceKey = crypto.createHash('sha256').update(`dev:${jwtSecret}`).digest();
}

export const config = {
  isProd,
  port: num('PORT', 4000),
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/SmartAttendance',
  jwtSecret,
  jwtExpiresIn: env.JWT_EXPIRES_IN || '12h',
  faceKey,
  clientOrigins: (env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  trustProxy: env.TRUST_PROXY === undefined ? 0 : Number.isNaN(Number(env.TRUST_PROXY)) ? env.TRUST_PROXY : Number(env.TRUST_PROXY),
  timezone: env.TIMEZONE || 'Africa/Accra',
  autoClockOutTime: clockTime('AUTO_CLOCKOUT_TIME', '18:00'),
  faceMatchThreshold: num('FACE_MATCH_THRESHOLD', 0.5),
  // Looser: the head-turned photo is only compared with the straight photo (same person?), and turned faces embed less tightly.
  faceTurnThreshold: num('FACE_TURN_THRESHOLD', 0.6),
  gpsMaxAccuracyM: num('GPS_MAX_ACCURACY_M', 100),
  gpsMaxAgeS: num('GPS_MAX_AGE_S', 60),
  challengeTtlS: num('CHALLENGE_TTL_S', 120),
  minPunchIntervalS: num('MIN_PUNCH_INTERVAL_S', 60),
  maxFailedFaceAttempts: num('MAX_FAILED_FACE_ATTEMPTS', 5),
  failedAttemptWindowMin: num('FAILED_ATTEMPT_WINDOW_MIN', 15),
  bootstrapAdminEmail: env.BOOTSTRAP_ADMIN_EMAIL,
  bootstrapAdminPassword: env.BOOTSTRAP_ADMIN_PASSWORD,
};
