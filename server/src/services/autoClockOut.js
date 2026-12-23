import { Attendance } from '../models/Attendance.js';
import { config } from '../config.js';
import { planAutoClockOuts } from './autoClockOutPlan.js';

const LOOKBACK_MS = 14 * 24 * 3600 * 1000;
let lastRun = 0;
let inflight = null;

/** Close every open clock-in whose daily cutoff has passed. Idempotent: safe to run any time, any number of times. */
export async function runAutoClockOut(now = new Date()) {
  if (!config.autoClockOutTime) return 0;
  const lasts = await Attendance.aggregate([
    { $match: { status: 'accepted', at: { $gte: new Date(now.getTime() - LOOKBACK_MS) } } },
    { $sort: { at: -1 } },
    { $group: { _id: '$user', last: { $first: '$$ROOT' } } },
    { $match: { 'last.type': 'in' } },
    { $replaceRoot: { newRoot: '$last' } },
  ]);
  const plan = planAutoClockOuts(lasts, now, { time: config.autoClockOutTime, timeZone: config.timezone });
  let made = 0;
  for (const doc of plan) {
    try {
      await Attendance.create(doc);
      made++;
    } catch (e) {
      if (e?.code !== 11000) throw e; // already has a clock-out for that day: nothing to do
    }
  }
  if (made) console.log(`Auto clock-out: closed ${made} open clock-in(s).`);
  return made;
}

/**
 * Run the sweep if it has not run in the last `maxAgeMs`. Called before anything that reads or writes
 * attendance, so records are correct even if the server was asleep at the cutoff time (free hosting).
 */
export function ensureSwept(maxAgeMs = 60_000) {
  if (!config.autoClockOutTime) return Promise.resolve();
  if (inflight) return inflight;
  if (Date.now() - lastRun < maxAgeMs) return Promise.resolve();
  inflight = runAutoClockOut()
    .catch((e) => console.error('Auto clock-out failed', e))
    .finally(() => { lastRun = Date.now(); inflight = null; });
  return inflight;
}

export function startAutoClockOutScheduler() {
  if (!config.autoClockOutTime) { console.log('Auto clock-out is off.'); return; }
  console.log(`Auto clock-out at ${config.autoClockOutTime} (${config.timezone}).`);
  ensureSwept(0);
  setInterval(() => ensureSwept(0), 60_000).unref();
}
