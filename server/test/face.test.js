import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { matchFace, isValidDescriptor, samplesAreConsistent, euclidean } from '../src/lib/face.js';
import { encryptJson, decryptJson } from '../src/lib/crypto.js';
import { validatePunch, pickTurn, turnSatisfied, isFrontalYaw } from '../src/lib/punch.js';
import { localDateKey } from '../src/lib/time.js';
import { csvCell, parseCsv } from '../src/lib/csv.js';

const vec = (seed, jitter = 0) => Array.from({ length: 128 }, (_, i) => Math.sin(seed * 7 + i) * 0.3 + jitter * Math.cos(i));

test('descriptor validation', () => {
  assert.equal(isValidDescriptor(vec(1)), true);
  assert.equal(isValidDescriptor(vec(1).slice(1)), false);
  assert.equal(isValidDescriptor([...vec(1).slice(1), NaN]), false);
  assert.equal(isValidDescriptor('x'), false);
});

test('same person matches, different person does not', () => {
  const enrolled = [vec(1), vec(1, 0.01)];
  assert.equal(matchFace(vec(1, 0.02), enrolled, 0.5).matched, true);
  assert.equal(matchFace(vec(2), enrolled, 0.5).matched, false);
  assert.equal(matchFace(vec(1), [], 0.5).matched, false);
});

test('enrolment consistency check rejects mixed faces', () => {
  assert.equal(samplesAreConsistent([vec(1), vec(1, 0.01), vec(1, 0.02)], 0.5), true);
  assert.equal(samplesAreConsistent([vec(1), vec(1, 0.01), vec(9)], 0.5), false);
  assert.ok(euclidean(vec(1), vec(9)) > 0.5);
});

test('encryption round-trips and detects tampering / wrong key', () => {
  const key = crypto.randomBytes(32);
  const data = [vec(1), vec(2)];
  const enc = encryptJson(data, key);
  assert.deepEqual(decryptJson(enc, key), data);
  assert.throws(() => decryptJson(enc, crypto.randomBytes(32)));
  const bad = Buffer.from(enc, 'base64');
  bad[bad.length - 1] ^= 1;
  assert.throws(() => decryptJson(bad.toString('base64'), key));
});

test('once in and once out per day', () => {
  const t = new Date('2026-01-01T08:00:00Z');
  const later = t.getTime() + 3600_000;
  const lastIn = { type: 'in', at: t };
  const none = { in: false, out: false };
  const v = (o) => validatePunch({ minIntervalS: 60, now: later, ...o });
  assert.equal(v({ type: 'in', last: null, today: none }), null);
  assert.equal(v({ type: 'out', last: null, today: none }).code, 'not_in');
  assert.equal(v({ type: 'in', last: lastIn, today: { in: true, out: false } }).code, 'already_in_today');
  assert.equal(v({ type: 'out', last: lastIn, today: { in: true, out: false } }), null);
  // a second clock-out, and a second clock-in after clocking out, are both refused
  const lastOut = { type: 'out', at: new Date(later - 1800_000) };
  assert.equal(v({ type: 'out', last: lastOut, today: { in: true, out: true } }).code, 'already_out_today');
  assert.equal(v({ type: 'in', last: lastOut, today: { in: true, out: true } }).code, 'already_in_today');
  // overnight shift: clocked in yesterday, nothing today yet -> may clock out today
  assert.equal(v({ type: 'out', last: lastIn, today: none }), null);
  // new day after a complete day -> may clock in again
  assert.equal(v({ type: 'in', last: lastOut, today: none }), null);
  assert.equal(validatePunch({ type: 'out', last: lastIn, today: { in: true, out: false }, now: t.getTime() + 10_000, minIntervalS: 60 }).code, 'too_soon');
});

test('two-photo pose rules', () => {
  assert.equal(isFrontalYaw(0.5), true);
  assert.equal(isFrontalYaw(0.7), false);
  assert.equal(isFrontalYaw(NaN), false);
  assert.equal(turnSatisfied('turn_left', 0.7), true);
  assert.equal(turnSatisfied('turn_left', 0.5), false);
  assert.equal(turnSatisfied('turn_left', 0.3), false); // wrong way
  assert.equal(turnSatisfied('turn_right', 0.3), true);
  assert.equal(turnSatisfied('turn_right', 0.7), false);
  assert.equal(turnSatisfied('wink', 0.9), false);
  assert.equal(pickTurn(() => 0.1), 'turn_left');
  assert.equal(pickTurn(() => 0.9), 'turn_right');
});

test('local date key honours the timezone', () => {
  const d = new Date('2026-03-10T23:30:00Z');
  assert.equal(localDateKey(d, 'Africa/Accra'), '2026-03-10');
  assert.equal(localDateKey(d, 'Asia/Tokyo'), '2026-03-11');
});

test('csv helpers', () => {
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  const rows = parseCsv('﻿Subsidiary_Code , Name\nABC, HQ\n');
  assert.deepEqual(rows, [{ subsidiary_code: 'ABC', name: 'HQ' }]);
});
