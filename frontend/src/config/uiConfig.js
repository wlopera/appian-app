export const API_ROUTES = Object.freeze({
  config: '/api/config',
  rateStatus: '/api/rate-status',
  process: '/api/process',
});

export const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || '';

export const TIMING = Object.freeze({
  countdownTickMs: 1000,
  rateStatusRefreshMs: 3000,
  messageAutoHideMs: 6000,
  copyFeedbackMs: 2000,
});

export const MEDIA = Object.freeze({
  speechLang: 'es-ES',
  speechContinuous: false,
  speechInterimResults: false,
  ttsDefaultRate: 1,
  imageMimePrefix: 'image/',
  ttsSanitizePatterns: [
    /\b(a!|local!|ri!|fp!|rv!)\w*/gi,
    /```[\s\S]*?```/g,
    /"[^"]*"|'[^']*'/g,
    /[{}[\]()<>;=~`|^\\]/g,
    /\s+/g,
  ],
});

export const FORM = Object.freeze({
  acceptedTextAttachments: '.txt,text/plain',
  acceptedImageAttachments: 'image/png,image/jpeg,image/webp,image/gif',
  autoTxtPreviewLines: 8,
  minAutoTxtLines: 1,
  maxAutoTxtLines: 10000,
  minRpm: 1,
  maxRpm: 120,
  minTtsRate: 0.5,
  maxTtsRate: 2,
  ttsRateStep: 0.1,
  aiModelMaxLength: 120,
});

export const STATUS = Object.freeze({
  loading: 'LOADING',
  rateLimited: 'RATE_LIMITED',
  idle: 'IDLE',
});

export const THEME = Object.freeze({
  storageKey: 'appian-sail-theme',
  dark: 'dark',
  light: 'light',
  defaultTheme: 'dark',
});

export const QUICK_PROMPTS = Object.freeze([
  Object.freeze({
    id: 'paginated-grid',
    label: 'Crear grid paginado',
    prompt: 'Crea un a!gridField paginado en Appian SAIL usando a!localVariables(), a!pagingInfo() y property() para acceso seguro.',
  }),
  Object.freeze({
    id: 'diagnose-error',
    label: 'Diagnosticar error',
    prompt: 'Diagnostica el siguiente error de Appian SAIL, explica la causa raíz y entrega el código corregido:\n\n',
  }),
]);
