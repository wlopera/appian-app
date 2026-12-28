import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IMAGE_COMPRESSION } from '../config/uiConfig.js';
import {
  buildCompressedFileName,
  compressImageFile,
  computeScaledDimensions,
  shouldCompressImage,
} from './imageCompressor.js';

function makeImageFile(size, type, name = 'captura.png') {
  return new File([new Uint8Array(size)], name, { type, lastModified: 1700000000000 });
}

test('computeScaledDimensions respeta límites, proporción y entradas inválidas', () => {
  assert.deepEqual(computeScaledDimensions(1200, 800, 1600), { width: 1200, height: 800 });
  assert.deepEqual(computeScaledDimensions(3200, 1600, 1600), { width: 1600, height: 800 });
  assert.deepEqual(computeScaledDimensions(1000, 2000, 1000), { width: 500, height: 1000 });
  assert.deepEqual(computeScaledDimensions(0, 500, 1600), { width: 0, height: 0 });
  assert.deepEqual(computeScaledDimensions(-10, 500, 1600), { width: 0, height: 0 });
});

test('shouldCompressImage filtra por umbral, MIME y bandera enabled', () => {
  const bigPng = makeImageFile(IMAGE_COMPRESSION.minBytesToCompress + 10, 'image/png');
  const smallPng = makeImageFile(IMAGE_COMPRESSION.minBytesToCompress - 1, 'image/png');
  const bigGif = makeImageFile(IMAGE_COMPRESSION.minBytesToCompress + 10, 'image/gif', 'anim.gif');
  const bigText = makeImageFile(IMAGE_COMPRESSION.minBytesToCompress + 10, 'text/plain', 'doc.txt');

  assert.equal(shouldCompressImage(bigPng), true);
  assert.equal(shouldCompressImage(makeImageFile(300000, 'image/jpeg', 'foto.jpg')), true);
  assert.equal(shouldCompressImage(makeImageFile(300000, 'image/webp', 'foto.webp')), true);
  assert.equal(shouldCompressImage(smallPng), false);
  assert.equal(shouldCompressImage(bigGif), false);
  assert.equal(shouldCompressImage(bigText), false);
  assert.equal(shouldCompressImage(bigPng, { ...IMAGE_COMPRESSION, enabled: false }), false);
});

test('buildCompressedFileName reemplaza extensión y tolera nombres sin extensión o vacíos', () => {
  assert.equal(buildCompressedFileName('error.appian.png', 'image/webp'), 'error.appian.webp');
  assert.equal(buildCompressedFileName('captura.png', 'image/jpeg'), 'captura.jpg');
  assert.equal(buildCompressedFileName('sin_ext', 'image/webp'), 'sin_ext.webp');
  assert.equal(buildCompressedFileName('', 'image/jpeg'), 'image.jpg');
});

test('compressImageFile comprime una sola vez y omite recomprimir el archivo resultante', async () => {
  const original = makeImageFile(300000, 'image/png', 'pantalla.png');
  let calls = 0;
  const adapter = async () => {
    calls += 1;
    return new Blob([new Uint8Array(50000)], { type: 'image/webp' });
  };

  const first = await compressImageFile(original, { adapter });
  assert.equal(first.compressed, true);
  assert.equal(first.originalBytes, 300000);
  assert.equal(first.finalBytes, 50000);
  assert.equal(first.file.name, 'pantalla.webp');
  assert.equal(first.file.type, 'image/webp');
  assert.equal(calls, 1);

  const second = await compressImageFile(first.file, { adapter });
  assert.equal(second.compressed, false);
  assert.equal(second.file, first.file);
  assert.equal(calls, 1);
});

test('compressImageFile hace fallback seguro ante blob mayor, error, gif o archivo pequeño', async () => {
  const bigPng = makeImageFile(300000, 'image/png');
  const bigger = await compressImageFile(bigPng, {
    adapter: async () => new Blob([new Uint8Array(350000)], { type: 'image/webp' }),
  });
  assert.equal(bigger.compressed, false);
  assert.equal(bigger.file, bigPng);

  const anotherPng = makeImageFile(300000, 'image/png');
  const failed = await compressImageFile(anotherPng, {
    adapter: async () => { throw new Error('canvas fallo'); },
  });
  assert.equal(failed.compressed, false);
  assert.equal(failed.file, anotherPng);

  const gif = makeImageFile(300000, 'image/gif', 'anim.gif');
  const gifResult = await compressImageFile(gif, { adapter: async () => { throw new Error('no debe invocarse'); } });
  assert.equal(gifResult.compressed, false);
  assert.equal(gifResult.file, gif);

  const small = makeImageFile(1024, 'image/png', 'tiny.png');
  const smallResult = await compressImageFile(small, { adapter: async () => { throw new Error('no debe invocarse'); } });
  assert.equal(smallResult.compressed, false);
  assert.equal(smallResult.file, small);
});
