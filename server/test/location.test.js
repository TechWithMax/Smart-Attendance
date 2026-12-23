import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLocation } from '../src/lib/location.js';
import { haversineMeters } from '../src/lib/geo.js';
import { normalizeCidr, ipInCidrs } from '../src/lib/network.js';

const limits = { maxAccuracyM: 100, maxAgeS: 60 };
const now = 1_700_000_000_000;
const hq = { _id: 'hq', name: 'HQ', allowGps: true, allowNetwork: true, location: { lat: 5.6037, lng: -0.187 }, radiusMeters: 150, allowedCidrs: ['203.0.113.0/24'] };
const branch = { _id: 'br', name: 'Branch', allowGps: true, allowNetwork: false, location: { lat: 6.6885, lng: -1.6244 }, radiusMeters: 100, allowedCidrs: [] };
const fix = (o = {}) => ({ lat: 5.6038, lng: -0.1871, accuracy: 20, timestamp: now - 5000, ...o });

test('haversine is ~111km per degree of latitude', () => {
  const d = haversineMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
  assert.ok(Math.abs(d - 111195) < 200);
});

test('inside radius via GPS is allowed', () => {
  const r = evaluateLocation({ offices: [hq], ip: '8.8.8.8', gps: fix(), now, limits });
  assert.equal(r.allowed, true);
  assert.equal(r.method, 'gps');
  assert.equal(r.office._id, 'hq');
});

test('outside radius and off network is denied', () => {
  const r = evaluateLocation({ offices: [hq], ip: '8.8.8.8', gps: fix({ lat: 5.62 }), now, limits });
  assert.equal(r.allowed, false);
  assert.equal(r.reason, 'outside_office');
  assert.ok(r.nearestMeters > 1000);
});

test('company network works with no GPS at all', () => {
  const r = evaluateLocation({ offices: [hq], ip: '203.0.113.77', gps: null, now, limits });
  assert.equal(r.allowed, true);
  assert.equal(r.method, 'network');
});

test('network wins over GPS when both match', () => {
  const r = evaluateLocation({ offices: [hq], ip: '203.0.113.9', gps: fix(), now, limits });
  assert.equal(r.method, 'network');
});

test('IPv4-mapped IPv6 address matches an IPv4 range', () => {
  assert.equal(ipInCidrs('::ffff:203.0.113.5', ['203.0.113.0/24']), true);
  assert.equal(ipInCidrs('203.0.114.5', ['203.0.113.0/24']), false);
});

test('office with allowNetwork=false ignores a matching IP', () => {
  const o = { ...hq, allowNetwork: false };
  const r = evaluateLocation({ offices: [o], ip: '203.0.113.77', gps: null, now, limits });
  assert.equal(r.allowed, false);
  assert.equal(r.reason, 'gps_unavailable');
});

test('an office the employee is not assigned to is irrelevant', () => {
  const r = evaluateLocation({ offices: [branch], ip: '8.8.8.8', gps: fix(), now, limits });
  assert.equal(r.allowed, false);
});

test('no offices assigned', () => {
  const r = evaluateLocation({ offices: [], ip: '1.1.1.1', gps: fix(), now, limits });
  assert.equal(r.reason, 'no_offices_assigned');
});

test('rejects weak, stale, future, null-island and missing GPS', () => {
  const run = (g) => evaluateLocation({ offices: [hq], ip: '8.8.8.8', gps: g, now, limits }).reason;
  assert.equal(run(fix({ accuracy: 500 })), 'gps_inaccurate');
  assert.equal(run(fix({ timestamp: now - 120_000 })), 'gps_stale');
  assert.equal(run(fix({ timestamp: now + 120_000 })), 'gps_stale');
  assert.equal(run(fix({ lat: 0, lng: 0 })), 'gps_invalid');
  assert.equal(run(fix({ lat: 95 })), 'gps_invalid');
  assert.equal(run(null), 'gps_unavailable');
});

test('picks the nearest matching office among several', () => {
  const near = { ...branch, _id: 'near', location: { lat: 5.60372, lng: -0.18701 }, radiusMeters: 500 };
  const r = evaluateLocation({ offices: [hq, near], ip: '8.8.8.8', gps: fix(), now, limits });
  assert.equal(r.office._id, 'near');
});

test('CIDR normalisation', () => {
  assert.equal(normalizeCidr('203.0.113.5'), '203.0.113.5/32');
  assert.equal(normalizeCidr('10.0.0.0/8'), '10.0.0.0/8');
  assert.equal(normalizeCidr('not-an-ip'), null);
  assert.equal(normalizeCidr('10.0.0.0/99'), null);
});
