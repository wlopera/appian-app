const MAX_LOGS = 50;
const logs = [];

function formatUrlForLog(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl));
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '[url-invalida]';
  }
}

function addLog(level, source, message, detail = null) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString('es-PA', { hour12: false }),
    level, // 'INFO' | 'WARN' | 'ERROR'
    source, // 'GEMINI' | 'SAIL_VALIDATOR' | 'RATE_LIMIT' | 'API' | 'URL_EXTRACT' | 'GOOGLE_SEARCH' | 'CACHE' | 'CONFIG' | 'PAYLOAD' | 'SERVER'
    message: String(message),
    detail: detail ? String(detail).slice(0, 300) : null,
  };
  logs.unshift(entry);
  if (logs.length > MAX_LOGS) logs.pop();
  return entry;
}

function getLogs() {
  return logs;
}

function clearLogs() {
  logs.length = 0;
}

module.exports = { addLog, getLogs, clearLogs, formatUrlForLog };
