const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createFixture, startServer } = require('./helpers/fixture');
const { SUCCESS, postProcess } = require('./helpers/processForm');

function makeStub() {
  const calls = [];
  return {
    calls,
    getClient: () => ({ models: { generateContent: async (req) => { calls.push(req); return { text: JSON.stringify(SUCCESS) }; } } }),
  };
}

function makeDesignerText() {
  return [
    'a!cardLayout contents, link, height, style',
    'contents (Any Type): Components displayed inside the card.',
  ].join('\n');
}

function makeUrlStub() {
  return async (url) => (url.includes('ok-card')
    ? { ok: true, blocked: false, url, content: 'a!cardLayout official signature.' }
    : { ok: false, blocked: false, reason: 'http_403' });
}

test('POST /api/process debug con texto Designer reporta traza sanitizada sin texto crudo', async () => {
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub().getClient } });
  const server = await startServer(fixture.app);
  const designerRef = makeDesignerText();
  try {
    const res = await postProcess(server.baseUrl, {
      prompt: 'Error label en a!cardLayout',
      mode: 'debug',
      previousCode: 'a!cardLayout(label: "Hola")',
      debugDocReference: designerRef,
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.usedAutoTxt, false);
    assert.equal(body.meta.urlExtractionStatus, 'none');
    assert.deepEqual(body.meta.geminiTrace.debugReference, {
      provided: true, hasUrls: false, hasDesignerText: true, extractedChars: designerRef.length,
    });
    assert.equal(JSON.stringify(body.meta.geminiTrace.debugReference).includes('a!cardLayout'), false);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('POST /api/process debug refleja urlExtractionStatus extracted y fallback_search desde debugDocReference', async () => {
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub().getClient }, urlExtractor: makeUrlStub() });
  const server = await startServer(fixture.app);
  const base = { prompt: 'Corrige error', mode: 'debug', previousCode: 'a!cardLayout(label: "X")' };
  try {
    const okRes = await (await postProcess(server.baseUrl, {
      ...base, debugDocReference: 'https://docs.appian.com/suite/help/26.9/ok-card.html?token=secret123',
    })).json();
    assert.equal(okRes.meta.urlExtractionStatus, 'extracted');
    assert.equal(okRes.meta.geminiTrace.debugReference.hasUrls, true);
    assert.equal(JSON.stringify(okRes.meta.geminiTrace).includes('secret123'), false);
    const fbRes = await (await postProcess(server.baseUrl, {
      ...base, debugDocReference: 'https://docs.appian.com/suite/help/26.9/fail-only.html',
    })).json();
    assert.equal(fbRes.meta.urlExtractionStatus, 'fallback_search');
    assert.equal(fbRes.meta.geminiTrace.usedGoogleSearchFallback, true);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('POST /api/process debug con URL fallida y texto Designer suficiente no activa googleSearch fallback', async () => {
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub().getClient }, urlExtractor: makeUrlStub() });
  const server = await startServer(fixture.app);
  try {
    const res = await (await postProcess(server.baseUrl, {
      prompt: 'Corrige error',
      mode: 'debug',
      previousCode: 'a!cardLayout(label: "X")',
      debugDocReference: `https://docs.appian.com/suite/help/26.9/fail-with-text.html\n${makeDesignerText()}`,
    })).json();
    assert.equal(res.meta.urlExtractionStatus, 'failed');
    assert.equal(res.meta.geminiTrace.usedGoogleSearchFallback, false);
    assert.equal(res.meta.geminiTrace.debugReference.hasDesignerText, true);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('POST /api/process ignora debugDocReference en generate sin invocar procesador', async () => {
  let refCalls = 0;
  const fixture = createFixture({
    aiServiceOptions: { getClient: makeStub().getClient },
    debugReferenceProcessor: async () => { refCalls += 1; },
  });
  const server = await startServer(fixture.app);
  try {
    const res = await postProcess(server.baseUrl, {
      prompt: 'Crea un formulario sencillo', mode: 'generate',
      debugDocReference: 'https://docs.appian.com/suite/help/26.9/Card.html',
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(refCalls, 0);
    assert.equal(body.meta.geminiTrace.debugReference.provided, false);
    assert.equal(body.meta.urlExtractionStatus, 'none');
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('pipeline ejecuta debugReferenceProcessor solo tras cache miss y rateLimiter', async () => {
  let refCalls = 0;
  const debugReferenceProcessor = async (text) => {
    refCalls += 1;
    return {
      summary: text, urlFallbackRequired: false, urlExtractionStatus: 'none', extractedUrls: [], failedUrls: [],
      trace: { provided: true, hasUrls: false, hasDesignerText: true, extractedChars: text.length },
    };
  };
  const fixture = createFixture({ aiServiceOptions: { getClient: makeStub().getClient }, debugReferenceProcessor });
  fixture.configModule.updateConfig({ maxRequestsPerMinute: 2 });
  const server = await startServer(fixture.app);
  const req = { prompt: 'Corrige label', mode: 'debug', previousCode: 'a!cardLayout(label: "A")', debugDocReference: 'a!cardLayout contents, link' };
  try {
    const first = await (await postProcess(server.baseUrl, req)).json();
    const cached = await (await postProcess(server.baseUrl, req)).json();
    assert.equal(refCalls, 1);
    assert.equal(first.rateLimit.remaining, 1);
    assert.equal(cached.rateLimit.remaining, 1);
    assert.equal(cached.meta.geminiTrace.fromCache, true);
    const changed = await (await postProcess(server.baseUrl, { ...req, debugDocReference: 'a!boxLayout label, contents' })).json();
    assert.equal(refCalls, 2);
    assert.equal(changed.rateLimit.remaining, 0);
    const blocked = await postProcess(server.baseUrl, { ...req, debugDocReference: 'a!columnLayout width' });
    assert.equal(blocked.status, 429);
    assert.equal(refCalls, 2);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});
