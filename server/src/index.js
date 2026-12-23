import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { ensureSuperAdmin } from './services/bootstrap.js';
import { startAutoClockOutScheduler } from './services/autoClockOut.js';

await mongoose.connect(config.mongoUri);
await ensureSuperAdmin();
startAutoClockOutScheduler();

const app = createApp();

const PORT = process.env.PORT || config.port || 3000;

app.listen(PORT, () => {
  console.log(`Attendance API listening on :${PORT}`);
});