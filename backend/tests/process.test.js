const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AiProviderError } = require('../services/aiService');
const { createFixture, startServer } = require('./helpers/fixture');
const { SUCCESS, postProcess, makeAiService } = require('./helpers/processForm');

test('POST /api/process devuelve el contrato canónico con texto simple', async () => {
  const fixture = createFixture({ aiService: makeAiService(SUCCESS) });
  const server = await startServer(fixture.app);
  try {
    const response = await postProcess(server.baseUrl, { prompt: 'Crea un formulario SAIL' });
    const body = await response.json();
    const limit = fixture.configModule.getConfig().maxRequestsPerMinute;
    assert.equal(response.status, 200);
    assert.equal(body.status, 'success');
    assert.deepEqual(body.data, { ...SUCCESS, usedAutoTxt: false });
    assert.equal(body.meta.urlExtractionStatus, 'none');
    assert.equal(body.meta.geminiTrace.model, fixture.configModule.getConfig().aiModel);
    assert.equal(body.meta.geminiTrace.appianVersion, fixture.configModule.getConfig().appianVersion);
    assert.equal(body.meta.geminiTrace.mode, 'generate');
    assert.equal(body.meta.geminiTrace.fromCache, false);
    assert.ok(Array.isArray(body.meta.geminiTrace.parts));
    assert.deepEqual(body.rateLimit, { remaining: limit - 1, limit, resetInSeconds: 60 });
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('Auto-TXT manual y umbral marcan usedAutoTxt en la respuesta', async () => {
  const fixture = createFixture({ aiService: makeAiService(SUCCESS) });
  const server = await startServer(fixture.app);
  try {
    const manual = await (await postProcess(server.baseUrl, {
      prompt: 'Corrige este error',
      autoTxtManual: true,
    })).json();
    assert.equal(manual.data.usedAutoTxt, true);
    const threshold = fixture.configModule.getConfig().autoTxtLineThreshold;
    const longPrompt = Array.from({ length: threshold + 1 }, (_, i) => `linea ${i}`).join('\n');
    const byThreshold = await (await postProcess(server.baseUrl, { prompt: longPrompt })).json();
    assert.equal(byThreshold.data.usedAutoTxt, true);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('HTTP 429 bloquea antes de invocar al proveedor de IA', async () => {
  const aiService = makeAiService(SUCCESS);
  const fixture = createFixture({ aiService });
  const server = await startServer(fixture.app);
  try {
    const limit = fixture.configModule.getConfig().maxRequestsPerMinute;
    const windowSeconds = fixture.configModule.getRateLimitWindowSeconds();
    for (let i = 0; i < limit; i += 1) {
      assert.equal((await postProcess(server.baseUrl, { prompt: 'Revisa' })).status, 200);
    }
    const blocked = await postProcess(server.baseUrl, { prompt: 'Revisa' });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('retry-after'), String(windowSeconds));
    const body = await blocked.json();
    assert.equal(body.status, 'rate_limited');
    assert.equal(body.message, 'Límite de peticiones por minuto alcanzado.');
    assert.deepEqual(body.rateLimit, { remaining: 0, limit, resetInSeconds: windowSeconds });
    assert.equal(aiService.getCalls(), limit);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('error persistente del proveedor devuelve HTTP 502 provider_error', async () => {
  const aiService = makeAiService(new AiProviderError(502, 'error', false));
  const fixture = createFixture({ aiService });
  const server = await startServer(fixture.app);
  try {
    const response = await postProcess(server.baseUrl, { prompt: 'Revisa' });
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.equal(body.status, 'provider_error');
    assert.equal(body.message, 'No se pudo obtener una respuesta válida del proveedor de IA.');
    assert.ok(body.meta && body.meta.geminiTrace);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('adjunto con MIME no permitido devuelve HTTP 400', async () => {
  const fixture = createFixture({ aiService: makeAiService(SUCCESS) });
  const server = await startServer(fixture.app);
  try {
    const response = await postProcess(server.baseUrl, {
      prompt: 'Revisa',
      imageFile: { content: 'x', mimetype: 'application/pdf', filename: 'doc.pdf' },
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).status, 'invalid_request');
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('el reintento interno del proveedor no consume cupo local adicional', async () => {
  const responses = ['```json\n{roto}\n```', JSON.stringify(SUCCESS)];
  let index = 0;
  const getClient = () => ({
    models: {
      generateContent: async () => {
        const text = responses[index];
        index += 1;
        return { text };
      },
    },
  });
  const fixture = createFixture({
    aiServiceOptions: { getClient, delay: async () => {} },
  });
  const server = await startServer(fixture.app);
  try {
    const response = await postProcess(server.baseUrl, { prompt: 'Revisa' });
    assert.equal(response.status, 200);
    assert.equal(index, 2);
    const status = await (await fetch(`${server.baseUrl}/api/rate-status`)).json();
    assert.equal(status.remaining, fixture.configModule.getConfig().maxRequestsPerMinute - 1);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});
