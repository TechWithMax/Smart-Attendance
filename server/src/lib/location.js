import { haversineMeters, isValidLatLng } from './geo.js';
import { ipInCidrs } from './network.js';

/**
 * Decide whether a check-in is allowed from where the employee is.
 *
 * Rule: allowed if, for ANY of the employee's assigned offices, EITHER
 *   - the request comes from that office's company network (IP in allowedCidrs), OR
 *   - the phone's GPS fix is fresh, accurate enough, and inside that office's radius.
 *
 * Network matches win over GPS matches (the IP is observed server-side, so it is the
 * harder of the two to fake). Among GPS matches the nearest office wins.
 *
 * @param {object} p
 * @param {Array}  p.offices  assigned, active offices (plain objects)
 * @param {string} p.ip       client IP as seen by the server
 * @param {object|null} p.gps {lat,lng,accuracy,timestamp(ms)} from the browser
 * @param {number} p.now      ms epoch
 * @param {{maxAccuracyM:number,maxAgeS:number}} p.limits
 */
export function evaluateLocation({ offices, ip, gps, now, limits }) {
  if (!offices?.length) {
    return { allowed: false, reason: 'no_offices_assigned', message: 'You are not assigned to any office.' };
  }

  // 1. Company network
  const net = offices.find((o) => o.allowNetwork && ipInCidrs(ip, o.allowedCidrs));
  if (net) return { allowed: true, office: net, method: 'network', distanceMeters: null };

  // 2. GPS
  const gpsOffices = offices.filter((o) => o.allowGps && o.location);
  let gpsProblem = null;
  let validFix = null;

  if (!gps) {
    gpsProblem = 'gps_unavailable';
  } else if (!isValidLatLng(gps.lat, gps.lng) || (gps.lat === 0 && gps.lng === 0)) {
    gpsProblem = 'gps_invalid';
  } else if (!Number.isFinite(gps.accuracy) || gps.accuracy < 0 || gps.accuracy > limits.maxAccuracyM) {
    gpsProblem = 'gps_inaccurate';
  } else if (!Number.isFinite(gps.timestamp) || now - gps.timestamp > limits.maxAgeS * 1000 || gps.timestamp - now > 30_000) {
    gpsProblem = 'gps_stale';
  } else {
    validFix = gps;
  }

  if (validFix) {
    let best = null;
    let nearest = Infinity;
    for (const o of gpsOffices) {
      const d = haversineMeters(validFix, o.location);
      nearest = Math.min(nearest, d);
      if (d <= o.radiusMeters && (!best || d < best.d)) best = { o, d };
    }
    if (best) return { allowed: true, office: best.o, method: 'gps', distanceMeters: Math.round(best.d) };
    return {
      allowed: false,
      reason: 'outside_office',
      message: 'You are not at an assigned office, and you are not on the company network.',
      nearestMeters: Number.isFinite(nearest) ? Math.round(nearest) : null,
    };
  }

  const messages = {
    gps_unavailable: 'Location is required. Allow location access, or connect to the company network.',
    gps_invalid: 'Your location could not be read. Try again.',
    gps_inaccurate: 'Your GPS signal is too weak. Move to an open area and try again, or connect to the company network.',
    gps_stale: 'Your location is out of date. Refresh and try again.',
  };
  return { allowed: false, reason: gpsProblem, message: messages[gpsProblem] };
}
