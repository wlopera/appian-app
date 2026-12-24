const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter } = require('../middlewares/rateLimiter');
const { createFixture, startServer } = require('./helpers/fixture');

test('GET /api/rate-status devuelve el estado inicial de cuota', async () => {
  const fixture = createFixture();
  const server = await startServer(fixture.app);
  try {
    const response = await fetch(`${server.baseUrl}/api/rate-status`);
    const body = await response.json();
    const limit = fixture.configModule.getConfig().maxRequestsPerMinute;
    assert.equal(response.status, 200);
    assert.deepEqual(body, { remaining: limit, limit, resetInSeconds: 0 });
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('ventana deslizante bloquea el exceso y libera cupo tras la ventana', () => {
  const fixture = createFixture();
  let now = 1000000;
  const limiter = createRateLimiter(fixture.configModule, () => now);
  const limit = fixture.configModule.getConfig().maxRequestsPerMinute;
  const windowMs = fixture.configModule.getRateLimitWindowSeconds() * 1000;
  const windowSeconds = windowMs / 1000;
  try {
    for (let i = 1; i <= limit; i += 1) {
      const result = limiter.consume();
      assert.equal(result.allowed, true);
      assert.equal(result.rateLimit.remaining, limit - i);
    }
    const blocked = limiter.consume();
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.rateLimit.remaining, 0);
    assert.equal(blocked.rateLimit.limit, limit);
    assert.equal(blocked.rateLimit.resetInSeconds, windowSeconds);
    now += windowMs - 1000;
    assert.equal(limiter.getStatus().resetInSeconds, 1);
    assert.equal(limiter.consume().allowed, false);
    now += 1000;
    assert.equal(limiter.consume().allowed, true);
    assert.equal(limiter.getStatus().remaining, limit - 1);
  } finally {
    fixture.cleanup();
  }
});

test('middleware devuelve HTTP 429 con Retry-After y contrato de cuota', async () => {
  let now = 2000000;
  const fixture = createFixture({ clock: () => now });
  fixture.app.get('/api/_probe', fixture.rateLimiter.middleware, (req, res) => {
    res.json({ status: 'success', rateLimit: req.rateLimit });
  });
  const server = await startServer(fixture.app);
  try {
    const limit = fixture.configModule.getConfig().maxRequestsPerMinute;
    const windowSeconds = fixture.configModule.getRateLimitWindowSeconds();
    for (let i = 0; i < limit; i += 1) {
      assert.equal((await fetch(`${server.baseUrl}/api/_probe`)).status, 200);
    }
    const blocked = await fetch(`${server.baseUrl}/api/_probe`);
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('retry-after'), String(windowSeconds));
    const body = await blocked.json();
    assert.equal(body.status, 'rate_limited');
    assert.equal(body.message, 'Límite de peticiones por minuto alcanzado.');
    assert.deepEqual(body.rateLimit, { remaining: 0, limit, resetInSeconds: windowSeconds });
    now += windowSeconds * 1000;
    assert.equal((await fetch(`${server.baseUrl}/api/_probe`)).status, 200);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('cambio en caliente del límite afecta al limitador sin reiniciar', () => {
  const fixture = createFixture();
  let now = 3000000;
  const limiter = createRateLimiter(fixture.configModule, () => now);
  try {
    assert.equal(limiter.consume().allowed, true);
    assert.equal(limiter.consume().allowed, true);
    fixture.configModule.updateConfig({ maxRequestsPerMinute: 2 });
    assert.equal(limiter.consume().allowed, false);
    fixture.configModule.updateConfig({ maxRequestsPerMinute: 3 });
    assert.equal(limiter.consume().allowed, true);
  } finally {
    fixture.cleanup();
  }
});
