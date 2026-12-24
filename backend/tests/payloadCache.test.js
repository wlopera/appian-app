const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAiService, AiProviderError } = require('../services/aiService');
const { createPayloadCache, computeFingerprint } = require('../utils/payloadCache');
const { createFixture } = require('./helpers/fixture');

const VALID = {
  spokenSummary: 'Se crea una interfaz con variables locales para el formulario.',
  codeOutput: 'a!localVariables(local!x: 1, a!textField(value: local!x))',
};

function makeClient(responses) {
  const calls = [];
  let index = 0;
  return {
    calls,
    getClient: () => ({
      models: {
        generateContent: async () => {
          calls.push(index);
          const next = responses[index] || responses[responses.length - 1];
          index += 1;
          if (next instanceof Error) throw next;
          return { text: next };
        },
      },
    }),
  };
}

test('caché por huella evita duplicados y expira según configuración', () => {
  const fixture = createFixture();
  let now = 1000;
  const cache = createPayloadCache(fixture.configModule, () => now);
  const first = computeFingerprint([{ text: 'Crea un formulario' }]);
  const second = computeFingerprint([{ text: 'Corrige un error' }]);
  try {
    cache.set(first, VALID);
    assert.deepEqual(cache.get(first), VALID);
    assert.equal(cache.get(second), null);
    assert.deepEqual(cache.stats(), { hits: 1, misses: 1, size: 1 });
    now += fixture.configModule.getCacheConfig().ttlSeconds * 1000;
    assert.equal(cache.get(first), null);
  } finally {
    fixture.cleanup();
  }
});

test('aiService reutiliza respuestas cacheadas sin invocar al proveedor', async () => {
  const fixture = createFixture();
  const stub = makeClient([JSON.stringify(VALID)]);
  const aiService = createAiService(fixture.configModule, { getClient: stub.getClient });
  try {
    const payload = { parts: [{ text: 'Crea un formulario SAIL' }] };
    assert.deepEqual(await aiService.generate(payload), VALID);
    assert.deepEqual(await aiService.generate(payload), VALID);
    assert.equal(stub.calls.length, 1);
    assert.deepEqual(aiService.cache.stats(), { hits: 1, misses: 1, size: 1 });
  } finally {
    fixture.cleanup();
  }
});

test('backoff crece exponencialmente y errores de autenticación no se reintentan', async () => {
  const fixture = createFixture();
  fixture.configModule.settings.ai.retryAttempts = 2;
  const config = fixture.configModule.getAiConfig();
  const delays = [];
  const stub = makeClient([new Error('fallo temporal')]);
  const authStub = makeClient([Object.assign(new Error('sin permisos'), { status: 403 })]);
  try {
    const service = createAiService(fixture.configModule, {
      getClient: stub.getClient,
      delay: async (ms) => delays.push(ms),
    });
    await assert.rejects(() => service.generate({ parts: [{ text: 'Revisa' }] }), AiProviderError);
    assert.deepEqual(delays, [config.retryBackoffMs, config.retryBackoffMs * config.retryBackoffFactor]);
    const authService = createAiService(fixture.configModule, {
      getClient: authStub.getClient,
      delay: async () => {},
    });
    await assert.rejects(
      () => authService.generate({ parts: [{ text: 'Otro' }] }),
      (error) => error.httpStatus === config.providerUnavailableStatus,
    );
    assert.equal(authStub.calls.length, 1);
  } finally {
    fixture.cleanup();
  }
});
