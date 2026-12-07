import ipaddr from 'ipaddr.js';

/** Parse an IP string; IPv4-mapped IPv6 (::ffff:1.2.3.4) is unwrapped to IPv4. */
export function parseIp(ip) {
  if (typeof ip !== 'string' || !ip) return null;
  try {
    return ipaddr.process(ip.trim());
  } catch {
    return null;
  }
}

/**
 * Normalise "203.0.113.0/24" or a bare "203.0.113.5" (treated as /32 or /128).
 * Returns the canonical string, or null if invalid.
 */
export function normalizeCidr(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  if (!s) return null;
  try {
    if (s.includes('/')) {
      const [addr, bits] = ipaddr.parseCIDR(s);
      return `${addr.toString()}/${bits}`;
    }
    const addr = ipaddr.process(s);
    return `${addr.toString()}/${addr.kind() === 'ipv4' ? 32 : 128}`;
  } catch {
    return null;
  }
}

/** True if `ip` falls inside any of the CIDR ranges. */
export function ipInCidrs(ip, cidrs) {
  const addr = parseIp(ip);
  if (!addr || !Array.isArray(cidrs)) return false;
  for (const c of cidrs) {
    try {
      const [range, bits] = ipaddr.parseCIDR(c);
      if (range.kind() === addr.kind() && addr.match(range, bits)) return true;
    } catch {
      // ignore malformed stored entries
    }
  }
  return false;
}
