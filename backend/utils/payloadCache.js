const crypto = require('node:crypto');

function computeFingerprint(parts) {
  const serialized = JSON.stringify(parts || []);
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

function buildPayloadFingerprint(payload = {}, config = {}) {
  return computeFingerprint({
    aiModel: config.aiModel || null,
    appianVersion: config.appianVersion || null,
    mode: payload.mode || 'generate',
    previousCode: payload.mode === 'debug' ? (payload.previousCode || null) : null,
    parts: payload.parts || [],
  });
}

function createPayloadCache(configModule, clock = () => Date.now()) {
  const entries = new Map();
  const cacheConfig = configModule.getCacheConfig();
  const ttlMs = cacheConfig.ttlSeconds * 1000;
  let hits = 0;
  let misses = 0;

  function prune(now) {
    for (const [key, entry] of entries) {
      if (entry.expiresAt <= now) entries.delete(key);
    }
  }

  function get(key, now = clock()) {
    prune(now);
    const entry = entries.get(key);
    if (!entry) {
      misses += 1;
      return null;
    }
    hits += 1;
    return entry.value;
  }

  function set(key, value, now = clock()) {
    if (!cacheConfig.enabled) return;
    prune(now);
    if (!entries.has(key) && entries.size >= cacheConfig.maxEntries) {
      entries.delete(entries.keys().next().value);
    }
    entries.set(key, { value, expiresAt: now + ttlMs });
  }

  function stats() {
    return { hits, misses, size: entries.size };
  }

  return { get, set, stats, clear: () => entries.clear() };
}

module.exports = { createPayloadCache, computeFingerprint, buildPayloadFingerprint };
