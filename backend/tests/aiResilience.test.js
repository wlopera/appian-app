const fs = require('node:fs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAiService, AiProviderError, PROVIDER_ERROR_MESSAGE } = require('../services/aiService');
const { TIMEOUT_ERROR_MESSAGE, QUOTA_ERROR_MESSAGE } = require('../utils/aiResilience');
const { createFixture, startServer } = require('./helpers/fixture');
const { postProcess, makeAiService } = require('./helpers/processForm');

const VALID_JSON = JSON.stringify({
  spokenSummary: 'Se ajustó la tabla correctamente.',
  codeOutput: 'a!localVariables(local!x: 1, a!textField(value: local!x))',
});

function setRequestTimeout(fixture, requestTimeoutMs) {
  const raw = JSON.parse(fs.readFileSync(fixture.configPath, 'utf8'));
  raw.ai.requestTimeoutMs = requestTimeoutMs;
  fs.writeFileSync(fixture.configPath, JSON.stringify(raw, null, 2), 'utf8');
  fixture.configModule.settings = fixture.configModule.readJson(fixture.configPath);
}

function makeQuotaError() {
  const err = new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"quota exceeded"}}');
  err.status = 429;
  return err;
}

test('timeout en generateContent rechaza con HTTP 504 sin reintentar y aborta signal', async () => {
  const fixture = createFixture();
  setRequestTimeout(fixture, 40);
  const calls = [];
  const getClient = () => ({ models: { generateContent: async (req) => {
    calls.push(req);
    return new Promise(() => {});
  } } });
  const aiService = createAiService(fixture.configModule, { getClient });
  try {
    await assert.rejects(
      () => aiService.generate({ parts: [{ text: 'Crea un grid' }] }),
      (err) => err instanceof AiProviderError
        && err.httpStatus === 504
        && err.publicMessage === TIMEOUT_ERROR_MESSAGE
        && /tiempo máximo/i.test(err.publicMessage),
    );
    assert.equal(calls.length, 1);
    assert.ok(calls[0].config.abortSignal && calls[0].config.abortSignal.aborted === true);
    assert.equal('abortSignal' in (calls[0].config || {}) && calls[0].config.abortSignal.aborted, true);
  } finally { fixture.cleanup(); }
});

test('429 RESOURCE_EXHAUSTED con googleSearch degrada una vez sin tools y restaura schema', async () => {
  const fixture = createFixture();
  const calls = [];
  const getClient = () => ({ models: { generateContent: async (req) => {
    calls.push(req);
    if (calls.length === 1) throw makeQuotaError();
    return { text: VALID_JSON };
  } } });
  const aiService = createAiService(fixture.configModule, { getClient, delay: async () => {} });
  try {
    const res = await aiService.generate(
      { mode: 'debug', previousCode: 'a!textField()', parts: [{ text: 'Ajusta tabla' }] },
      { withMeta: true },
    );
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0].config.tools, [{ googleSearch: {} }]);
    assert.equal('tools' in calls[1].config, false);
    assert.equal(calls[1].config.responseMimeType, 'application/json');
    assert.ok(calls[1].config.responseJsonSchema);
    assert.equal(res.meta.geminiTrace.grounding.mode, 'model_only');
    assert.equal(res.data.spokenSummary, 'Se ajustó la tabla correctamente.');
  } finally { fixture.cleanup(); }
});

test('429 sin googleSearch devuelve HTTP 503 con mensaje claro y error 502 genérico se conserva', async () => {
  const calls = [];
  const quotaGetClient = () => ({ models: { generateContent: async (req) => {
    calls.push(req);
    throw makeQuotaError();
  } } });
  const fixture = createFixture({ aiServiceOptions: { getClient: quotaGetClient, delay: async () => {} } });
  fixture.configModule.updateConfig({ officialDocs: { enabled: false } });
  const server = await startServer(fixture.app);
  try {
    const res = await postProcess(server.baseUrl, { prompt: 'Ajusta tabla' });
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.equal(body.status, 'provider_error');
    assert.equal(body.message, QUOTA_ERROR_MESSAGE);
    assert.equal(calls.length, 1);
  } finally { await server.close(); fixture.cleanup(); }

  const genericFixture = createFixture({ aiService: makeAiService(new AiProviderError(502, 'fallo interno', false)) });
  const genericServer = await startServer(genericFixture.app);
  try {
    const res = await postProcess(genericServer.baseUrl, { prompt: 'Revisa' });
    const body = await res.json();
    assert.equal(res.status, 502);
    assert.equal(body.message, PROVIDER_ERROR_MESSAGE);
  } finally { await genericServer.close(); genericFixture.cleanup(); }
});
