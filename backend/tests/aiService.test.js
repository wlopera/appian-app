const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAiService, AiProviderError, parseStructuredResponse } = require('../services/aiService');
const { RESPONSE_JSON_SCHEMA, buildSystemInstruction } = require('../services/aiInstructions');
const { createFixture } = require('./helpers/fixture');

function makeStub(responses) {
  const calls = [];
  let index = 0;
  const getClient = () => ({
    models: {
      generateContent: async (request) => {
        calls.push(request);
        const next = responses[index] || responses[responses.length - 1];
        index += 1;
        if (next instanceof Error) throw next;
        return { text: next };
      },
    },
  });
  return { calls, getClient };
}

const VALID_JSON = JSON.stringify({
  spokenSummary: 'Se crea una interfaz con variables locales.',
  codeOutput: 'a!localVariables(local!x: 1, a!textField(value: local!x))',
});

test('schema canónico y systemInstruction inyectan reglas SAIL y campos requeridos', () => {
  assert.equal(RESPONSE_JSON_SCHEMA.type, 'object');
  assert.deepEqual(RESPONSE_JSON_SCHEMA.required, ['spokenSummary', 'codeOutput']);
  assert.equal(RESPONSE_JSON_SCHEMA.properties.spokenSummary.type, 'string');
  assert.equal(RESPONSE_JSON_SCHEMA.properties.spokenSummary.nullable, false);
  assert.equal(RESPONSE_JSON_SCHEMA.properties.codeOutput.nullable, false);
  const instruction = buildSystemInstruction('26.9');
  assert.ok(instruction.includes('Appian 26.9'));
  assert.ok(instruction.includes('a!localVariables()'));
  assert.ok(instruction.includes('property(ri!data'));
});

test('generateContent usa responseMimeType, schema y modelo de ConfigModule', async () => {
  const fixture = createFixture();
  const stub = makeStub([VALID_JSON]);
  const aiService = createAiService(fixture.configModule, { getClient: stub.getClient });
  try {
    const result = await aiService.generate({ parts: [{ text: 'Crea un formulario' }] });
    assert.deepEqual(result, JSON.parse(VALID_JSON));
    assert.equal(stub.calls.length, 1);
    assert.equal(stub.calls[0].model, fixture.configModule.getConfig().aiModel);
    assert.equal(stub.calls[0].config.responseMimeType, 'application/json');
    assert.deepEqual(stub.calls[0].config.responseJsonSchema, RESPONSE_JSON_SCHEMA);
    assert.equal(stub.calls[0].config.systemInstruction, buildSystemInstruction(fixture.configModule.getConfig().appianVersion));
  } finally {
    fixture.cleanup();
  }
});

test('limpia fences de markdown y valida ambos campos canónicos', () => {
  const fixture = createFixture();
  const sailConfig = fixture.configModule.getSailConfig();
  try {
    const result = parseStructuredResponse(`\`\`\`json\n${VALID_JSON}\n\`\`\``, sailConfig);
    assert.equal(result.spokenSummary, 'Se crea una interfaz con variables locales.');
    assert.throws(() => parseStructuredResponse('{"spokenSummary":"solo uno"}', sailConfig), AiProviderError);
  } finally {
    fixture.cleanup();
  }
});

test('reintenta una sola vez ante JSON inválido y aplica el backoff configurado', async () => {
  const fixture = createFixture();
  const stub = makeStub(['```json\n{roto}\n```', VALID_JSON]);
  const delays = [];
  const aiService = createAiService(fixture.configModule, {
    getClient: stub.getClient,
    delay: async (ms) => delays.push(ms),
  });
  try {
    const result = await aiService.generate({ parts: [{ text: 'Revisa' }] });
    assert.equal(result.spokenSummary, 'Se crea una interfaz con variables locales.');
    assert.equal(stub.calls.length, 2);
    assert.deepEqual(delays, [fixture.configModule.getAiConfig().retryBackoffMs]);
  } finally {
    fixture.cleanup();
  }
});

test('fallo persistente del proveedor devuelve provider_error tras el reintento', async () => {
  const fixture = createFixture();
  const stub = makeStub([new Error('servicio no disponible')]);
  const aiService = createAiService(fixture.configModule, {
    getClient: stub.getClient,
    delay: async () => {},
  });
  try {
    await assert.rejects(
      () => aiService.generate({ parts: [{ text: 'Revisa' }] }),
      (error) => error instanceof AiProviderError
        && error.httpStatus === fixture.configModule.getAiConfig().providerErrorStatus
        && error.name === 'AiProviderError',
    );
    assert.equal(stub.calls.length, 2);
  } finally {
    fixture.cleanup();
  }
});

test('sin clave de API falla sin reintentar con HTTP 503', async () => {
  const fixture = createFixture();
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const stub = makeStub([VALID_JSON]);
  const aiService = createAiService(fixture.configModule, { getClient: stub.getClient });
  try {
    await assert.rejects(
      () => aiService.generate({ parts: [{ text: 'Revisa' }] }),
      (error) => error.httpStatus === fixture.configModule.getAiConfig().providerUnavailableStatus,
    );
    assert.equal(stub.calls.length, 0);
  } finally {
    if (previousKey !== undefined) process.env.GEMINI_API_KEY = previousKey;
    fixture.cleanup();
  }
});

test('grounding proactivo sin URL usa googleSearch, omite schema y mantiene urlExtractionStatus none', async () => {
  const fixture = createFixture();
  fixture.configModule.updateConfig({ appianVersion: '' });
  assert.ok(buildSystemInstruction(null).includes('Appian 24.x–26.x'));
  assert.equal(buildSystemInstruction(null).includes('Appian null'), false);
  assert.ok(buildSystemInstruction(null).includes('Old versions'));
  const groundingMetadata = { groundingChunks: [{ web: { uri: 'https://docs.appian.com/suite/help/26.9/Grid.html?t=1', title: 'Read-Only Grid' } }] };
  const stub = makeStub([`\`\`\`json\n${VALID_JSON}\n\`\`\``]);
  const getClient = () => ({ models: { generateContent: async (req) => ({ ...(await stub.getClient().models.generateContent(req)), candidates: [{ groundingMetadata }] }) } });
  const aiService = createAiService(fixture.configModule, { getClient });
  try {
    const res = await aiService.generate({ parts: [{ text: 'Configura a!gridField' }] }, { withMeta: true });
    assert.equal(res.meta.urlExtractionStatus, 'none');
    assert.equal(res.meta.geminiTrace.appianVersion, 'auto');
    assert.equal(res.meta.geminiTrace.usedGoogleSearchFallback, false);
    assert.equal(res.meta.geminiTrace.grounding.mode, 'official_search_restricted');
    assert.equal(res.meta.geminiTrace.grounding.sources[0].url, 'https://docs.appian.com/suite/help/26.9/Grid.html');
    assert.deepEqual(stub.calls[0].config.tools, [{ googleSearch: {} }]);
    assert.equal('responseJsonSchema' in stub.calls[0].config, false);
    assert.equal('responseMimeType' in stub.calls[0].config, false);
  } finally {
    fixture.cleanup();
  }
});
