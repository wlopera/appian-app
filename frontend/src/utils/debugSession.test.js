import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSubmissionPayload,
  createDebugContext,
  detectDebugReferenceSignals,
  formatSuccessLogDetail,
  getUrlExtractionBadge,
  updateDebugDocReference,
} from './debugSession.js';
import { buildProcessForm, processRequest } from '../services/apiService.js';

const UTILS_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_SRC = path.resolve(UTILS_DIR, '..');

test('createDebugContext inicia, incrementa y es idempotente', () => {
  assert.equal(createDebugContext(null), null);
  assert.equal(createDebugContext({ spokenSummary: 'Sin código', codeOutput: '' }), null);

  const first = createDebugContext({ spokenSummary: 'Explicación 1', codeOutput: 'a!localVariables(1)' });
  assert.deepEqual(first, {
    previousCode: 'a!localVariables(1)',
    previousExplanation: 'Explicación 1',
    iteration: 1,
    docReference: '',
  });
  const same = createDebugContext({ spokenSummary: 'Otra', codeOutput: 'a!localVariables(1)' }, first);
  assert.equal(same, first);
  const second = createDebugContext({ spokenSummary: 'Explicación 2', codeOutput: 'a!localVariables(2)', debugIteration: 1 }, first);
  assert.deepEqual([second.iteration, second.previousCode, second.docReference], [2, 'a!localVariables(2)', '']);
});

test('updateDebugDocReference y detectDebugReferenceSignals operan de forma pura', () => {
  assert.equal(updateDebugDocReference(null, 'texto'), null);
  const ctx = { previousCode: 'a!cardLayout()', previousExplanation: '', iteration: 1, docReference: '' };
  const updated = updateDebugDocReference(ctx, 'https://docs.appian.com/suite/help/26.9/ a!cardLayout');
  assert.equal(ctx.docReference, '');
  assert.deepEqual(detectDebugReferenceSignals(updated.docReference), { hasUrl: true, hasSignature: true });
  assert.deepEqual(detectDebugReferenceSignals(updateDebugDocReference(updated, '').docReference), { hasUrl: false, hasSignature: false });
  assert.deepEqual(detectDebugReferenceSignals('a!boxLayout contents'), { hasUrl: false, hasSignature: true });
  assert.deepEqual(detectDebugReferenceSignals('https://docs.appian.com/'), { hasUrl: true, hasSignature: false });
});

test('buildSubmissionPayload envía previousCode solo en modo debug y omite previousExplanation', () => {
  const input = { prompt: 'Crear grid', autoTxtManual: false, autoTxtFile: null, imageFile: null };
  const generatePayload = buildSubmissionPayload(input, null);
  assert.equal(generatePayload.mode, 'generate');
  assert.equal('previousCode' in generatePayload, false);
  assert.equal('previousExplanation' in generatePayload, false);

  const debugContext = { previousCode: 'a!textField()', previousExplanation: 'Solo UI', iteration: 2, docReference: '   ' };
  const blankRefPayload = buildSubmissionPayload(input, debugContext);
  assert.equal(blankRefPayload.mode, 'debug');
  assert.equal(blankRefPayload.previousCode, 'a!textField()');
  assert.equal('debugDocReference' in blankRefPayload, false);
  assert.equal('previousExplanation' in blankRefPayload, false);

  const withRef = buildSubmissionPayload(input, updateDebugDocReference(debugContext, 'a!textField label, value'));
  assert.equal(withRef.debugDocReference, 'a!textField label, value');
});

