import { useCallback, useEffect, useRef, useState } from 'react';
import { MEDIA } from '../config/uiConfig';
import { sanitizeForTts } from '../utils/ttsSanitizer';

function getSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function createRecognizer({ onTranscript, onError, onEnd }) {
  const Recognition = getSpeechRecognition();
  if (!Recognition) return null;
  const recognition = new Recognition();
  recognition.lang = MEDIA.speechLang;
  recognition.continuous = MEDIA.speechContinuous;
  recognition.interimResults = MEDIA.speechInterimResults;
  recognition.onresult = (event) => {
    const text = event.results[0]?.[0]?.transcript || '';
    if (text) onTranscript(text);
  };
  recognition.onerror = (event) => onError(event.error);
  recognition.onend = onEnd;
  return recognition;
}

export function useMediaIO({ onTranscript, ttsRate = MEDIA.ttsDefaultRate } = {}) {
  const recognizerRef = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    try {
      recognizerRef.current?.abort();
      window.speechSynthesis?.cancel();
    } catch {
      return undefined;
    }
    return undefined;
  }, []);

  const startDictation = useCallback(() => {
    setError('');
    try {
      const recognition = createRecognizer({
        onTranscript,
        onError: (code) => {
          setError(`Dictado no disponible: ${code}`);
          setIsListening(false);
        },
        onEnd: () => setIsListening(false),
      });
      if (!recognition) {
        setError('Dictado de voz no soportado en este navegador.');
        return;
      }
      recognizerRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch (caught) {
      setError(`No se pudo iniciar el dictado: ${caught.message}`);
      setIsListening(false);
    }
  }, [onTranscript]);

  const stopDictation = useCallback(() => {
    try {
      recognizerRef.current?.stop();
    } catch {
      setError('No se pudo detener el dictado.');
    }
    setIsListening(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      setError('No se pudo detener la lectura.');
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text) => {
    const clean = sanitizeForTts(text);
    if (!clean) return;
    try {
      if (!window.speechSynthesis) {
        setError('Síntesis de voz no soportada en este navegador.');
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = MEDIA.speechLang;
      utterance.rate = ttsRate;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch (caught) {
      setError(`No se pudo reproducir la voz: ${caught.message}`);
      setIsSpeaking(false);
    }
  }, [ttsRate]);

  const toggleSpeech = useCallback((text) => {
    if (isSpeaking) stopSpeaking();
    else speak(text);
  }, [isSpeaking, speak, stopSpeaking]);

  const readImageFromClipboard = useCallback(async () => {
    try {
      const items = await navigator.clipboard?.read();
      if (!items) return null;
      const image = items.find((item) => item.type.startsWith(MEDIA.imageMimePrefix));
      return image ? image.getAsFile() : null;
    } catch {
      setError('No se pudo leer la imagen del portapapeles.');
      return null;
    }
  }, []);

  return {
    isListening,
    isSpeaking,
    error,
    startDictation,
    stopDictation,
    toggleSpeech,
    stopSpeaking,
    readImageFromClipboard,
    supported: Boolean(getSpeechRecognition()),
  };
}
