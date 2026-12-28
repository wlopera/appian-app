import { useCallback, useEffect, useRef, useState } from 'react';
import { useMediaIO } from './useMediaIO';
import { useRateCountdown } from './useRateCountdown';
import { useStoryHistory } from './useStoryHistory';
import { useSystemLogs } from './useSystemLogs';
import { getConfig, processRequest } from '../services/apiService';
import { compressImageFile } from '../utils/imageCompressor';
import { formatImageSize } from '../utils/imagePreview';
import { buildSubmissionPayload, createDebugContext, formatSuccessLogDetail, updateDebugDocReference } from '../utils/debugSession';
import { buildTurnErrorFromResponse, createTurnInput } from '../utils/storyHistory';
import { PROCESS_MODES, STATUS } from '../config/uiConfig';

const INITIAL_INPUT = { prompt: '', autoTxtFile: null, imageFile: null };
const INITIAL_UI = { config: null, result: null, meta: null, loading: false, message: '', modalOpen: false, historyOpen: false };

function syncRateLimitFromResponse(response, applyRateLimit) {
  if (!response.rateLimit) return;
  const isBlocked = response.status === 'rate_limited' || response.rateLimit.remaining === 0;
  const waitSeconds = isBlocked ? (response.retryAfterSeconds || response.rateLimit.resetInSeconds) : 0;
  applyRateLimit({ ...response.rateLimit, resetInSeconds: waitSeconds }, waitSeconds);
}

async function prepareSubmissionInput(input, addLocalLog, setInput) {
  if (!input.imageFile) return input;
  const outcome = await compressImageFile(input.imageFile);
  if (!outcome.compressed) return input;
  const detail = `${formatImageSize(outcome.originalBytes)} → ${formatImageSize(outcome.finalBytes)} (${outcome.file.type})`;
  addLocalLog('INFO', 'FRONTEND', 'Imagen comprimida antes de enviar', detail);
  setInput((prev) => (prev.imageFile === input.imageFile ? { ...prev, imageFile: outcome.file } : prev));
  return { ...input, imageFile: outcome.file };
}

function buildSubmitLogDetail(input, activeDebug) {
  const parts = [];
  if (activeDebug) parts.push(`Modo depuración #${activeDebug.iteration}`);
  if (input.imageFile) parts.push(`Con imagen: ${input.imageFile.name}`);
  return parts.length ? parts.join(' · ') : null;
}

function applyProcessOutcome({ response, activeDebug, applyRateLimit, addLocalLog, setUi, setDebugContext, storyHistory, turnId }) {
  syncRateLimitFromResponse(response, applyRateLimit);
  if (response.status === 'rate_limited') {
    const message = `${response.message} (${response.retryAfterSeconds}s)`;
    storyHistory.failTurn(turnId, buildTurnErrorFromResponse(response, message));
    addLocalLog('WARN', 'FRONTEND', `Límite alcanzado (${response.retryAfterSeconds}s)`);
    setUi((prev) => ({ ...prev, message }));
    return;
  }
  if (!response.ok) {
    storyHistory.failTurn(turnId, buildTurnErrorFromResponse(response));
    addLocalLog('ERROR', 'FRONTEND', response.message);
    setUi((prev) => ({ ...prev, message: response.message }));
    return;
  }
  storyHistory.completeTurn(turnId, response);
  const mode = activeDebug ? PROCESS_MODES.debug : PROCESS_MODES.generate;
  const detail = formatSuccessLogDetail(response.data, response.meta, mode);
  addLocalLog('INFO', 'FRONTEND', 'Respuesta SAIL recibida correctamente', detail);
  const nextResult = { ...response.data, debugIteration: activeDebug ? activeDebug.iteration : 0 };
  setUi((prev) => ({ ...prev, result: nextResult, meta: response.meta || null }));
  if (activeDebug) setDebugContext(null);
}

