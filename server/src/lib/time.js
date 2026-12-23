/** YYYY-MM-DD for the given instant in an IANA timezone. */
export function localDateKey(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Offset (ms) of a timezone from UTC at a given instant. */
function tzOffsetMs(instant, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(instant).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The UTC instant at which the wall clock in `timeZone` reads dateKey + "HH:MM". */
export function zonedTime(dateKey, hhmm, timeZone) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [H, M] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, H, M);
  let t = guess - tzOffsetMs(new Date(guess), timeZone);
  t = guess - tzOffsetMs(new Date(t), timeZone); // second pass settles daylight-saving edges
  return new Date(t);
}

export function addDays(dateKey, n) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The first "HH:MM" wall-clock moment strictly after `after`, as { at, date } (date = local day of that moment). */
export function nextCutoff(after, hhmm, timeZone) {
  const key = localDateKey(after, timeZone);
  const today = zonedTime(key, hhmm, timeZone);
  if (today > after) return { at: today, date: key };
  const next = addDays(key, 1);
  return { at: zonedTime(next, hhmm, timeZone), date: next };
}
