const net = require('node:net');
const dns = require('node:dns/promises');

const URL_PATTERN = new RegExp('https?:\\/\\/[^\\s<>]+', 'i');
const TRAILING_CHARS = new Set(['.', ',', ';', '!', '?', ')', ']', '>', "'", '"']);
const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal'];

function trimTrailingPunctuation(raw) {
  let end = raw.length;
  while (end > 0 && TRAILING_CHARS.has(raw[end - 1])) end -= 1;
  return raw.slice(0, end);
}

function extractFirstUrl(text) {
  if (typeof text !== 'string') return null;
  const match = text.match(URL_PATTERN);
  if (!match) return null;
  const candidate = trimTrailingPunctuation(match[0]);
  try {
    return new URL(candidate).href;
  } catch {
    return null;
  }
}

function isPrivateIpv4(ip) {
  const parts = String(ip).split('.');
  if (parts.length !== 4) return true;
  const octets = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (octets.some((n) => n < 0 || n > 255)) return true;
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return a === 198 && (b === 18 || b === 19);
}

function ipv4TailToHextets(tail) {
  const octets = tail.split('.').map(Number);
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  const hi = ((octets[0] << 8) | octets[1]).toString(16);
  const lo = ((octets[2] << 8) | octets[3]).toString(16);
  return [hi, lo];
}

function expandIpv6(raw) {
  let clean = String(raw).toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (clean.includes('.')) {
    const idx = clean.lastIndexOf(':');
    const tail = ipv4TailToHextets(clean.slice(idx + 1));
    if (!tail) return null;
    clean = `${clean.slice(0, idx + 1)}${tail[0]}:${tail[1]}`;
  }
  const halves = clean.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if ((halves.length === 1 && missing !== 0) || missing < 0) return null;
  const full = halves.length === 2 ? [...left, ...Array(missing).fill('0'), ...right] : left;
  const groups = full.map((g) => parseInt(g, 16));
  return groups.length === 8 && groups.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffff)
    ? groups
    : null;
}

function isPrivateIpv6(ip) {
  const groups = expandIpv6(ip);
  if (!groups) return true;
  const isAllZeroPrefix = groups.slice(0, 7).every((n) => n === 0);
  if (isAllZeroPrefix && (groups[7] === 0 || groups[7] === 1)) return true;
  const isMapped = groups.slice(0, 5).every((n) => n === 0) && groups[5] === 0xffff;
  if (isMapped) {
    const mapped = `${groups[6] >> 8}.${groups[6] & 0xff}.${groups[7] >> 8}.${groups[7] & 0xff}`;
    return isPrivateIpv4(mapped);
  }
  if ((groups[0] & 0xfe00) === 0xfc00) return true;
  if ((groups[0] & 0xffc0) === 0xfe80) return true;
  return (groups[0] & 0xff00) === 0xff00;
}

function normalizeHost(hostname) {
  return String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0].replace(/\.$/, '');
}

function isPrivateIp(ip) {
  const clean = normalizeHost(ip);
  const kind = net.isIP(clean);
  if (kind === 4) return isPrivateIpv4(clean);
  if (kind === 6) return isPrivateIpv6(clean);
  return true;
}

function isBlockedHostname(hostname) {
  const clean = normalizeHost(hostname);
  if (!clean || clean === 'localhost') return true;
  if (BLOCKED_SUFFIXES.some((suffix) => clean.endsWith(suffix))) return true;
  if (net.isIP(clean) !== 0) return isPrivateIp(clean);
  return false;
}

async function resolveAndVerifyDns(cleanHost, lookup) {
  let records;
  try {
    records = await lookup(cleanHost, { all: true });
  } catch {
    return { ok: false, blocked: false, reason: 'dns_error' };
  }
  if (!Array.isArray(records) || records.length === 0) {
    return { ok: false, blocked: true, reason: 'blocked_ip' };
  }
  const hasPrivate = records.some((entry) => !entry || isPrivateIp(entry.address));
  return hasPrivate
    ? { ok: false, blocked: true, reason: 'blocked_ip' }
    : { ok: true, blocked: false };
}

async function validatePublicUrl(rawUrl, options = {}) {
  const lookup = options.lookup || dns.lookup;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, blocked: true, reason: 'invalid_url' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, blocked: true, reason: 'unsupported_protocol' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, blocked: true, reason: 'blocked_credentials' };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, blocked: true, reason: 'blocked_host' };
  }
  const cleanHost = normalizeHost(parsed.hostname);
  if (net.isIP(cleanHost) === 0) {
    const dnsCheck = await resolveAndVerifyDns(cleanHost, lookup);
    if (!dnsCheck.ok) return dnsCheck;
  }
  return { ok: true, blocked: false, url: parsed.href };
}

module.exports = { extractFirstUrl, isPrivateIp, isBlockedHostname, validatePublicUrl };
