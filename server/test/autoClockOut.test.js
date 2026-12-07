import test from 'node:test';
import assert from 'node:assert/strict';
import { zonedTime, nextCutoff, addDays } from '../src/lib/time.js';
import { planAutoClockOuts } from '../src/services/autoClockOutPlan.js';

const iso = (d) => d.toISOString();

test('zonedTime: 18:00 wall clock in several zones', () => {
  assert.equal(iso(zonedTime('2026-12-02', '18:00', 'Africa/Accra')), '2026-12-02T18:00:00.000Z'); // UTC+0
  assert.equal(iso(zonedTime('2026-12-02', '18:00', 'Asia/Kolkata')), '2026-12-02T12:30:00.000Z'); // +5:30
  assert.equal(iso(zonedTime('2026-01-15', '18:00', 'America/New_York')), '2026-01-15T23:00:00.000Z'); // EST
  assert.equal(iso(zonedTime('2026-07-15', '18:00', 'America/New_York')), '2026-07-15T22:00:00.000Z'); // EDT
});

test('addDays crosses month and year ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
});

test('nextCutoff: before 18:00 -> same day; after 18:00 -> next day', () => {
  const tz = 'Africa/Accra';
  let c = nextCutoff(new Date('2026-12-02T07:05:00Z'), '18:00', tz);
  assert.equal(iso(c.at), '2026-12-02T18:00:00.000Z'); assert.equal(c.date, '2026-12-02');
  c = nextCutoff(new Date('2026-12-02T19:30:00Z'), '18:00', tz);
  assert.equal(iso(c.at), '2026-12-03T18:00:00.000Z'); assert.equal(c.date, '2026-12-03');
  c = nextCutoff(new Date('2026-12-02T18:00:00Z'), '18:00', tz); // exactly at the cutoff -> the next one
  assert.equal(c.date, '2026-12-03');
});

const rec = (type, at, extra = {}) => ({ user: 'u1', subsidiary: 's1', office: 'o1', type, at: new Date(at), ...extra });
const cfg = { time: '18:00', timeZone: 'Africa/Accra' };

test('open clock-in is closed at 18:00 (timestamped at the cutoff, not when the sweep ran)', () => {
  const plan = planAutoClockOuts([rec('in', '2026-12-02T07:30:00Z')], new Date('2026-12-03T06:00:00Z'), cfg); // swept next morning
  assert.equal(plan.length, 1);
  assert.equal(iso(plan[0].at), '2026-12-02T18:00:00.000Z');
  assert.equal(plan[0].date, '2026-12-02');
  assert.deepEqual([plan[0].type, plan[0].status, plan[0].method, plan[0].auto, plan[0].office], ['out', 'accepted', 'auto', true, 'o1']);
});

test('nothing happens before the cutoff, and clocked-out people are untouched', () => {
  assert.equal(planAutoClockOuts([rec('in', '2026-12-02T07:30:00Z')], new Date('2026-12-02T17:59:00Z'), cfg).length, 0);
  assert.equal(planAutoClockOuts([rec('out', '2026-12-02T16:00:00Z')], new Date('2026-12-03T06:00:00Z'), cfg).length, 0);
});

test('an evening clock-in is closed at 18:00 the NEXT day, not minutes later', () => {
  const lasts = [rec('in', '2026-12-02T19:00:00Z')];
  assert.equal(planAutoClockOuts(lasts, new Date('2026-12-02T23:00:00Z'), cfg).length, 0);
  const plan = planAutoClockOuts(lasts, new Date('2026-12-03T18:01:00Z'), cfg);
  assert.equal(iso(plan[0].at), '2026-12-03T18:00:00.000Z');
});

test('feature can be switched off', () => {
  assert.equal(planAutoClockOuts([rec('in', '2026-12-02T07:30:00Z')], new Date('2026-12-05T00:00:00Z'), { ...cfg, time: null }).length, 0);
});
