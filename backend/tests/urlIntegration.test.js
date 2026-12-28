const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAiService, AiProviderError } = require('../services/aiService');
const { buildGenerateConfig } = require('../services/aiInstructions');
const { clearLogs, getLogs } = require('../utils/logger');
const { createFixture, startServer } = require('./helpers/fixture');
const { SUCCESS, postProcess } = require('./helpers/processForm');

function makeGeminiStub(responses) {
  const calls = [];
  let index = 0;
  const getClient = () => ({
    models: {
      generateContent: async (request) => {
        calls.push(request);
        const next = responses[Math.min(index, responses.length - 1)];
        index += 1;
        if (next instanceof Error) throw next;
        return { text: next };
      },
    },
  });
  return { calls, getClient };
}

test('buildGenerateConfig alterna entre schema y fallback googleSearch', () => {
  const fixture = createFixture();
  try {
    const cfg = fixture.configModule.getConfig();
    const fallbackConfig = buildGenerateConfig(cfg, { urlFallbackRequired: true, urlExtractionStatus: 'fallback_search' });
    assert.deepEqual(fallbackConfig.tools, [{ googleSearch: {} }]);
    assert.equal('responseMimeType' in fallbackConfig, false);
    assert.equal('responseJsonSchema' in fallbackConfig, false);
    const extractedConfig = buildGenerateConfig(cfg, { urlExtractionStatus: 'extracted' });
    assert.equal(extractedConfig.responseMimeType, 'application/json');
    assert.ok(extractedConfig.responseJsonSchema);
    assert.equal('tools' in extractedConfig, false);
    assert.ok(extractedConfig.systemInstruction.includes('CONTENIDO_URL_EXTRAIDO'));
  } finally {
    fixture.cleanup();
  }
});

test('aiService parsea fallback con prosa y sigue validando SAIL', async () => {
  const fixture = createFixture();
  const proseWrapped = `Resultado:\n\`\`\`json\n${JSON.stringify(SUCCESS)}\n\`\`\`\nFin.`;
  const invalidSail = JSON.stringify({ spokenSummary: 'Resumen.', codeOutput: 'load(local!a: 1)' });
  const stub = makeGeminiStub([proseWrapped, invalidSail]);
  const service = createAiService(fixture.configModule, { getClient: stub.getClient, delay: async () => {} });
  try {
    const req = { parts: [{ text: 'Busca https://docs.appian.com/test' }], urlFallbackRequired: true, urlExtractionStatus: 'fallback_search' };
    assert.deepEqual(await service.generate(req), SUCCESS);
    const badReq = { ...req, parts: [{ text: 'Busca https://docs.appian.com/otro' }] };
    await assert.rejects(() => service.generate(badReq), AiProviderError);
  } finally {
    fixture.cleanup();
  }
});

test('E2E URL extracted: inyecta contenido, excluye Auto-TXT, oculta query y usa caché', async () => {
  clearLogs();
  const stub = makeGeminiStub([JSON.stringify(SUCCESS)]);
  let extractorCalls = 0;
  const longDoc = Array.from({ length: 165 }, (_, i) => `linea doc ${i}`).join('\n');
  const urlExtractor = async (url) => {
    extractorCalls += 1;
    return { ok: true, blocked: false, url, content: longDoc, contentType: 'text/html' };
  };
  const fixture = createFixture({ aiServiceOptions: { getClient: stub.getClient }, urlExtractor });
  const server = await startServer(fixture.app);
  try {
    const prompt = 'Resume https://docs.appian.com/suite/help/26.9/sail.html?token=abc';
    const first = await (await postProcess(server.baseUrl, { prompt })).json();
    assert.equal(first.data.usedAutoTxt, false);
    assert.equal(first.meta.urlExtractionStatus, 'extracted');
    assert.equal(first.meta.geminiTrace.fromCache, false);
    assert.ok(stub.calls[0].contents.some((p) => p.text && p.text.includes('[CONTENIDO_URL_EXTRAIDO:')));
    assert.ok(stub.calls[0].config.responseJsonSchema);
    const logs = getLogs().filter((entry) => entry.source === 'URL_EXTRACT');
    assert.equal(logs[0].detail, 'https://docs.appian.com/suite/help/26.9/sail.html');
    const second = await (await postProcess(server.baseUrl, { prompt })).json();
    assert.equal(second.meta.urlExtractionStatus, 'extracted');
    assert.equal(second.meta.geminiTrace.fromCache, true);
    assert.equal(second.rateLimit.remaining, first.rateLimit.remaining);
    assert.equal(extractorCalls, 1);
    assert.equal(stub.calls.length, 1);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('E2E URL fallback_search activa googleSearch y registra trazas', async () => {
  clearLogs();
  const wrapped = `Según búsqueda:\n\`\`\`json\n${JSON.stringify(SUCCESS)}\n\`\`\``;
  const stub = makeGeminiStub([wrapped]);
  const urlExtractor = async () => ({ ok: false, blocked: false, reason: 'http_403' });
  const fixture = createFixture({ aiServiceOptions: { getClient: stub.getClient }, urlExtractor });
  const server = await startServer(fixture.app);
  try {
    const response = await postProcess(server.baseUrl, { prompt: 'Explica https://docs.appian.com/blocked' });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.meta.urlExtractionStatus, 'fallback_search');
    assert.equal(body.meta.geminiTrace.usedGoogleSearchFallback, true);
    assert.deepEqual(stub.calls[0].config.tools, [{ googleSearch: {} }]);
    assert.equal('responseMimeType' in stub.calls[0].config, false);
    assert.equal('responseJsonSchema' in stub.calls[0].config, false);
    const sources = new Set(getLogs().map((entry) => entry.source));
    assert.ok(sources.has('URL_EXTRACT') && sources.has('GOOGLE_SEARCH'));
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('E2E URL bloqueada devuelve failed sin googleSearch y 429 evita fetch', async () => {
  clearLogs();
  const stub = makeGeminiStub([JSON.stringify(SUCCESS)]);
  let extractorCalls = 0;
  const urlExtractor = async () => {
    extractorCalls += 1;
    return { ok: false, blocked: true, reason: 'blocked_host' };
  };
  const fixture = createFixture({ aiServiceOptions: { getClient: stub.getClient }, urlExtractor });
  fixture.configModule.updateConfig({ maxRequestsPerMinute: 1 });
  const server = await startServer(fixture.app);
  try {
    const first = await postProcess(server.baseUrl, { prompt: 'Lee http://169.254.169.254/latest' });
    assert.equal(first.status, 200);
    assert.equal((await first.json()).meta.urlExtractionStatus, 'failed');
    assert.equal('tools' in stub.calls[0].config, false);
    assert.ok(stub.calls[0].config.responseJsonSchema);
    assert.ok(getLogs().some((entry) => entry.level === 'WARN' && entry.source === 'URL_EXTRACT'));
    const blocked = await postProcess(server.baseUrl, { prompt: 'Otra https://docs.appian.com/two' });
    assert.equal(blocked.status, 429);
    assert.equal(extractorCalls, 1);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});
