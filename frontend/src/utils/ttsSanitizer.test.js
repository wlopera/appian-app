import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeForTts } from './ttsSanitizer.js';

const FORBIDDEN = /a!|local!|ri!|fp!|rv!|```|[{}[\]()<>;=~`|^\\]/i;

test('sanitiza tokens SAIL y símbolos antes de la síntesis de voz', () => {
  const dirty = 'Usa a!localVariables() con local!x y property(ri!data, "campo", null); ```a!textField()```';
  const clean = sanitizeForTts(dirty);
  assert.ok(clean.length > 0);
  assert.ok(!FORBIDDEN.test(clean));
  assert.ok(clean.includes('Usa'));
  assert.ok(!clean.includes('campo'));
});

test('devuelve cadena vacía para entradas vacías o no textuales', () => {
  assert.equal(sanitizeForTts(''), '');
  assert.equal(sanitizeForTts('   '), '');
  assert.equal(sanitizeForTts(null), '');
  assert.equal(sanitizeForTts(undefined), '');
});

test('colapsa espacios en blanco y conserva lenguaje natural limpio', () => {
  const clean = sanitizeForTts('Se crea   una interfaz\n\ncon variables locales.');
  assert.equal(clean, 'Se crea una interfaz con variables locales.');
});
