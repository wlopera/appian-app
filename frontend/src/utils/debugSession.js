import { PROCESS_MODES, URL_STATUS_BADGES } from '../config/uiConfig.js';

const DEBUG_REF_URL_PATTERN = /\bhttps?:\/\/[^\s"'<>)\]]+/i;
const DEBUG_REF_SIGNATURE_PATTERN = /\ba![a-z][a-z0-9_]*/i;

export function createDebugContext(result, currentDebugContext = null) {
  if (!result?.codeOutput) return null;
  if (currentDebugContext && currentDebugContext.previousCode === result.codeOutput) {
    return currentDebugContext;
  }
  const iteration = (Number(result.debugIteration) || 0) + 1;
  return {
    previousCode: result.codeOutput,
    previousExplanation: result.spokenSummary || '',
    iteration,
    docReference: '',
  };
}

export function updateDebugDocReference(debugContext, value) {
  if (!debugContext) return null;
  return {
    ...debugContext,
    docReference: typeof value === 'string' ? value : '',
  };
}

export function detectDebugReferenceSignals(docReference) {
  const text = typeof docReference === 'string' ? docReference : '';
  return {
    hasUrl: DEBUG_REF_URL_PATTERN.test(text),
    hasSignature: DEBUG_REF_SIGNATURE_PATTERN.test(text),
  };
}

export function buildSubmissionPayload(input, debugContext) {
  if (debugContext?.previousCode) {
    const payload = {
      ...input,
      mode: PROCESS_MODES.debug,
      previousCode: debugContext.previousCode,
    };
    if (typeof debugContext.docReference === 'string' && debugContext.docReference.trim()) {
      payload.debugDocReference = debugContext.docReference;
    }
    return payload;
  }
  return {
    ...input,
    mode: PROCESS_MODES.generate,
  };
}

export function getUrlExtractionBadge(meta) {
  return URL_STATUS_BADGES[meta?.urlExtractionStatus] || null;
}

export function formatSuccessLogDetail(data, meta, mode) {
  const parts = [];
  if (mode === PROCESS_MODES.debug) parts.push('Depuración');
  if (data?.usedAutoTxt) parts.push('Auto-TXT activo');
  const urlBadge = getUrlExtractionBadge(meta);
  if (urlBadge) parts.push(urlBadge.label);
  return parts.length ? parts.join(' · ') : null;
}
