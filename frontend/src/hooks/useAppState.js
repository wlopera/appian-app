import { useCallback, useEffect, useState } from 'react';
import { useMediaIO } from './useMediaIO';
import { useRateCountdown } from './useRateCountdown';
import { getConfig, processRequest } from '../services/apiService';
import { STATUS } from '../config/uiConfig';

const INITIAL_INPUT = { prompt: '', autoTxtManual: false, autoTxtFile: null, imageFile: null };
const INITIAL_UI = { config: null, result: null, loading: false, message: '', modalOpen: false };

export function useAppState() {
  const [input, setInput] = useState(INITIAL_INPUT);
  const [ui, setUi] = useState(INITIAL_UI);
  const { rateLimit, countdown, applyRateLimit } = useRateCountdown();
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
    setUi((prev) => ({ ...prev, loading: true, message: '' }));
    try {
      const response = await processRequest({ ...input });
      if (response.rateLimit) {
        const isBlocked = response.status === 'rate_limited' || response.rateLimit.remaining === 0;
        const waitSeconds = isBlocked ? (response.retryAfterSeconds || response.rateLimit.resetInSeconds) : 0;
        applyRateLimit({ ...response.rateLimit, resetInSeconds: waitSeconds }, waitSeconds);
      }
      if (response.status === 'rate_limited') {
        setUi((prev) => ({ ...prev, message: `${response.message} (${response.retryAfterSeconds}s)` }));
        return;
      }
      if (!response.ok) {
        setUi((prev) => ({ ...prev, message: response.message }));
        return;
      }
      setUi((prev) => ({ ...prev, result: response.data }));
    } catch (caught) {
      setUi((prev) => ({ ...prev, message: `Error inesperado: ${caught.message}` }));
    } finally {
      setUi((prev) => ({ ...prev, loading: false }));
    }
  };

  const setInputField = (key, value) => setInput((prev) => ({ ...prev, [key]: value }));
  const setUiField = (key, value) => setUi((prev) => ({ ...prev, [key]: value }));
  const status = ui.loading ? STATUS.loading : countdown > 0 ? STATUS.rateLimited : STATUS.idle;

  return { input, ui, media, rateLimit, countdown, status, setInputField, setUiField, handleSubmit };
}
