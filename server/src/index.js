import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { ensureSuperAdmin } from './services/bootstrap.js';
import { startAutoClockOutScheduler } from './services/autoClockOut.js';

await mongoose.connect(config.mongoUri);
await ensureSuperAdmin();
startAutoClockOutScheduler();

const app = createApp();
app.listen(config.port, () => console.log(`Attendance API listening on :${config.port}`));
