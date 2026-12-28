import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processRequest } from '../services/apiService.js';

function installHangingFetch() {
  const original = globalThis.fetch;
  globalThis.fetch = (_url, options = {}) => new Promise((_, reject) => {
    const signal = options.signal;
    if (!signal) return;
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  });
  return () => { globalThis.fetch = original; };
}

test('processRequest cancela con status aborted cuando se aborta AbortController externo', async () => {
  const restore = installHangingFetch();
  const controller = new AbortController();
  try {
    const pending = processRequest({ prompt: 'Ajusta tabla' }, { signal: controller.signal, timeoutMs: 5000 });
    controller.abort();
    const res = await pending;
    assert.equal(res.ok, false);
    assert.equal(res.status, 'aborted');
    assert.equal(res.httpStatus, null);
    assert.match(res.message, /cancelada/i);
  } finally { restore(); }
});

test('processRequest expira con status timeout cuando se supera timeoutMs', async () => {
  const restore = installHangingFetch();
  try {
    const res = await processRequest({ prompt: 'Ajusta tabla' }, { timeoutMs: 30 });
    assert.equal(res.ok, false);
    assert.equal(res.status, 'timeout');
    assert.equal(res.httpStatus, null);
    assert.match(res.message, /tiempo de espera/i);
  } finally { restore(); }
});
