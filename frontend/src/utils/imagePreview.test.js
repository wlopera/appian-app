import assert from 'node:assert/strict';
import test from 'node:test';
import { formatImageSize, loadImagePreview } from './imagePreview.js';

function createFakeReader(behavior) {
  const reader = {
    result: null,
    aborted: false,
    onload: null,
    onerror: null,
    abort() {
      this.aborted = true;
    },
    readAsDataURL(file) {
      behavior(this, file);
    },
  };
  return reader;
}

test('formatImageSize formatea 0, KB y MB correctamente', () => {
  assert.equal(formatImageSize(0), '0 KB');
  assert.equal(formatImageSize(NaN), '0 KB');
  assert.equal(formatImageSize(120), '1 KB');
  assert.equal(formatImageSize(15360), '15 KB');
  assert.equal(formatImageSize(1572864), '1.5 MB');
});

test('loadImagePreview invoca onLoad con el data URL leido', () => {
  let loadedUrl = '';
  const dataUrl = 'data:image/png;base64,AAAA';
  const cleanup = loadImagePreview({ name: 'captura.png' }, {
    onLoad: (url) => { loadedUrl = url; },
    onError: () => assert.fail('No debio invocar onError'),
    createReader: () => createFakeReader((reader) => {
      reader.result = dataUrl;
      reader.onload?.();
    }),
  });
  assert.equal(loadedUrl, dataUrl);
  cleanup();
});

test('loadImagePreview soporta ciclo mount/cleanup/remount de StrictMode', () => {
  const readers = [];
  const results = [];
  const file = { name: 'image.png' };
  const factory = () => {
    const reader = createFakeReader(() => {});
    readers.push(reader);
    return reader;
  };
  const cleanupFirst = loadImagePreview(file, {
    onLoad: (url) => results.push(`first:${url}`),
    createReader: factory,
  });
  cleanupFirst();
  assert.equal(readers[0].aborted, true);
  readers[0].result = 'data:image/png;base64,OLD';
  readers[0].onload?.();

  loadImagePreview(file, {
    onLoad: (url) => results.push(`second:${url}`),
    createReader: factory,
  });
  readers[1].result = 'data:image/png;base64,NEW';
  readers[1].onload?.();
  assert.deepEqual(results, ['second:data:image/png;base64,NEW']);
});

test('loadImagePreview invoca onError ante onerror, resultado vacio o excepcion', async () => {
  let errorCount = 0;
  const onError = () => { errorCount += 1; };
  loadImagePreview({ name: 'a.png' }, {
    onError,
    createReader: () => createFakeReader((reader) => reader.onerror?.()),
  });
  loadImagePreview({ name: 'b.png' }, {
    onError,
    createReader: () => createFakeReader((reader) => { reader.result = ''; reader.onload?.(); }),
  });
  loadImagePreview({ name: 'c.png' }, {
    onError,
    createReader: () => createFakeReader(() => { throw new Error('boom'); }),
  });
  await Promise.resolve();
  assert.equal(errorCount, 3);
});
