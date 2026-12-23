import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import subsidiaryRoutes from './routes/subsidiaries.js';
import officeRoutes from './routes/offices.js';
import userRoutes from './routes/users.js';
import faceRoutes from './routes/face.js';
import attendanceRoutes from './routes/attendance.js';

export function createApp() {
  const app = express();
  // Needed so req.ip is the real client IP behind a proxy; the company-network check depends on it.
  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.clientOrigins, credentials: false }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  const limiter = (windowMs, max) =>
    rateLimit({ windowMs, limit: max, standardHeaders: true, legacyHeaders: false,
      message: { error: { code: 'rate_limited', message: 'Too many requests. Slow down.' } } });

  app.use('/api/auth/login', limiter(15 * 60_000, 20));
  app.use('/api/attendance/punch', limiter(60_000, 10));
  app.use('/api', limiter(60_000, 300));

  app.use('/api/auth', authRoutes);
  app.use('/api/subsidiaries', subsidiaryRoutes);
  app.use('/api/offices', officeRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/face', faceRoutes);
  app.use('/api/attendance', attendanceRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
