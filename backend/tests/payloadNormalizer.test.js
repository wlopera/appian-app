const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizePayload, attachUrlExtraction, attachDebugReference, URL_EXTRACTION_STATUS, PayloadError,
} = require('../utils/payloadNormalizer');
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
  } finally { fixture.cleanup(); }
});

test('prompt por encima del umbral se empaqueta en .txt en memoria', () => {
  const fixture = createFixture();
  const threshold = fixture.configModule.getConfig().autoTxtLineThreshold;
  const prompt = Array.from({ length: threshold + 1 }, (_, i) => `linea ${i}`).join('\n');
  try {
    const result = normalizePayload(makeRequest({ prompt }), fixture.configModule);
    assert.equal(result.usedAutoTxt, true);
    assert.equal(result.parts.length, 1);
    assert.ok(result.parts[0].text.includes('payload.txt') && result.parts[0].text.includes(prompt));
  } finally { fixture.cleanup(); }
});

test('interruptor manual fuerza Auto-TXT sin superar el umbral', () => {
  const fixture = createFixture();
  try {
    const result = normalizePayload(makeRequest({ prompt: 'Corrige este error', autoTxtManual: 'true' }), fixture.configModule);
    assert.equal(result.usedAutoTxt, true);
    assert.equal(result.meta.autoTxtFilename, 'payload.txt');
  } finally { fixture.cleanup(); }
});

test('admite archivo .txt e imagen convirtiendo la imagen a inlineData', () => {
  const fixture = createFixture();
  const textFile = makeFile('text/plain', 'codigo SAIL', 'codigo.txt');
  const imageFile = makeFile('image/png', 'imagen-binaria', 'error.png');
  try {
    const result = normalizePayload(makeRequest({ prompt: 'Diagnostica' }, { autoTxtFile: [textFile], imageFile: [imageFile] }), fixture.configModule);
    assert.equal(result.usedAutoTxt, true);
    assert.equal(result.parts.length, 3);
    assert.ok(result.parts[1].text.includes('codigo SAIL'));
    assert.equal(result.parts[2].inlineData.mimeType, 'image/png');
    assert.equal(result.parts[2].inlineData.data, imageFile.buffer.toString('base64'));
  } finally { fixture.cleanup(); }
});

test('rechaza prompt vacío y MIME de imagen no permitido', () => {
  const fixture = createFixture();
  try {
    assert.throws(() => normalizePayload(makeRequest({ prompt: '   ' }), fixture.configModule), PayloadError);
    assert.throws(() => normalizePayload(makeRequest({ prompt: 'Revisa' }, { imageFile: [makeFile('application/pdf', 'x')] }), fixture.configModule), PayloadError);
  } finally { fixture.cleanup(); }
});

test('detecta primera URL y attachUrlExtraction no afecta usedAutoTxt', () => {
  const fixture = createFixture();
  const longContent = Array.from({ length: 160 }, (_, i) => `doc line ${i}`).join('\n');
  try {
    const base = normalizePayload(makeRequest({ prompt: 'Revisa https://docs.appian.com/suite/help/26.9/sail.html y https://otro.com' }), fixture.configModule);
    assert.equal(base.detectedUrl, 'https://docs.appian.com/suite/help/26.9/sail.html');
    assert.equal(base.urlExtractionStatus, URL_EXTRACTION_STATUS.NONE);
    assert.equal(base.usedAutoTxt, false);
    const enriched = attachUrlExtraction(base, { ok: true, url: base.detectedUrl, content: longContent });
    assert.equal(enriched.urlExtractionStatus, URL_EXTRACTION_STATUS.EXTRACTED);
    assert.equal(enriched.urlFallbackRequired, false);
    assert.equal(enriched.usedAutoTxt, false);
    assert.equal(base.parts.length, 1);
    assert.ok(enriched.parts[1].text.includes(`[CONTENIDO_URL_EXTRAIDO: ${base.detectedUrl}]`));
    assert.ok(enriched.parts[1].text.includes('[/CONTENIDO_URL_EXTRAIDO]'));
  } finally { fixture.cleanup(); }
});

