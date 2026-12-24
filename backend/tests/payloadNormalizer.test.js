const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizePayload, PayloadError } = require('../utils/payloadNormalizer');
const { createFixture } = require('./helpers/fixture');

function makeRequest(body = {}, files = {}) {
  return { body, files };
}

function makeFile(mimetype, content, filename = 'sample') {
  const buffer = Buffer.from(content, 'utf8');
  return { filename, mimetype, buffer, size: buffer.length };
}

test('prompt corto no activa Auto-TXT', () => {
  const fixture = createFixture();
  try {
    const result = normalizePayload(makeRequest({ prompt: 'Crea un formulario SAIL' }), fixture.configModule);
    assert.equal(result.usedAutoTxt, false);
    assert.equal(result.parts.length, 1);
    assert.equal(result.parts[0].text, 'Crea un formulario SAIL');
    assert.equal(result.meta.autoTxtFilename, null);
  } finally {
    fixture.cleanup();
  }
});

test('prompt por encima del umbral se empaqueta en .txt en memoria', () => {
  const fixture = createFixture();
  const threshold = fixture.configModule.getConfig().autoTxtLineThreshold;
  const prompt = Array.from({ length: threshold + 1 }, (_, i) => `linea ${i}`).join('\n');
  try {
    const result = normalizePayload(makeRequest({ prompt }), fixture.configModule);
    assert.equal(result.usedAutoTxt, true);
    assert.equal(result.parts.length, 1);
    assert.ok(result.parts[0].text.includes('payload.txt'));
    assert.ok(result.parts[0].text.includes(prompt));
  } finally {
    fixture.cleanup();
  }
});

test('interruptor manual fuerza Auto-TXT sin superar el umbral', () => {
  const fixture = createFixture();
  try {
    const result = normalizePayload(
      makeRequest({ prompt: 'Corrige este error', autoTxtManual: 'true' }),
      fixture.configModule,
    );
    assert.equal(result.usedAutoTxt, true);
    assert.equal(result.meta.autoTxtFilename, 'payload.txt');
  } finally {
    fixture.cleanup();
  }
});

test('admite archivo .txt e imagen convirtiendo la imagen a inlineData', () => {
  const fixture = createFixture();
  const textFile = makeFile('text/plain', 'codigo SAIL', 'codigo.txt');
  const imageFile = makeFile('image/png', 'imagen-binaria', 'error.png');
  try {
    const result = normalizePayload(
      makeRequest({ prompt: 'Diagnostica' }, {
        autoTxtFile: [textFile],
        imageFile: [imageFile],
      }),
      fixture.configModule,
    );
    assert.equal(result.usedAutoTxt, true);
    assert.equal(result.parts.length, 3);
    assert.ok(result.parts[1].text.includes('codigo SAIL'));
    assert.equal(result.parts[2].inlineData.mimeType, 'image/png');
    assert.equal(result.parts[2].inlineData.data, imageFile.buffer.toString('base64'));
  } finally {
    fixture.cleanup();
  }
});

test('rechaza prompt vacío y MIME de imagen no permitido', () => {
  const fixture = createFixture();
  try {
    assert.throws(() => normalizePayload(makeRequest({ prompt: '   ' }), fixture.configModule), PayloadError);
    assert.throws(() => normalizePayload(
      makeRequest({ prompt: 'Revisa' }, { imageFile: [makeFile('application/pdf', 'x')] }),
      fixture.configModule,
    ), PayloadError);
  } finally {
    fixture.cleanup();
  }
});
