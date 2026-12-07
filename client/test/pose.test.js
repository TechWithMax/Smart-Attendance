import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, isFrontal, turnOk } from '../src/face/pose.js';

const face = (noseX) => {
  const pts = Array.from({ length: 68 }, () => ({ x: 0, y: 0 }));
  pts[0] = { x: 0, y: 50 }; pts[16] = { x: 100, y: 50 }; pts[30] = { x: noseX, y: 60 };
  return pts;
};

test('yaw follows the nose across the jaw', () => {
  assert.equal(analyze(face(50)).yaw, 0.5);
  assert.equal(analyze(face(80)).yaw, 0.8);
});

test('frontal window and turn directions (user-left = nose toward image right)', () => {
  assert.equal(isFrontal(0.5), true);
  assert.equal(isFrontal(0.65), false);
  assert.equal(turnOk('turn_left', 0.7), true);
  assert.equal(turnOk('turn_left', 0.3), false);
  assert.equal(turnOk('turn_right', 0.3), true);
  assert.equal(turnOk('turn_right', 0.55), false);
  assert.equal(turnOk('wink', 0.9), false);
  assert.equal(isFrontal(NaN), false);
});
