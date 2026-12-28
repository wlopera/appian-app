const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAiService, AiProviderError } = require('../services/aiService');
const { createPayloadCache, computeFingerprint, buildPayloadFingerprint } = require('../utils/payloadCache');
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

test('caché incluye aiModel y appianVersion en la huella para evitar respuestas obsoletas', async () => {
  const fixture = createFixture();
  const stub = makeClient([JSON.stringify(VALID)]);
  const aiService = createAiService(fixture.configModule, { getClient: stub.getClient });
  try {
    const payload = { parts: [{ text: 'Crea un formulario SAIL' }] };
    await aiService.generate(payload);
    fixture.configModule.updateConfig({ appianVersion: '26.3' });
    await aiService.generate(payload);
    fixture.configModule.updateConfig({ aiModel: 'gemini-3.5-flash' });
    await aiService.generate(payload);
    assert.equal(stub.calls.length, 3);
    assert.deepEqual(aiService.cache.stats(), { hits: 0, misses: 3, size: 3 });
  } finally {
    fixture.cleanup();
  }
});

test('huella normaliza appianVersion opcional y separa cambios en officialDocs', async () => {
  const fixture = createFixture();
  const stub = makeClient([JSON.stringify(VALID)]);
  const aiService = createAiService(fixture.configModule, { getClient: stub.getClient });
  const payload = { parts: [{ text: 'Explica a!gridField' }] };
  const baseCfg = fixture.configModule.getConfig();
  const autoKey = buildPayloadFingerprint(payload, { ...baseCfg, appianVersion: null });
  assert.notEqual(autoKey, buildPayloadFingerprint(payload, { ...baseCfg, appianVersion: '26.9' }));
  assert.equal(autoKey, buildPayloadFingerprint(payload, { ...baseCfg, appianVersion: '' }));
  assert.equal(autoKey, buildPayloadFingerprint(payload, { ...baseCfg, appianVersion: undefined }));
  try {
    await aiService.generate(payload);
    const patches = [
      { enabled: false }, { restrictToAllowedDomains: false },
      { allowedDomains: ['https://docs.appian.com'] }, { docPathSegment: '/help/' },
      { fallbackToAnyVersion: false },
    ];
    for (const officialDocs of patches) {
      fixture.configModule.updateConfig({ officialDocs });
      await aiService.generate(payload);
    }
    assert.equal(stub.calls.length, 6);
    assert.deepEqual(aiService.cache.stats(), { hits: 0, misses: 6, size: 6 });
  } finally { fixture.cleanup(); }
});

test('huella incluye debugDocReference normalizado solo en modo debug', () => {
  const cfg = { aiModel: 'gemini-3.5-flash-lite', appianVersion: '26.9', officialDocs: { enabled: true } };
  const genBase = buildPayloadFingerprint({ mode: 'generate', parts: [{ text: 'A' }] }, cfg);
  assert.equal(genBase, buildPayloadFingerprint({ mode: 'generate', debugDocReference: 'a!cardLayout', parts: [{ text: 'A' }] }, cfg));
  const dbgNone = buildPayloadFingerprint({ mode: 'debug', previousCode: 'x', parts: [{ text: 'A' }] }, cfg);
  assert.equal(dbgNone, buildPayloadFingerprint({ mode: 'debug', previousCode: 'x', debugDocReference: '   ', parts: [{ text: 'A' }] }, cfg));
  const dbgRefA = buildPayloadFingerprint({ mode: 'debug', previousCode: 'x', debugDocReference: 'a!cardLayout', parts: [{ text: 'A' }] }, cfg);
  const dbgRefB = buildPayloadFingerprint({ mode: 'debug', previousCode: 'x', debugDocReference: 'a!boxLayout', parts: [{ text: 'A' }] }, cfg);
  assert.equal(dbgRefA, buildPayloadFingerprint({ mode: 'debug', previousCode: 'x', debugDocReference: '  a!cardLayout  ', parts: [{ text: 'A' }] }, cfg));
  assert.equal(new Set([dbgNone, dbgRefA, dbgRefB]).size, 3);
});
