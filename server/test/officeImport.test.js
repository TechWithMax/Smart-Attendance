import test from 'node:test';
import assert from 'node:assert/strict';
import { checkUsable, mergeOfficeRow, parseFlag } from '../src/lib/officeImport.js';

test('parseFlag: blank is "not provided", not false', () => {
  assert.equal(parseFlag(undefined), undefined);
  assert.equal(parseFlag(''), undefined);
  assert.equal(parseFlag('  '), undefined);
  assert.equal(parseFlag('false'), false);
  assert.equal(parseFlag('No'), false);
  assert.equal(parseFlag('0'), false);
  assert.equal(parseFlag('true'), true);
  assert.equal(parseFlag('yes'), true);
});

test('new office: network check is OFF by default and ranges are optional', () => {
  const { values, warnings } = mergeOfficeRow(null, { name: 'HQ', code: 'HQ', location: { lat: 5.6, lng: -0.18 } });
  assert.equal(values.allowNetwork, false);
  assert.equal(values.allowGps, true);
  assert.deepEqual(values.allowedCidrs, []);
  assert.deepEqual(warnings, []);
  assert.doesNotThrow(() => checkUsable(values));
});

test('new office with ranges but no allow_network: saved, network stays off, and we warn', () => {
  const { values, warnings } = mergeOfficeRow(null, { location: { lat: 1, lng: 1 }, allowedCidrs: ['203.0.113.0/24'] });
  assert.equal(values.allowNetwork, false);
  assert.equal(warnings.length, 1);
});

test('explicit allow_network true with ranges turns the check on', () => {
  const { values, warnings } = mergeOfficeRow(null, { allowNetwork: true, allowedCidrs: ['203.0.113.0/24'] });
  assert.equal(values.allowNetwork, true);
  assert.deepEqual(warnings, []);
  assert.doesNotThrow(() => checkUsable({ ...values })); // network alone is enough
});

test('office with neither GPS coordinates nor an enabled network range is rejected', () => {
  assert.throws(() => checkUsable({ allowGps: true, allowNetwork: false, allowedCidrs: [] }), /GPS coordinates/);
  assert.throws(() => checkUsable({ allowGps: true, allowNetwork: false, allowedCidrs: ['203.0.113.0/24'] })); // ranges but check off
  assert.throws(() => checkUsable({ allowGps: false, allowNetwork: true, allowedCidrs: [] }));
});

test('re-importing over an existing office: blank cells keep what is saved', () => {
  const existing = { allowNetwork: true, allowedCidrs: ['203.0.113.0/24'], allowGps: true };
  const { values, warnings } = mergeOfficeRow(existing, { name: 'Renamed', allowedCidrs: undefined, allowNetwork: undefined, allowGps: undefined });
  assert.deepEqual(values, { name: 'Renamed' }); // nothing about the network is touched
  assert.deepEqual(warnings, []);
});

test('re-import can still switch the network check off explicitly', () => {
  const { values } = mergeOfficeRow({ allowNetwork: true, allowedCidrs: ['203.0.113.0/24'] }, { allowNetwork: false });
  assert.equal(values.allowNetwork, false);
});
