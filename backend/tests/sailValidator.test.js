const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAiService, AiProviderError, parseStructuredResponse } = require('../services/aiService');
const { validateSailOutput, stripCodeFences, SailValidationError } = require('../utils/sailValidator');
const { createFixture } = require('./helpers/fixture');

const VALID = {
  spokenSummary: 'Se crea una interfaz con variables locales para el formulario.',
  codeOutput: 'a!localVariables(local!x: 1, a!textField(value: property(local!x, "a", null)))',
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

test('valida SAIL moderno y limpia fences de codeOutput', () => {
  const fixture = createFixture();
  const sailConfig = fixture.configModule.getSailConfig();
  try {
    const result = validateSailOutput({
      spokenSummary: VALID.spokenSummary,
      codeOutput: `\`\`\`\n${VALID.codeOutput}\n\`\`\``,
    }, sailConfig);
    assert.deepEqual(result, VALID);
    assert.equal(stripCodeFences('```sail\na!textField()\n```'), 'a!textField()');
  } finally {
    fixture.cleanup();
  }
});

test('rechaza sintaxis obsoleta, paréntesis desbalanceados y código en spokenSummary', () => {
  const fixture = createFixture();
  const sailConfig = fixture.configModule.getSailConfig();
  try {
    assert.throws(() => validateSailOutput({
      spokenSummary: VALID.spokenSummary,
      codeOutput: 'load(local!x: 1, a!textField())',
    }, sailConfig), SailValidationError);
    assert.throws(() => validateSailOutput({
      spokenSummary: VALID.spokenSummary,
      codeOutput: 'a!localVariables(local!x: 1',
    }, sailConfig), SailValidationError);
    assert.throws(() => validateSailOutput({
      spokenSummary: 'Usa fp!data para leer el dato.',
      codeOutput: VALID.codeOutput,
    }, sailConfig), SailValidationError);
    assert.equal(validateSailOutput({
      spokenSummary: 'Usa a!localVariables para crear la variable.',
      codeOutput: VALID.codeOutput,
    }, sailConfig).spokenSummary, 'Usa localVariables para crear la variable.');
  } finally {
    fixture.cleanup();
  }
});

test('salida SAIL inválida del proveedor se reintenta una sola vez', async () => {
  const fixture = createFixture();
  const legacy = JSON.stringify({ ...VALID, codeOutput: 'with(local!x: 1, a!textField())' });
  const stub = makeClient([legacy, JSON.stringify(VALID)]);
  const delays = [];
  const aiService = createAiService(fixture.configModule, {
    getClient: stub.getClient,
    delay: async (ms) => delays.push(ms),
  });
  try {
    const result = await aiService.generate({ parts: [{ text: 'Crea un campo' }] });
    assert.deepEqual(result, VALID);
    assert.equal(stub.calls.length, 2);
    assert.deepEqual(delays, [fixture.configModule.getAiConfig().retryBackoffMs]);
  } finally {
    fixture.cleanup();
  }
});

test('parseStructuredResponse rechaza claves antiguas', () => {
  const fixture = createFixture();
  try {
    const raw = JSON.stringify({ ...VALID, codigo_appian: VALID.codeOutput });
    assert.throws(
      () => parseStructuredResponse(raw, fixture.configModule.getSailConfig()),
      AiProviderError,
    );
  } finally {
    fixture.cleanup();
  }
});