export function useAppState() {
  const [input, setInput] = useState(INITIAL_INPUT);
  const [ui, setUi] = useState(INITIAL_UI);
  const [debugContext, setDebugContext] = useState(null);
  const abortRef = useRef(null);
  const { rateLimit, countdown, applyRateLimit } = useRateCountdown();
  const storyHistory = useStoryHistory();
  const { logs, addLocalLog, syncLogs, clearAllLogs } = useSystemLogs();
  const onTranscript = useCallback((text) => {
    setInput((prev) => ({ ...prev, prompt: prev.prompt ? `${prev.prompt} ${text}` : text }));
  }, []);
  const media = useMediaIO({ onTranscript, ttsRate: ui.config?.ttsRate });

  useEffect(() => {
    let active = true;
    getConfig().then((response) => {
      if (!active) return;
      setUi((prev) => ({ ...prev, config: response.ok && response.body ? response.body : prev.config, message: response.ok ? prev.message : response.message }));
    });
    return () => { active = false; };
  }, []);

  const handleSubmit = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const activeDebug = debugContext;
    let turnId = null;
    media.stopSpeaking?.();
    setUi((prev) => ({ ...prev, loading: true, message: '', result: null, meta: null }));
    try {
      const prepared = await prepareSubmissionInput(input, addLocalLog, setInput);
      const payload = buildSubmissionPayload(prepared, activeDebug);
      turnId = storyHistory.beginTurn(createTurnInput(prepared, payload, activeDebug));
      addLocalLog('INFO', 'FRONTEND', 'Enviando consulta a /api/process...', buildSubmitLogDetail(prepared, activeDebug));
      const response = await processRequest(payload, { signal: controller.signal });
      applyProcessOutcome({ response, activeDebug, applyRateLimit, addLocalLog, setUi, setDebugContext, storyHistory, turnId });
    } catch (caught) {
      if (turnId) storyHistory.failTurn(turnId, { httpStatus: null, statusCode: 'network_error', message: `Error inesperado: ${caught.message}`, meta: null });
      addLocalLog('ERROR', 'FRONTEND', `Error de red: ${caught.message}`);
      setUi((prev) => ({ ...prev, message: `Error inesperado: ${caught.message}` }));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setUi((prev) => ({ ...prev, loading: false }));
      syncLogs();
    }
  };

  const startDebugMode = () => {
    const next = createDebugContext(ui.result, debugContext);
    if (!next) return;
    setDebugContext(next);
    if (!debugContext || debugContext.previousCode !== next.previousCode) {
      setInput(INITIAL_INPUT);
      addLocalLog('INFO', 'FRONTEND', `Modo depuración activado (Iteración #${next.iteration})`);
    }
  };

  const cancelDebugMode = () => {
    if (debugContext) { setDebugContext(null); addLocalLog('INFO', 'FRONTEND', 'Modo depuración cancelado'); }
  };

  const handleClearAll = () => {
    abortRef.current?.abort();
    media.stopSpeaking?.();
    if (media.isListening) media.stopDictation?.();
    setInput(INITIAL_INPUT);
    setDebugContext(null);
    storyHistory.clearHistory();
    setUi((prev) => ({ ...prev, result: null, meta: null, message: '' }));
    addLocalLog('INFO', 'FRONTEND', 'Espacio de trabajo limpiado');
  };

  const cancelRequest = () => abortRef.current?.abort();
  const setDebugDocReference = (v) => setDebugContext((p) => updateDebugDocReference(p, v));
  const setInputField = (k, v) => setInput((p) => ({ ...p, [k]: v }));
  const setUiField = (k, v) => setUi((p) => ({ ...p, [k]: v }));
  const status = ui.loading ? STATUS.loading : countdown > 0 ? STATUS.rateLimited : STATUS.idle;

  return {
    input, ui, debugContext, media, rateLimit, countdown, status, logs, storyTurns: storyHistory.turns,
    clearStoryHistory: storyHistory.clearHistory, syncLogs, clearAllLogs, setInputField, setUiField,
    setDebugDocReference, handleSubmit, handleClearAll, startDebugMode, cancelDebugMode, cancelRequest,
  };
}