test('buildProcessForm serializa FormData según modo generate o debug', () => {
  const generateForm = buildProcessForm({ prompt: 'Hola', mode: 'generate', previousCode: 'no-debe-ir', debugDocReference: 'no-debe-ir' });
  assert.equal(generateForm.get('mode'), 'generate');
  assert.equal(generateForm.has('previousCode'), false);
  assert.equal(generateForm.has('debugDocReference'), false);

  const image = new File([new Uint8Array(4)], 'error.png', { type: 'image/png' });
  const debugForm = buildProcessForm({
    prompt: 'Error line 2', mode: 'debug', previousCode: 'a!localVariables(1)',
    previousExplanation: 'No debe viajar', debugDocReference: 'a!localVariables()', autoTxtManual: true, imageFile: image,
  });
  assert.equal(debugForm.get('mode'), 'debug');
  assert.equal(debugForm.get('previousCode'), 'a!localVariables(1)');
  assert.equal(debugForm.get('debugDocReference'), 'a!localVariables()');
  assert.equal(debugForm.get('autoTxtManual'), 'true');
  assert.equal(debugForm.get('imageFile')?.name, 'error.png');
  assert.equal(debugForm.has('previousExplanation'), false);
});

test('processRequest expone meta.urlExtractionStatus junto con data y rateLimit', async () => {
  const originalFetch = globalThis.fetch;
  const statuses = ['extracted', 'fallback_search', 'failed', 'none'];
  try {
    for (const urlExtractionStatus of statuses) {
      globalThis.fetch = async () => new Response(JSON.stringify({
        status: 'success',
        data: { spokenSummary: 'Listo', codeOutput: 'a!localVariables(1)', usedAutoTxt: false },
        meta: { urlExtractionStatus },
        rateLimit: { remaining: 7, limit: 8, resetInSeconds: 50 },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });

      const result = await processRequest({ prompt: 'Consulta', mode: 'generate' });
      assert.equal(result.ok, true);
      assert.deepEqual(result.meta, { urlExtractionStatus });
      assert.equal(result.rateLimit.remaining, 7);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('getUrlExtractionBadge y formatSuccessLogDetail mapean estados discretos', () => {
  assert.equal(getUrlExtractionBadge(null), null);
  assert.equal(getUrlExtractionBadge({ urlExtractionStatus: 'none' }), null);
  assert.equal(getUrlExtractionBadge({ urlExtractionStatus: 'extracted' }).tone, 'info');
  assert.equal(getUrlExtractionBadge({ urlExtractionStatus: 'fallback_search' }).tone, 'warning');
  assert.equal(getUrlExtractionBadge({ urlExtractionStatus: 'failed' }).tone, 'error');

  assert.equal(formatSuccessLogDetail({ usedAutoTxt: false }, { urlExtractionStatus: 'none' }, 'generate'), null);
  assert.equal(
    formatSuccessLogDetail({ usedAutoTxt: true }, { urlExtractionStatus: 'fallback_search' }, 'debug'),
    'Depuración · Auto-TXT activo · URL vía búsqueda web',
  );
});

test('invariantes estáticos: RAM volátil sin Web Storage y Dual Theme sin hexadecimales', () => {
  const appStateSrc = fs.readFileSync(path.join(FRONTEND_SRC, 'hooks', 'useAppState.js'), 'utf8');
  const debugUtilSrc = fs.readFileSync(path.join(FRONTEND_SRC, 'utils', 'debugSession.js'), 'utf8');
  const bannerSrc = fs.readFileSync(path.join(FRONTEND_SRC, 'components', 'DebugModeBanner.jsx'), 'utf8');
  const refInputSrc = fs.readFileSync(path.join(FRONTEND_SRC, 'components', 'DebugReferenceInput.jsx'), 'utf8');
  const groundingSrc = fs.readFileSync(path.join(FRONTEND_SRC, 'components', 'GroundingTraceSection.jsx'), 'utf8');

  assert.equal(/localStorage|sessionStorage/.test(appStateSrc), false);
  assert.equal(/localStorage|sessionStorage/.test(debugUtilSrc), false);
  assert.equal(/localStorage|sessionStorage/.test(refInputSrc), false);
  assert.equal(/#[0-9a-fA-F]{3,6}\b/.test(bannerSrc), false);
  assert.equal(/#[0-9a-fA-F]{3,6}\b/.test(refInputSrc), false);
  assert.equal(/#[0-9a-fA-F]{3,6}\b/.test(groundingSrc), false);
});
