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
  requestTimeoutMs: 70000,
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
  Object.freeze({ id: 'paginated-grid', label: 'Crear grid paginado', prompt: 'Crea un a!gridField paginado en Appian SAIL usando a!localVariables(), a!pagingInfo() y property() para acceso seguro.' }),
  Object.freeze({ id: 'diagnose-error', label: 'Diagnosticar error', prompt: 'Diagnostica el siguiente error de Appian SAIL, explica la causa raíz y entrega el código corregido:\n\n' }),
]);

export const APPIAN_VERSIONS = Object.freeze([
  '26.12', '26.9', '26.3', '26.2', '26.1', '25.4', '25.3', '25.2', '25.1', '24.4',
]);

export const GEMINI_MODELS = Object.freeze([
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-2.5-flash',
]);

export const IMAGE_COMPRESSION = Object.freeze({
  enabled: true,
  minBytesToCompress: 204800,
  targetMaxBytes: 1887436,
  maxDimensionPx: 1600,
  initialQuality: 0.85,
  minQuality: 0.5,
  qualityStep: 0.1,
  outputMimeType: 'image/webp',
  fallbackMimeType: 'image/jpeg',
  compressibleMimeTypes: Object.freeze(['image/png', 'image/jpeg', 'image/webp']),
});

export const PROCESS_MODES = Object.freeze({
  generate: 'generate',
  debug: 'debug',
});

export const URL_STATUS_BADGES = Object.freeze({
  extracted: Object.freeze({ label: 'URL extraída', tone: 'info', title: 'El contenido de la URL se extrajo y envió como contexto.' }),
  fallback_search: Object.freeze({ label: 'URL vía búsqueda web', tone: 'warning', title: 'No se pudo leer la URL directamente; se usó respaldo googleSearch.' }),
  failed: Object.freeze({ label: 'URL omitida (seguridad)', tone: 'error', title: 'La URL fue bloqueada por política anti-SSRF o no pudo procesarse.' }),
});

export const OFFICIAL_DOCS_DEFAULTS = Object.freeze({
  enabled: true,
  restrictToAllowedDomains: true,
  allowedDomains: Object.freeze(['https://docs.appian.com', 'https://community.appian.com']),
  docPathSegment: '/suite/help/',
  fallbackToAnyVersion: true,
  maxAllowedDomains: 20,
  docPathSegmentMaxLength: 120,
  appianVersionMaxLength: 20,
});

export const GROUNDING_MODE_LABELS = Object.freeze({
  official_search_restricted: 'Docs Oficiales Estricto',
  official_search_open: 'Docs Oficiales + Abierto',
  official_url: 'URL Oficial',
  model_only: 'Solo Modelo',
});

export const HISTORY_UI = Object.freeze({
  promptCollapseChars: 360,
  promptCollapseLines: 6,
  buttonLabel: 'Historial',
  modalTitle: 'Historial de la historia activa',
  clearLabel: 'Limpiar historia',
  emptyTitle: 'Sin consultas en esta historia',
  emptySubtitle: 'Envía una consulta o depuración para revisar el hilo cronológico y la traza técnica.',
  traceAccordionLabel: 'Ver consulta total enviada a Gemini',
  copyTraceLabel: 'Copiar consulta técnica',
  copyCodeLabel: 'Copiar código',
  copiedLabel: 'Copiado',
  pendingLabel: 'Consultando a Gemini...',
  modalMaxWidthClass: 'max-w-4xl',
  modalMaxHeightClass: 'max-h-[90vh]',
});

export const DEBUG_REFERENCE_UI = Object.freeze({
  toggleLabel: '+ Añadir documentación o ayuda de Designer',
  label: 'Documentación oficial o ayuda de Designer (opcional)',
  placeholder: 'Pega aquí la URL de docs.appian.com o el texto de ayuda de parámetros copiado de Appian Designer...',
  clearLabel: 'Limpiar referencia de documentación',
  urlDetectedBadge: 'URL detectada',
  signatureDetectedBadge: 'Firma a!... detectada',
  traceTitle: 'Referencia de depuración',
  traceUrlTag: 'URL',
  traceDesignerTag: 'Ayuda Designer',
  rows: 3,
});
