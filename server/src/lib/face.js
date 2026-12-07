export const DESCRIPTOR_LENGTH = 128; // face-api.js / dlib-style embedding size
export const MIN_ENROLL_SAMPLES = 3;
export const MAX_ENROLL_SAMPLES = 8;

export function isValidDescriptor(d) {
  return (
    Array.isArray(d) &&
    d.length === DESCRIPTOR_LENGTH &&
    d.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 10)
  );
}

export function euclidean(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/**
 * Compare a probe descriptor with enrolled templates.
 * Uses the closest template; matches if distance <= threshold.
 */
export function matchFace(probe, templates, threshold) {
  if (!isValidDescriptor(probe) || !templates?.length) {
    return { matched: false, distance: Infinity };
  }
  let best = Infinity;
  for (const t of templates) best = Math.min(best, euclidean(probe, t));
  return { matched: best <= threshold, distance: best };
}

/**
 * Enrollment samples must come from the same face: every pair must be close.
 * Guards against a junk enrollment (e.g. a sample of a different person or noise).
 */
export function samplesAreConsistent(samples, threshold) {
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      if (euclidean(samples[i], samples[j]) > threshold) return false;
    }
  }
  return true;
}
