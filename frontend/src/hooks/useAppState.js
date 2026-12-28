import { useCallback, useEffect, useState } from 'react';
import { useMediaIO } from './useMediaIO';
import { useRateCountdown } from './useRateCountdown';
import { useSystemLogs } from './useSystemLogs';
import { getConfig, processRequest } from '../services/apiService';
import { compressImageFile } from '../utils/imageCompressor';
import { STATUS } from '../config/uiConfig';

const INITIAL_INPUT = { prompt: '', autoTxtManual: false, autoTxtFile: null, imageFile: null };
const INITIAL_UI = { config: null, result: null, loading: false, message: '', modalOpen: false };

function syncRateLimitFromResponse(response, applyRateLimit) {
  if (!response.rateLimit) return;
  const isBlocked = response.status === 'rate_limited' || response.rateLimit.remaining === 0;
  const waitSeconds = isBlocked ? (response.retryAfterSeconds || response.rateLimit.resetInSeconds) : 0;
  applyRateLimit({ ...response.rateLimit, resetInSeconds: waitSeconds }, waitSeconds);
}

function formatKb(bytes) {
  return Math.max(1, Math.round(bytes / 1024));
}

async function prepareSubmissionInput(input, addLocalLog, setInput) {
  if (!input.imageFile) return input;
  const outcome = await compressImageFile(input.imageFile);
  if (!outcome.compressed) return input;
  const detail = `${formatKb(outcome.originalBytes)} KB → ${formatKb(outcome.finalBytes)} KB (${outcome.file.type})`;
  addLocalLog('INFO', 'FRONTEND', 'Imagen comprimida antes de enviar', detail);
  setInput((prev) => (prev.imageFile === input.imageFile ? { ...prev, imageFile: outcome.file } : prev));
  return { ...input, imageFile: outcome.file };
}

export function useAppState() {
  const [input, setInput] = useState(INITIAL_INPUT);
  const [ui, setUi] = useState(INITIAL_UI);
  const { rateLimit, countdown, applyRateLimit } = useRateCountdown();
  const { logs, addLocalLog, syncLogs, clearAllLogs } = useSystemLogs();
  const onTranscript = useCallback((text) => {
    setInput((prev) => ({ ...prev, prompt: prev.prompt ? `${prev.prompt} ${text}` : text }));
  }, []);
  const media = useMediaIO({ onTranscript, ttsRate: ui.config?.ttsRate });

  useEffect(() => {
    let active = true;
    getConfig().then((response) => {
      if (!active) return;
      setUi((prev) => ({
        ...prev,
        config: response.ok && response.body ? response.body : prev.config,
        message: response.ok ? prev.message : response.message,
      }));
    });
    return () => { active = false; };
  }, []);

  const handleSubmit = async () => {
    media.stopSpeaking?.();
    setUi((prev) => ({ ...prev, loading: true, message: '', result: null }));
    try {
      const payloadInput = await prepareSubmissionInput(input, addLocalLog, setInput);
      addLocalLog('INFO', 'FRONTEND', 'Enviando consulta a /api/process...', payloadInput.imageFile ? `Con imagen: ${payloadInput.imageFile.name}` : null);
      const response = await processRequest({ ...payloadInput });
      syncRateLimitFromResponse(response, applyRateLimit);
      if (response.status === 'rate_limited') {
        addLocalLog('WARN', 'FRONTEND', `Límite alcanzado (${response.retryAfterSeconds}s)`);
        setUi((prev) => ({ ...prev, message: `${response.message} (${response.retryAfterSeconds}s)` }));
        return;
      }
      if (!response.ok) {
        addLocalLog('ERROR', 'FRONTEND', response.message);
        setUi((prev) => ({ ...prev, message: response.message }));
        return;
      }
      addLocalLog('INFO', 'FRONTEND', 'Respuesta SAIL recibida correctamente', response.data?.usedAutoTxt ? 'Auto-TXT activo' : null);
      setUi((prev) => ({ ...prev, result: response.data }));
    } catch (caught) {
      addLocalLog('ERROR', 'FRONTEND', `Error de red: ${caught.message}`);
      setUi((prev) => ({ ...prev, message: `Error inesperado: ${caught.message}` }));
    } finally {
      setUi((prev) => ({ ...prev, loading: false }));
      syncLogs();
    }
  };

  const handleClearAll = () => {
    media.stopSpeaking?.();
    if (media.isListening) media.stopDictation?.();
    setInput(INITIAL_INPUT);
    setUi((prev) => ({ ...prev, result: null, message: '' }));
    addLocalLog('INFO', 'FRONTEND', 'Espacio de trabajo limpiado');
  };

  const setInputField = (key, value) => setInput((prev) => ({ ...prev, [key]: value }));
  const setUiField = (key, value) => setUi((prev) => ({ ...prev, [key]: value }));
  const status = ui.loading ? STATUS.loading : countdown > 0 ? STATUS.rateLimited : STATUS.idle;

  return { input, ui, media, rateLimit, countdown, status, logs, syncLogs, clearAllLogs, setInputField, setUiField, handleSubmit, handleClearAll };

}
