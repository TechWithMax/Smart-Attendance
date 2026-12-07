import { nextCutoff } from '../lib/time.js';

/**
 * Pure planning step. `lastRecords` = each person's most recent accepted record.
 * Anyone whose last record is a clock-in gets a clock-out at the first cutoff time (e.g. 18:00)
 * after that clock-in, once that moment has passed. A 07:00 clock-in closes at 18:00 the same
 * day; a 19:00 clock-in (evening starter) closes at 18:00 the next day.
 * The record is timestamped AT the cutoff, not when the sweep happened to run.
 */
export function planAutoClockOuts(lastRecords, now, { time, timeZone }) {
  if (!time) return [];
  const out = [];
  for (const r of lastRecords) {
    if (r.type !== 'in') continue;
    const { at, date } = nextCutoff(new Date(r.at), time, timeZone);
    if (at.getTime() <= now.getTime()) {
      out.push({ user: r.user, subsidiary: r.subsidiary, office: r.office, type: 'out', status: 'accepted', at, date, method: 'auto', auto: true });
    }
  }
  return out;
}
