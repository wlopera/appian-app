import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORY_TURN_STATUS,
  appendPendingTurn,
  buildTurnErrorFromResponse,
  collectImageUrls,
  createStoryImage,
  createTurnInput,
  extractSafeDetectedUrl,
  formatTechnicalTraceForCopy,
  resolveTurnError,
  resolveTurnSuccess,
  shouldResetStory,
} from './storyHistory.js';
import { processRequest } from '../services/apiService.js';

const FRONTEND_SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SAMPLE_TRACE = {
  timestamp: '2026-12-28T18:39:00.000Z',
  model: 'gemini-3.5-flash-lite',
  appianVersion: '26.9',
  temperature: 0.1,
  mode: 'generate',
  usedAutoTxt: false,
  urlExtractionStatus: 'none',
  usedGoogleSearchFallback: false,
  fromCache: false,
  attempts: 1,
  durationMs: 420,
  systemInstruction: 'Reglas SAIL',
  parts: [
    { kind: 'text', text: 'Crear grid', charCount: 10, truncated: false },
    { kind: 'image', mimeType: 'image/webp', bytes: 1200, base64Length: 1600 },
  ],
};

test('generate reinicia historia y revoca URLs previas; debug acumula turnos', () => {
  assert.equal(shouldResetStory('generate'), true);
  assert.equal(shouldResetStory('debug'), false);

  const img1 = createStoryImage({ name: 'a.webp', type: 'image/webp', size: 100 }, () => 'blob:one');
  const first = appendPendingTurn([], { prompt: 'Hola', mode: 'generate', image: img1 });
  assert.equal(first.turns.length, 1);
  assert.equal(first.turn.turnNumber, 1);
  assert.equal(first.turn.status, STORY_TURN_STATUS.pending);
  assert.deepEqual(first.revokedUrls, []);

  const dbg = appendPendingTurn(first.turns, createTurnInput({ prompt: 'Corregir' }, { mode: 'debug' }, { iteration: 1 }));
  assert.equal(dbg.turns.length, 2);
  assert.equal(dbg.turn.turnNumber, 2);
  assert.equal(dbg.turn.debugIteration, 1);
  assert.deepEqual(dbg.revokedUrls, []);

  const reset = appendPendingTurn(dbg.turns, { prompt: 'Nueva', mode: 'generate' });
  assert.equal(reset.turns.length, 1);
  assert.equal(reset.turn.turnNumber, 1);
  assert.deepEqual(reset.revokedUrls, ['blob:one']);
});

test('resolveTurnSuccess y resolveTurnError registran éxito y fallos con traza', () => {
  const { turns, turn } = appendPendingTurn([], { prompt: 'Grid', mode: 'generate' });
  const ok = resolveTurnSuccess(turns, turn.id, {
    data: { spokenSummary: 'Listo', codeOutput: 'a!localVariables(1)', usedAutoTxt: true },
    meta: { urlExtractionStatus: 'extracted', geminiTrace: SAMPLE_TRACE },
  });
  assert.equal(ok[0].status, STORY_TURN_STATUS.success);
  assert.equal(ok[0].usedAutoTxt, true);
  assert.equal(ok[0].response.urlExtractionStatus, 'extracted');
  assert.equal(ok[0].geminiTrace.model, 'gemini-3.5-flash-lite');

  const statuses = [[400, 'invalid_request'], [429, 'rate_limited'], [502, 'provider_error'], [503, 'provider_error'], [null, 'network_error']];
  for (const [httpStatus, status] of statuses) {
    const err = buildTurnErrorFromResponse({ httpStatus, status, message: `Fallo ${status}`, meta: httpStatus ? { geminiTrace: SAMPLE_TRACE } : null });
    const failed = resolveTurnError(turns, turn.id, err);
    assert.equal(failed[0].status, STORY_TURN_STATUS.error);
    assert.equal(failed[0].error.httpStatus, httpStatus);
    assert.equal(failed[0].error.statusCode, status);
    assert.equal(Boolean(failed[0].geminiTrace), Boolean(httpStatus));
  }
});

test('extractSafeDetectedUrl y collectImageUrls sanitizan y deduplican', () => {
  assert.equal(extractSafeDetectedUrl('Ver https://docs.appian.com/suite/help?token=abc#sec'), 'https://docs.appian.com/suite/help');
  assert.equal(extractSafeDetectedUrl('Sin URL'), null);
  assert.equal(createStoryImage(null), null);
  const urls = collectImageUrls([{ image: { url: 'blob:1' } }, { image: { url: 'blob:1' } }, { image: { url: 'blob:2' } }, { image: null }]);
  assert.deepEqual(urls, ['blob:1', 'blob:2']);
});

test('formatTechnicalTraceForCopy serializa metadatos, parts y fallback sin base64 crudo', () => {
  const { turns, turn } = appendPendingTurn([], { prompt: 'Grid', mode: 'generate' });
  const [withTrace] = resolveTurnSuccess(turns, turn.id, {
    data: { spokenSummary: 'Ok', codeOutput: 'a!textField()' },
    meta: { urlExtractionStatus: 'none', geminiTrace: SAMPLE_TRACE },
  });
  const formatted = formatTechnicalTraceForCopy(withTrace);
  assert.match(formatted, /model: gemini-3\.5-flash-lite/);
  assert.match(formatted, /SYSTEM INSTRUCTION/);
  assert.match(formatted, /Reglas SAIL/);
  assert.match(formatted, /mimeType=image\/webp \| bytes=1200 \| base64Length=1600/);

  const [withoutTrace] = resolveTurnError(turns, turn.id, { httpStatus: null, statusCode: 'network_error', message: 'Sin red' });
  const fallback = formatTechnicalTraceForCopy(withoutTrace);
  assert.match(fallback, /Traza backend: no disponible/);
  assert.match(fallback, /Sin red/);
});

test('processRequest propaga httpStatus y meta en errores HTTP y fallo de red', async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const [status, code] of [[429, 'rate_limited'], [502, 'provider_error']]) {
      globalThis.fetch = async () => new Response(JSON.stringify({
        status: code,
        message: `Err ${status}`,
        meta: { urlExtractionStatus: 'none', geminiTrace: SAMPLE_TRACE },
      }), { status, headers: { 'Content-Type': 'application/json' } });
      const res = await processRequest({ prompt: 'Test', mode: 'generate' });
      assert.equal(res.ok, false);
      assert.equal(res.httpStatus, status);
      assert.equal(res.meta.geminiTrace.model, 'gemini-3.5-flash-lite');
    }
    globalThis.fetch = async () => { throw new Error('offline'); };
    const netErr = await processRequest({ prompt: 'Test', mode: 'generate' });
    assert.equal(netErr.ok, false);
    assert.equal(netErr.httpStatus, null);
    assert.equal(netErr.status, 'network_error');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('invariante estático: historial 100% en RAM sin Web Storage', () => {
  for (const rel of ['utils/storyHistory.js', 'hooks/useStoryHistory.js', 'hooks/useAppState.js']) {
    const src = fs.readFileSync(path.join(FRONTEND_SRC, rel), 'utf8');
    assert.equal(/localStorage|sessionStorage/.test(src), false, rel);
  }
});
