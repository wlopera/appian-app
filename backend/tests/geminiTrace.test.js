const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeTraceParts, buildGeminiTrace } = require('../utils/geminiTrace');
const { createFixture, startServer } = require('./helpers/fixture');
const { SUCCESS, postProcess } = require('./helpers/processForm');

function makeStub(responses) {
  let index = 0;
  return () => ({ models: { generateContent: async () => {
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;
    if (next instanceof Error) throw next;
    return { text: next };
  } } });
}

test('sanitizeTraceParts elimina queries, trunca texto y omite base64 crudo', () => {
  const rawBase64 = Buffer.from('binary-image-data').toString('base64');
  const parts = sanitizeTraceParts([
    { text: 'Consulta https://docs.appian.com/suite/help?token=secret123 texto largo extra' },
    { inlineData: { mimeType: 'image/webp', data: rawBase64 } },
  ], 45);
  assert.equal(parts[0].kind, 'text');
  assert.equal(parts[0].truncated, true);
  assert.equal(parts[0].text.includes('token='), false);
  assert.deepEqual(parts[1], { kind: 'image', mimeType: 'image/webp', bytes: Buffer.byteLength('binary-image-data'), base64Length: rawBase64.length });
  const disabled = buildGeminiTrace({ currentConfig: { aiModel: 'm', appianVersion: '26.9' }, generateConfig: { systemInstruction: 'sys', temperature: 0.1 }, payload: { parts: [] }, traceConfig: { enabled: false } });
  assert.equal(disabled, null);
});

test('POST /api/process genera traza en generate con imagen sin filtrar secretos ni base64', async () => {
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub([JSON.stringify(SUCCESS)]) } });
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'env-ultra-secret-value';
  fixture.configModule.updateConfig({ apiKeyOverride: 'override-ultra-secret-value' });
  const server = await startServer(fixture.app);
  try {
    const imgBytes = Buffer.from('fake-png-content');
    const res = await postProcess(server.baseUrl, { prompt: 'Crea un formulario', imageFile: { content: imgBytes, mimetype: 'image/png', filename: 'ui.png' } });
    const body = await res.json();
    const raw = JSON.stringify(body);
    assert.equal(res.status, 200);
    assert.equal(raw.includes('env-ultra-secret-value') || raw.includes('override-ultra-secret-value') || raw.includes(imgBytes.toString('base64')), false);
    const trace = body.meta.geminiTrace;
    assert.equal(trace.mode, 'generate');
    assert.equal(trace.attempts, 1);
    assert.equal(trace.fromCache, false);
    assert.equal(trace.durationMs >= 0, true);
    assert.ok(trace.systemInstruction.includes('Appian'));
    assert.deepEqual(trace.parts[1], { kind: 'image', mimeType: 'image/png', bytes: imgBytes.length, base64Length: imgBytes.toString('base64').length });
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = prevKey;
    await server.close(); fixture.cleanup();
  }
});

