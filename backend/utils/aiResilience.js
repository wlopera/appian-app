const PROVIDER_ERROR_MESSAGE = 'No se pudo obtener una respuesta válida del proveedor de IA.';
const MISSING_KEY_MESSAGE = 'No hay una clave de API de Gemini disponible.';
const TIMEOUT_ERROR_MESSAGE = 'La consulta a Gemini excedió el tiempo máximo de espera. Intenta de nuevo o cambia a un modelo más rápido en Ajustes.';
const QUOTA_ERROR_MESSAGE = 'Cuota externa de Gemini API agotada (429). Revisa tu límite en Google AI Studio o cambia de modelo en Ajustes.';

class AiProviderError extends Error {
  constructor(httpStatus, message, retryable = false, trace = null, publicMessage = null) {
    super(message);
    this.name = 'AiProviderError';
    this.httpStatus = httpStatus;
    this.retryable = retryable;
    this.trace = trace;
    this.publicMessage = publicMessage;
  }
}

function isQuotaExhaustedError(error) {
  if (!error) return false;
  return error.status === 429 || /RESOURCE_EXHAUSTED|\b429\b/i.test(String(error.message || ''));
}

function isTimeoutError(error) {
  if (!error) return false;
  return error.code === 'AI_TIMEOUT' || error.name === 'AbortError' || error.name === 'TimeoutError';
}

function createTimeoutAbortError() {
  const err = new Error(TIMEOUT_ERROR_MESSAGE);
  err.name = 'AbortError';
  err.code = 'AI_TIMEOUT';
  return err;
}

async function withRequestTimeout(executor, timeoutMs) {
  const ms = Number(timeoutMs);
  if (!Number.isFinite(ms) || ms <= 0) return executor(undefined);
  const controller = new AbortController();
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const abortErr = createTimeoutAbortError();
      controller.abort(abortErr);
      reject(abortErr);
    }, ms);
  });
  try {
    return await Promise.race([Promise.resolve().then(() => executor(controller.signal)), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function shouldDowngradeSearchOnQuota(error, generateConfig, alreadyDowngraded) {
  return Boolean(
    !alreadyDowngraded
    && isQuotaExhaustedError(error)
    && Array.isArray(generateConfig && generateConfig.tools)
    && generateConfig.tools.length > 0,
  );
}

function backoffMs(aiConfig, attempt) {
  const scaled = aiConfig.retryBackoffMs * ((aiConfig.retryBackoffFactor || 1) ** attempt);
  return Math.min(scaled, aiConfig.maxRetryBackoffMs);
}

function toProviderError(error, aiConfig) {
  if (error instanceof AiProviderError) {
    const fallback = error.retryable ? aiConfig.providerErrorStatus : aiConfig.providerUnavailableStatus;
    return new AiProviderError(
      error.httpStatus > 0 ? error.httpStatus : fallback,
      error.message,
      error.retryable,
      error.trace,
      error.publicMessage,
    );
  }
  if (isTimeoutError(error)) {
    return new AiProviderError(aiConfig.providerTimeoutStatus || 504, TIMEOUT_ERROR_MESSAGE, false, null, TIMEOUT_ERROR_MESSAGE);
  }
  if (isQuotaExhaustedError(error)) {
    return new AiProviderError(aiConfig.providerUnavailableStatus, QUOTA_ERROR_MESSAGE, false, null, QUOTA_ERROR_MESSAGE);
  }
  if (error && (error.status === 401 || error.status === 403)) {
    return new AiProviderError(aiConfig.providerUnavailableStatus, PROVIDER_ERROR_MESSAGE, false);
  }
  return new AiProviderError(aiConfig.providerErrorStatus, PROVIDER_ERROR_MESSAGE, true);
}

module.exports = {
  PROVIDER_ERROR_MESSAGE,
  MISSING_KEY_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
  QUOTA_ERROR_MESSAGE,
  AiProviderError,
  isQuotaExhaustedError,
  isTimeoutError,
  withRequestTimeout,
  shouldDowngradeSearchOnQuota,
  backoffMs,
  toProviderError,
};
