import { PROCESS_MODES, URL_STATUS_BADGES } from '../config/uiConfig.js';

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
  };
}

export function buildSubmissionPayload(input, debugContext) {
  if (debugContext?.previousCode) {
    return {
      ...input,
      mode: PROCESS_MODES.debug,
      previousCode: debugContext.previousCode,
    };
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
