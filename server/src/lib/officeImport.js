import { badRequest } from './errors.js';

/** CSV flag: blank/missing → undefined (not provided); false/0/no/n → false; anything else → true. */
export function parseFlag(v) {
  if (v === undefined || v === null || String(v).trim() === '') return undefined;
  return !['false', '0', 'no', 'n'].includes(String(v).trim().toLowerCase());
}

/**
 * An office must be reachable by at least one method that is actually configured:
 * GPS coordinates (with GPS on) or at least one network range (with the network check on).
 */
export function checkUsable(o) {
  const gpsOk = o.allowGps !== false && o.location?.lat != null;
  const netOk = o.allowNetwork === true && (o.allowedCidrs?.length ?? 0) > 0;
  if (!gpsOk && !netOk) {
    throw badRequest('Give the office GPS coordinates, or turn on the company-network check with at least one range.', 'office_unusable');
  }
}

/**
 * Combine a parsed CSV row with the office that already exists (or null).
 * - New office: network check is OFF unless the row explicitly turns it on; GPS defaults to ON.
 * - Existing office: any cell left blank keeps what is already saved, so re-importing a sheet
 *   never wipes ranges or settings.
 * `input` holds only the values the row actually provided (undefined = not provided).
 * Returns { values, warnings }.
 */
export function mergeOfficeRow(existing, input) {
  const provided = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
  const values = existing
    ? { ...provided }
    : { allowGps: true, allowNetwork: false, allowedCidrs: [], ...provided };

  const effNetwork = values.allowNetwork ?? existing?.allowNetwork ?? false;
  const effCidrs = values.allowedCidrs ?? existing?.allowedCidrs ?? [];
  const warnings = [];
  if (effCidrs.length && !effNetwork) {
    warnings.push('Network ranges are saved but the company-network check is OFF. Set allow_network to true to use them.');
  }
  return { values, warnings };
}
