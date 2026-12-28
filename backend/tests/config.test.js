const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { ConfigModule } = require('../config/configModule');
const { CANONICAL_KEYS, SOURCE_CONFIG, createFixture, startServer } = require('./helpers/fixture');

const defaults = JSON.parse(fs.readFileSync(SOURCE_CONFIG, 'utf8'));

function putConfig(baseUrl, payload) {
  return fetch(`${baseUrl}/api/config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

test('GET /api/config cumple el contrato canónico y no expone secretos', async () => {
  const fixture = createFixture();
  const server = await startServer(fixture.app);
  try {
    const response = await fetch(`${server.baseUrl}/api/config`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(Object.keys(body).sort(), [...CANONICAL_KEYS].sort());
    assert.equal(body.apiKeyOverride, null);
    assert.equal(body.appianVersion, defaults.appianVersion);
    assert.equal(body.maxRequestsPerMinute, defaults.maxRequestsPerMinute);
    assert.equal(body.autoTxtLineThreshold, defaults.autoTxtLineThreshold);
    assert.equal(body.aiModel, defaults.aiModel);
    assert.equal(body.ttsRate, defaults.ttsRate);
    assert.deepEqual(body.officialDocs, defaults.officialDocs);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('PUT /api/config actualiza en caliente y persiste en disco', async () => {
  const fixture = createFixture();
  const server = await startServer(fixture.app);
  try {
    const patch = {
      appianVersion: '26.3',
      maxRequestsPerMinute: 3,
      autoTxtLineThreshold: 40,
      ttsRate: 1.25,
      aiModel: 'gemini-2.5-flash-lite',
    };
    const response = await putConfig(server.baseUrl, patch);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      ...patch, apiKeyOverride: null, officialDocs: defaults.officialDocs,
    });
    const reloaded = new ConfigModule({
      configPath: fixture.configPath,
      secretsPath: fixture.secretsPath,
    });
    assert.equal(reloaded.getConfig().appianVersion, '26.3');
    assert.equal(reloaded.getConfig().maxRequestsPerMinute, 3);
    assert.equal(reloaded.getConfig().autoTxtLineThreshold, 40);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('apiKeyOverride es de solo escritura y no se filtra', async () => {
  const fixture = createFixture();
  const server = await startServer(fixture.app);
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'env-secret-key';
  try {
    const response = await putConfig(server.baseUrl, { apiKeyOverride: 'override-secret-key' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.apiKeyOverride, null);
    assert.ok(!JSON.stringify(body).includes('override-secret-key'));
    assert.ok(!fs.readFileSync(fixture.configPath, 'utf8').includes('override-secret-key'));
    assert.equal(fixture.configModule.getApiKey(), 'override-secret-key');
    const get = await (await fetch(`${server.baseUrl}/api/config`)).json();
    assert.equal(get.apiKeyOverride, null);
    await putConfig(server.baseUrl, { apiKeyOverride: null });
    assert.equal(fixture.configModule.getApiKey(), 'env-secret-key');
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    await server.close();
    fixture.cleanup();
  }
});

test('PUT /api/config rechaza parámetros inválidos con HTTP 400', async () => {
  const fixture = createFixture();
  const server = await startServer(fixture.app);
  try {
    const cases = [
      { maxRequestsPerMinute: 0 }, { ttsRate: 'rapido' }, { desconocido: 1 }, [],
      { appianVersion: 'x'.repeat(21) }, { appianVersion: '26 9' },
      { officialDocs: { enabled: 'si' } },
      { officialDocs: { docPathSegment: 'suite/help/' } },
      { officialDocs: { allowedDomains: ['http://docs.appian.com'] } },
      { officialDocs: { allowedDomains: ['https://user:pass@docs.appian.com'] } },
      { officialDocs: { allowedDomains: ['https://docs.appian.com/foo'] } },
      { officialDocs: { enabled: true, restrictToAllowedDomains: true, allowedDomains: [] } },
      { officialDocs: { extra: true } },
    ];
    for (const payload of cases) {
      const response = await putConfig(server.baseUrl, payload);
      assert.equal(response.status, 400);
      const body = await response.json();
      assert.equal(body.status, 'invalid_config');
      assert.equal(typeof body.message, 'string');
    }
  } finally {
    await server.close();
    fixture.cleanup();
  }
});

test('appianVersion es opcional y officialDocs se normaliza con fallback seguro', async () => {
  const fixture = createFixture();
  const server = await startServer(fixture.app);
  try {
    const resEmpty = await putConfig(server.baseUrl, { appianVersion: '' });
    assert.equal((await resEmpty.json()).appianVersion, null);
    const resDocs = await putConfig(server.baseUrl, {
      appianVersion: null,
      officialDocs: { allowedDomains: ['https://docs.appian.com/', 'https://docs.appian.com'] },
    });
    const body = await resDocs.json();
    assert.equal(body.appianVersion, null);
    assert.deepEqual(body.officialDocs.allowedDomains, ['https://docs.appian.com']);
    const raw = JSON.parse(fs.readFileSync(fixture.configPath, 'utf8'));
    delete raw.officialDocs;
    fs.writeFileSync(fixture.configPath, JSON.stringify(raw, null, 2), 'utf8');
    const reloaded = new ConfigModule({ configPath: fixture.configPath, secretsPath: fixture.secretsPath });
    assert.equal(reloaded.getConfig().appianVersion, null);
    assert.deepEqual(reloaded.getConfig().officialDocs, defaults.officialDocs);
  } finally {
    await server.close();
    fixture.cleanup();
  }
});
