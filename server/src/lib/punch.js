/**
 * Decide whether a clock-in/out is valid.
 * Rule: each person may clock in ONCE and clock out ONCE per local day, and must be
 * clocked in to clock out. `today` = which accepted punches already exist for today's date;
 * `last` = the most recent accepted punch (any day, so overnight shifts can still clock out).
 * Returns null if OK, otherwise {code, message}.
 */
export function validatePunch({ type, last, today, now, minIntervalS }) {
  if (last && now - last.at.getTime() < minIntervalS * 1000) {
    return { code: 'too_soon', message: 'You just recorded attendance. Please wait a moment.' };
  }
  if (type === 'in' && today.in) {
    return { code: 'already_in_today', message: 'You have already clocked in today. You can clock in once and clock out once each day.' };
  }
  if (type === 'out') {
    if (today.out) return { code: 'already_out_today', message: 'You have already clocked out today. You can clock in once and clock out once each day.' };
    if (last?.type !== 'in') return { code: 'not_in', message: 'You are not clocked in.' };
  }
  return null;
}

// Two-photo check: photo 1 is taken facing the camera, photo 2 with the head turned to a
// side the server picked at random. Yaw is nose position across the jaw (0.5 = straight),
// measured in the raw (un-mirrored) camera frame; "left" is the person's own left.
export const FRONTAL_YAW = [0.4, 0.6];
export const TURN_YAW = 0.6; // left: yaw > 0.6, right: yaw < 0.4
export const TURN_DIRECTIONS = ['turn_left', 'turn_right'];

export function pickTurn(rand = Math.random) {
  return TURN_DIRECTIONS[rand() < 0.5 ? 0 : 1];
}

export const isFrontalYaw = (yaw) => Number.isFinite(yaw) && yaw >= FRONTAL_YAW[0] && yaw <= FRONTAL_YAW[1];

export function turnSatisfied(direction, yaw) {
  if (!Number.isFinite(yaw)) return false;
  if (direction === 'turn_left') return yaw > TURN_YAW;
  if (direction === 'turn_right') return yaw < 1 - TURN_YAW;
  return false;
}
