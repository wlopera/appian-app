import { PROCESS_MODES } from '../config/uiConfig.js';

const URL_MATCH_PATTERN = /https?:\/\/[^\s"'<>)\]]+/i;
const DEFAULT_ERROR_MESSAGE = 'Error inesperado.';

export const STORY_TURN_STATUS = Object.freeze({ pending: 'pending', success: 'success', error: 'error' });

export function shouldResetStory(mode) {
  return mode !== PROCESS_MODES.debug;
}

export function extractSafeDetectedUrl(prompt) {
  const match = String(prompt || '').match(URL_MATCH_PATTERN);
  if (!match) return null;
  try {
    const parsed = new URL(match[0]);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return match[0].split(/[?#]/)[0] || null;
  }
}

export function createStoryImage(imageFile, createObjectUrl = (file) => URL.createObjectURL(file)) {
  if (!imageFile) return null;
  return {
    url: createObjectUrl(imageFile),
    name: imageFile.name || 'imagen',
    mimeType: imageFile.type || 'image/*',
    sizeBytes: Number(imageFile.size) || 0,
  };
}

export function collectImageUrls(turns) {
  if (!Array.isArray(turns)) return [];
  const urls = new Set();
  for (const turn of turns) {
    if (typeof turn?.image?.url === 'string' && turn.image.url) urls.add(turn.image.url);
  }
  return Array.from(urls);
}

export function createTurnInput(prepared, payload, activeDebug) {
  return {
    prompt: prepared?.prompt || '',
    mode: payload?.mode === PROCESS_MODES.debug ? PROCESS_MODES.debug : PROCESS_MODES.generate,
    debugIteration: activeDebug ? activeDebug.iteration : 0,
    usedAutoTxt: Boolean(prepared?.autoTxtFile),
    imageFile: prepared?.imageFile || null,
  };
}

export function appendPendingTurn(previousTurns = [], params = {}) {
  const list = Array.isArray(previousTurns) ? previousTurns : [];
  const mode = params.mode === PROCESS_MODES.debug ? PROCESS_MODES.debug : PROCESS_MODES.generate;
  const reset = shouldResetStory(mode);
  const baseTurns = reset ? [] : list;
  const turnNumber = baseTurns.length + 1;
  const turn = {
    id: params.id || `turn-${turnNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    turnNumber,
    createdAt: params.createdAt || new Date().toISOString(),
    mode,
    debugIteration: mode === PROCESS_MODES.debug ? Number(params.debugIteration) || 1 : 0,
    prompt: String(params.prompt || ''),
    usedAutoTxt: Boolean(params.usedAutoTxt),
    detectedUrl: params.detectedUrl !== undefined ? params.detectedUrl : extractSafeDetectedUrl(params.prompt),
    image: params.image || null,
    status: STORY_TURN_STATUS.pending,
    response: null,
    error: null,
    geminiTrace: null,
  };
  return { turns: [...baseTurns, turn], turn, revokedUrls: reset ? collectImageUrls(list) : [] };
}

export function resolveTurnSuccess(turns, turnId, { data = null, meta = null } = {}) {
  return (Array.isArray(turns) ? turns : []).map((turn) => (turn.id !== turnId ? turn : {
    ...turn,
    usedAutoTxt: Boolean(data?.usedAutoTxt ?? turn.usedAutoTxt),
    status: STORY_TURN_STATUS.success,
    response: { spokenSummary: data?.spokenSummary || '', codeOutput: data?.codeOutput || '', urlExtractionStatus: meta?.urlExtractionStatus || 'none' },
    error: null,
    geminiTrace: meta?.geminiTrace || null,
  }));
}

export function buildTurnErrorFromResponse(response, messageOverride) {
  return {
    httpStatus: typeof response?.httpStatus === 'number' ? response.httpStatus : null,
    statusCode: response?.status || null,
    message: messageOverride || response?.message || DEFAULT_ERROR_MESSAGE,
    meta: response?.meta || null,
  };
}

export function resolveTurnError(turns, turnId, { httpStatus = null, statusCode = null, message = '', meta = null } = {}) {
  return (Array.isArray(turns) ? turns : []).map((turn) => (turn.id !== turnId ? turn : {
    ...turn,
    usedAutoTxt: Boolean(meta?.geminiTrace?.usedAutoTxt ?? turn.usedAutoTxt),
    status: STORY_TURN_STATUS.error,
    response: null,
    error: { httpStatus, statusCode, message },
    geminiTrace: meta?.geminiTrace || null,
  }));
}

function formatTraceParts(parts) {
  if (!Array.isArray(parts) || parts.length === 0) return ['(sin parts)'];
  return parts.map((part, index) => {
    if (part?.kind === 'image') {
      return `[${index + 1}] image | mimeType=${part.mimeType} | bytes=${part.bytes} | base64Length=${part.base64Length}`;
    }
    const truncated = part?.truncated ? ' (truncado)' : '';
    return `[${index + 1}] text | chars=${part?.charCount ?? String(part?.text || '').length}${truncated}\n${part?.text || ''}`;
  });
}

export function formatTechnicalTraceForCopy(turn) {
  const trace = turn?.geminiTrace;
  if (!trace) {
    const err = turn?.error ? `${turn.error.httpStatus ?? 'red'} ${turn.error.statusCode || ''}: ${turn.error.message}`.trim() : 'sin error';
    return [`Turno #${turn?.turnNumber ?? '?'} (${turn?.status || 'unknown'})`, 'Traza backend: no disponible', `Error: ${err}`, `Prompt:\n${turn?.prompt || ''}`].join('\n');
  }
  const metaLines = [
    `timestamp: ${trace.timestamp}`, `model: ${trace.model}`, `appianVersion: ${trace.appianVersion}`,
    `temperature: ${trace.temperature}`, `mode: ${trace.mode}`, `usedAutoTxt: ${trace.usedAutoTxt}`,
    `urlExtractionStatus: ${trace.urlExtractionStatus}`, `usedGoogleSearchFallback: ${trace.usedGoogleSearchFallback}`,
    `fromCache: ${trace.fromCache}`, `attempts: ${trace.attempts}`, `durationMs: ${trace.durationMs}`,
  ];
  return [
    '=== METADATOS ===', ...metaLines,
    '\n=== SYSTEM INSTRUCTION ===', trace.systemInstruction || '(vacío)',
    '\n=== PARTS ===', ...formatTraceParts(trace.parts),
  ].join('\n');
}
