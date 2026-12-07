// Pure geometry on the 68-point landmarks, in RAW (un-mirrored) camera coordinates.
// Must agree with server/src/lib/punch.js (frontal window and turn threshold).

export function analyze(pts) {
  const jawL = pts[0];
  const jawR = pts[16];
  const nose = pts[30];
  // The user's LEFT is on the image's right in a raw frame, so a head turned to the
  // user's left moves the nose toward the image right => yaw > 0.5.
  const yaw = (nose.x - jawL.x) / (jawR.x - jawL.x);
  return { yaw };
}

export const FRONTAL_YAW = [0.4, 0.6];
export const TURN_YAW = 0.6;

export const isFrontal = (yaw) => Number.isFinite(yaw) && yaw >= FRONTAL_YAW[0] && yaw <= FRONTAL_YAW[1];

export function turnOk(direction, yaw) {
  if (!Number.isFinite(yaw)) return false;
  return direction === 'turn_left' ? yaw > TURN_YAW : direction === 'turn_right' ? yaw < 1 - TURN_YAW : false;
}

export const TURN_TEXT = { turn_left: 'your left', turn_right: 'your right' };
