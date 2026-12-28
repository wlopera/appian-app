const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createFixture, startServer } = require('./helpers/fixture');
const { SUCCESS, postProcess } = require('./helpers/processForm');

function createE2e(responses) {
  let index = 0;
  const calls = [];
  const delays = [];
  const getClient = () => ({
    models: {
      generateContent: async (request) => {
        calls.push(request);
        const next = responses[Math.min(index, responses.length - 1)];
        index += 1;
        return { text: next };
      },
    },
  });
  const fixture = createFixture({
    aiServiceOptions: { getClient, delay: async (ms) => delays.push(ms) },
  });
  return { fixture, calls, delays, index: () => index };
}

async function putConfig(baseUrl, patch) {
  return fetch(`${baseUrl}/api/config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

test('E2E: config -> Auto-TXT -> SAIL validado -> caché y cuota', async () => {
  const valid = `\`\`\`json\n${JSON.stringify(SUCCESS)}\n\`\`\``;
  const env = createE2e([valid]);
  const server = await startServer(env.fixture.app);
  try {
    const updated = await putConfig(server.baseUrl, { maxRequestsPerMinute: 5 });
    assert.equal(updated.status, 200);
    const form = { prompt: 'Crea un formulario SAIL', autoTxtManual: true, imageFile: { content: 'imagen', mimetype: 'image/png', filename: 'error.png' } };
    const first = await postProcess(server.baseUrl, form);
    const body = await first.json();
    assert.equal(first.status, 200);
    assert.deepEqual(Object.keys(body).sort(), ['data', 'meta', 'rateLimit', 'status']);
    assert.deepEqual(body.data, { ...SUCCESS, usedAutoTxt: true });
    assert.equal(body.meta.urlExtractionStatus, 'none');
    assert.equal(body.meta.geminiTrace.fromCache, false);
    assert.equal(body.rateLimit.remaining, 4);
    assert.equal(env.calls[0].config.responseMimeType, 'application/json');
    assert.equal(env.calls[0].contents.length, 2);
    const duplicate = await postProcess(server.baseUrl, form);
    const dupBody = await duplicate.json();
    assert.equal(dupBody.data.codeOutput, SUCCESS.codeOutput);
    assert.equal(dupBody.rateLimit.remaining, 4);
    assert.equal(env.index(), 1);
    assert.equal(env.fixture.rateLimiter.getStatus().remaining, 4);
  } finally {
    await server.close();
    env.fixture.cleanup();
  }
});

test('E2E: SAIL inválido persistente agota el reintento y devuelve 502', async () => {
  const invalid = JSON.stringify({
    spokenSummary: 'Explicación limpia.',
    codeOutput: 'load(local!x: 1, a!textField())',
  });
  const env = createE2e([invalid]);
  const server = await startServer(env.fixture.app);
  try {
    const response = await postProcess(server.baseUrl, { prompt: 'Genera SAIL' });
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.equal(body.status, 'provider_error');
    assert.equal(body.message, 'No se pudo obtener una respuesta válida del proveedor de IA.');
    assert.equal(body.meta.geminiTrace.attempts, 2);
    assert.equal(env.index(), 2);
    assert.equal(env.delays.length, 1);
  } finally {
    await server.close();
    env.fixture.cleanup();
  }
});

test('E2E: límite en caliente bloquea con 429 y cuenta regresiva', async () => {
  const env = createE2e([JSON.stringify(SUCCESS)]);
  const server = await startServer(env.fixture.app);
  try {
    await putConfig(server.baseUrl, { maxRequestsPerMinute: 1 });
    assert.equal((await postProcess(server.baseUrl, { prompt: 'Primera' })).status, 200);
    const blocked = await postProcess(server.baseUrl, { prompt: 'Segunda' });
    assert.equal(blocked.status, 429);
    const body = await blocked.json();
    assert.equal(body.status, 'rate_limited');
    assert.equal(body.rateLimit.remaining, 0);
    assert.ok(body.rateLimit.resetInSeconds > 0);
    assert.equal(Number(blocked.headers.get('retry-after')), body.rateLimit.resetInSeconds);
    const cachedHit = await postProcess(server.baseUrl, { prompt: 'Primera' });
    assert.equal(cachedHit.status, 200);
    assert.equal((await cachedHit.json()).rateLimit.remaining, 0);
    assert.equal(env.index(), 1);
  } finally {
    await server.close();
    env.fixture.cleanup();
  }
});