test('attachUrlExtraction distingue fallback recuperable y bloqueo anti-SSRF', () => {
  const fixture = createFixture();
  try {
    const base = normalizePayload(makeRequest({ prompt: 'Consulta https://docs.appian.com/api' }), fixture.configModule);
    const fallback = attachUrlExtraction(base, { ok: false, blocked: false, reason: 'http_403' });
    assert.equal(fallback.urlExtractionStatus, URL_EXTRACTION_STATUS.FALLBACK_SEARCH);
    assert.equal(fallback.urlFallbackRequired, true);
    const blocked = attachUrlExtraction(base, { ok: false, blocked: true, reason: 'blocked_host' });
    assert.equal(blocked.urlExtractionStatus, URL_EXTRACTION_STATUS.FAILED);
    assert.equal(blocked.urlFallbackRequired, false);
  } finally { fixture.cleanup(); }
});

test('debugDocReference se ignora en generate, excluye Auto-TXT y valida maxTextBytes combinado', () => {
  const fixture = createFixture();
  const maxBytes = fixture.configModule.getUploadsConfig().maxTextBytes;
  const longRef = Array.from({ length: 165 }, (_, i) => `param${i} (Text): desc`).join('\n');
  try {
    const genOversized = normalizePayload(makeRequest({ prompt: 'Hola', mode: 'generate', debugDocReference: 'x'.repeat(maxBytes + 5) }), fixture.configModule);
    assert.equal(genOversized.debugDocReference, null);
    const genBadType = normalizePayload(makeRequest({ prompt: 'Hola', mode: 'generate', debugDocReference: 123 }), fixture.configModule);
    assert.equal(genBadType.debugDocReference, null);
    const dbg = normalizePayload(makeRequest({ prompt: 'Corrige', mode: 'debug', previousCode: 'a!cardLayout()', debugDocReference: `  ${longRef}  ` }), fixture.configModule);
    assert.equal(dbg.debugDocReference, longRef);
    assert.equal(dbg.usedAutoTxt, false);
    const half = Math.floor(maxBytes / 2) + 1;
    assert.throws(() => normalizePayload(makeRequest({ prompt: 'p'.repeat(half), mode: 'debug', previousCode: 'c', debugDocReference: 'd'.repeat(half) }), fixture.configModule), PayloadError);
    assert.throws(() => normalizePayload(makeRequest({ prompt: 'p', mode: 'debug', previousCode: 'c', debugDocReference: 42 }), fixture.configModule), PayloadError);
  } finally { fixture.cleanup(); }
});

test('attachDebugReference refleja urlExtractionStatus solo cuando prompt no trae URL', () => {
  const fixture = createFixture();
  try {
    const noUrl = normalizePayload(makeRequest({ prompt: 'Error label', mode: 'debug', previousCode: 'a!cardLayout()', debugDocReference: 'https://docs.appian.com/suite/help/26.9/Card.html' }), fixture.configModule);
    const enriched = attachDebugReference(noUrl, { summary: 'sig', urlExtractionStatus: 'extracted', urlFallbackRequired: false, extractedUrls: ['https://docs.appian.com/suite/help/26.9/Card.html'], trace: { provided: true, hasUrls: true, hasDesignerText: false, extractedChars: 3 } });
    assert.equal(enriched.urlExtractionStatus, 'extracted');
    assert.equal(enriched.extractedUrl, 'https://docs.appian.com/suite/help/26.9/Card.html');
    const withUrl = attachUrlExtraction(normalizePayload(makeRequest({ prompt: 'Ver https://docs.appian.com/suite/help/26.9/A.html', mode: 'debug', previousCode: 'a!cardLayout()', debugDocReference: 'ref' }), fixture.configModule), { ok: true, url: 'https://docs.appian.com/suite/help/26.9/A.html', content: 'contenido' });
    const merged = attachDebugReference(withUrl, { summary: 'sig', urlExtractionStatus: 'failed', urlFallbackRequired: true, extractedUrls: [], trace: { provided: true, hasUrls: true, hasDesignerText: false, extractedChars: 3 } });
    assert.equal(merged.urlExtractionStatus, 'extracted');
    assert.equal(merged.urlFallbackRequired, true);
  } finally { fixture.cleanup(); }
});
