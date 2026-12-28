import { API_BASE_URL, API_ROUTES, PROCESS_MODES } from '../config/uiConfig.js';

const DEFAULT_ERROR_MESSAGE = 'No se pudo conectar con el servidor local.';

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, options);
  const payload = await parseBody(response);
  return { response, payload };
}

async function parseBody(response) {
  try {
    return await response.json();
  } catch {
    return { status: 'invalid_request', message: DEFAULT_ERROR_MESSAGE };
  }
}

function toResult(response, payload) {
  const safePayload = payload || {};
  const rateLimit = safePayload.rateLimit || null;
  const retryAfterSeconds = Number(response.headers.get('Retry-After'))
    || rateLimit?.resetInSeconds
    || 0;
  return {
    ok: response.ok,
    httpStatus: response.status,
    status: safePayload.status,
    message: safePayload.message || DEFAULT_ERROR_MESSAGE,
    body: safePayload,
    data: safePayload.data || null,
    meta: safePayload.meta || null,
    rateLimit,
    retryAfterSeconds,
  };
}

export async function getConfig() {
  try {
    const { response, payload } = await requestJson(API_ROUTES.config);
    return toResult(response, payload);
  } catch {
    return { ok: false, message: DEFAULT_ERROR_MESSAGE };
  }
}

export async function updateConfig(partialData) {
  try {
    const { response, payload } = await requestJson(API_ROUTES.config, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partialData),
    });
    return toResult(response, payload);
  } catch {
    return { ok: false, message: DEFAULT_ERROR_MESSAGE };
  }
}

export async function getRateStatus() {
  try {
    const { response, payload } = await requestJson(API_ROUTES.rateStatus);
    return toResult(response, payload);
  } catch {
    return { ok: false, message: DEFAULT_ERROR_MESSAGE };
  }
}

export function buildProcessForm({
  prompt,
  autoTxtFile,
  imageFile,
  autoTxtManual,
  mode = PROCESS_MODES.generate,
  previousCode,
}) {
  const form = new FormData();
  const normalizedMode = mode === PROCESS_MODES.debug ? PROCESS_MODES.debug : PROCESS_MODES.generate;
  form.append('prompt', prompt);
  form.append('mode', normalizedMode);
  if (normalizedMode === PROCESS_MODES.debug && typeof previousCode === 'string' && previousCode.trim()) {
    form.append('previousCode', previousCode);
  }
  if (autoTxtFile) form.append('autoTxtFile', autoTxtFile);
  if (imageFile) form.append('imageFile', imageFile);
  if (autoTxtManual) form.append('autoTxtManual', 'true');
  return form;
}

export async function processRequest(input) {
  try {
    const { response, payload } = await requestJson(API_ROUTES.process, {
      method: 'POST',
      body: buildProcessForm(input),
    });
    return toResult(response, payload);
  } catch {
    return {
      ok: false,
      httpStatus: null,
      status: 'network_error',
      message: DEFAULT_ERROR_MESSAGE,
      meta: null,
    };
  }
}