test('POST /api/process registra modo debug con previousCode en meta.geminiTrace', async () => {
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub([JSON.stringify(SUCCESS)]) } });
  const server = await startServer(fixture.app);
  try {
    const body = await (await postProcess(server.baseUrl, { prompt: 'Corrige nulo', mode: 'debug', previousCode: 'a!textField(value: local!x)' })).json();
    assert.equal(body.meta.geminiTrace.mode, 'debug');
    assert.equal(body.meta.geminiTrace.temperature, 0.1);
    assert.ok(body.meta.geminiTrace.parts.some((p) => p.kind === 'text' && p.text.includes('[CODIGO_SAIL_PREVIO]')));
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('POST /api/process refleja URL extracted, caché y fallback googleSearch en traza', async () => {
  const urlExtractor = async (url) => (
    url.includes('fallback')
      ? { ok: false, blocked: false, reason: 'http_403' }
      : { ok: true, blocked: false, url, content: 'Documentación oficial de a!cardLayout en Appian.' }
  );
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub([JSON.stringify(SUCCESS)]) }, urlExtractor });
  const server = await startServer(fixture.app);
  try {
    const prompt = 'Resume https://docs.appian.com/suite/help/cards.html?token=xyz';
    const first = await (await postProcess(server.baseUrl, { prompt })).json();
    assert.equal(first.meta.geminiTrace.urlExtractionStatus, 'extracted');
    assert.equal(first.meta.geminiTrace.fromCache, false);
    assert.equal(first.meta.geminiTrace.attempts, 1);
    assert.equal(JSON.stringify(first.meta.geminiTrace.parts).includes('token='), false);
    const cached = await (await postProcess(server.baseUrl, { prompt })).json();
    assert.equal(cached.meta.geminiTrace.fromCache, true);
    assert.equal(cached.meta.geminiTrace.attempts, 0);
    assert.equal(cached.meta.geminiTrace.durationMs, 0);
    const fb = await (await postProcess(server.baseUrl, { prompt: 'Lee https://docs.appian.com/fallback' })).json();
    assert.equal(fb.meta.geminiTrace.urlExtractionStatus, 'fallback_search');
    assert.equal(fb.meta.geminiTrace.usedGoogleSearchFallback, true);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('POST /api/process incluye meta.geminiTrace sanitizado en fallos 400, 429, 502 y 503', async () => {
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub([new Error('boom')]), delay: async () => {} } });
  fixture.configModule.updateConfig({ maxRequestsPerMinute: 1 });
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-key';
  const server = await startServer(fixture.app);
  try {
    const bad = await postProcess(server.baseUrl, { prompt: 'Sin código', mode: 'debug' });
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).meta.geminiTrace.mode, 'debug');
    const err502 = await postProcess(server.baseUrl, { prompt: 'Falla proveedor' });
    assert.equal(err502.status, 502);
    assert.equal((await err502.json()).meta.geminiTrace.attempts, 2);
    const err429 = await postProcess(server.baseUrl, { prompt: 'Otra consulta' });
    assert.equal(err429.status, 429);
    assert.equal((await err429.json()).meta.geminiTrace.attempts, 0);
    fixture.rateLimiter.reset();
    delete process.env.GEMINI_API_KEY;
    const err503 = await postProcess(server.baseUrl, { prompt: 'Sin clave' });
    assert.equal(err503.status, 503);
    assert.equal((await err503.json()).meta.geminiTrace.attempts, 0);
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    await server.close();
    fixture.cleanup();
  }
});

test('POST /api/process incluye grounding y appianVersion auto sin query en fuentes', async () => {
  const meta = { groundingChunks: [{ web: { uri: 'https://docs.appian.com/suite/help/26.12/Grid.html?x=secret', title: 'Read-Only Grid' } }] };
  const getClient = () => ({ models: { generateContent: async () => ({ text: JSON.stringify(SUCCESS), candidates: [{ groundingMetadata: meta }] }) } });
  const fixture = createFixture({ aiServiceOptions: { getClient }, urlExtractor: async (url) => ({ ok: true, blocked: false, url, content: 'Docs Appian.' }) });
  fixture.configModule.updateConfig({ appianVersion: '' });
  const server = await startServer(fixture.app);
  try {
    const pro = await (await postProcess(server.baseUrl, { prompt: 'Ejemplo con a!gridField' })).json();
    assert.equal(pro.meta.urlExtractionStatus, 'none');
    assert.equal(pro.meta.geminiTrace.appianVersion, 'auto');
    assert.equal(pro.meta.geminiTrace.usedGoogleSearchFallback, false);
    assert.equal(pro.meta.geminiTrace.grounding.mode, 'official_search_restricted');
    assert.equal(pro.meta.geminiTrace.grounding.sources[0].url, 'https://docs.appian.com/suite/help/26.12/Grid.html');
    const urlRes = await (await postProcess(server.baseUrl, { prompt: 'Lee https://docs.appian.com/suite/help/26.9/Card.html?s=1' })).json();
    assert.equal(urlRes.meta.geminiTrace.grounding.mode, 'official_url');
    assert.equal(urlRes.meta.geminiTrace.grounding.sources[0].docVersion, '26.9');
    assert.deepEqual(urlRes.meta.geminiTrace.debugReference, { provided: false, hasUrls: false, hasDesignerText: false, extractedChars: 0 });
  } finally { await server.close(); fixture.cleanup(); }
});
