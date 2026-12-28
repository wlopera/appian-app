const RATE_LIMIT_MESSAGE = 'Límite de peticiones por minuto alcanzado.';

function createRateLimiter(configModule, clock = () => Date.now()) {
  let timestamps = [];

  function windowMs() {
    return configModule.getRateLimitWindowSeconds() * 1000;
  }

  function prune(now) {
    const cutoff = now - windowMs();
    timestamps = timestamps.filter((timestamp) => timestamp > cutoff);
  }

  function getStatus(now = clock()) {
    prune(now);
    const limit = configModule.getConfig().maxRequestsPerMinute;
    const remaining = Math.max(0, limit - timestamps.length);
    const resetInSeconds = timestamps.length > 0
      ? Math.ceil((timestamps[0] + windowMs() - now) / 1000)
      : 0;
    return { remaining, limit, resetInSeconds };
  }

  function consume(now = clock()) {
    prune(now);
    const limit = configModule.getConfig().maxRequestsPerMinute;
    if (timestamps.length >= limit) {
      return { allowed: false, rateLimit: getStatus(now) };
    }
    timestamps.push(now);
    return { allowed: true, rateLimit: getStatus(now) };
  }

  function sendRateLimited(res, rateLimit, meta = null) {
    res.set('Retry-After', String(rateLimit.resetInSeconds));
    const body = { status: 'rate_limited', message: RATE_LIMIT_MESSAGE, rateLimit };
    if (meta) body.meta = meta;
    return res.status(429).json(body);
  }

  function middleware(req, res, next) {
    const result = consume();
    req.rateLimit = result.rateLimit;
    if (!result.allowed) return sendRateLimited(res, result.rateLimit);
    return next();
  }

  function reset() {
    timestamps = [];
  }

  return { consume, getStatus, middleware, sendRateLimited, reset };
}

module.exports = { createRateLimiter };
