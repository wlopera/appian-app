const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const ROOT = path.join(__dirname, '..', '..');
const MAX_FILE_LINES = 150;
const MAX_FUNCTION_LINES = 30;
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.agents']);
const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'typeof', 'function']);

function collectSources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return SKIP_DIRS.has(entry.name) ? [] : collectSources(path.join(dir, entry.name));
    }
    return /\.(js|jsx)$/.test(entry.name) ? [path.join(dir, entry.name)] : [];
  });
}

function findOpenBrace(source, from) {
  let quote = null;
  for (let i = from; i < source.length; i += 1) {
    const char = source[i];
    const next = source[i + 1];
    if (quote) {
      if (char === '\\') i += 1;
      else if (char === quote) quote = null;
    } else if (char === '/' && next === '/') i = source.indexOf('\n', i);
    else if (char === '/' && next === '*') i = source.indexOf('*/', i) + 1;
    else if (char === '"' || char === "'" || char === '`') quote = char;
    else if (char === '{') return i;
  }
  return -1;
}

function findCloseBrace(source, from) {
  let depth = 0;
  let quote = null;
  for (let i = from; i < source.length; i += 1) {
    const char = source[i];
    const next = source[i + 1];
    if (quote) {
      if (char === '\\') i += 1;
      else if (char === quote) quote = null;
    } else if (char === '/' && next === '/') i = source.indexOf('\n', i);
    else if (char === '/' && next === '*') i = source.indexOf('*/', i) + 1;
    else if (char === '"' || char === "'" || char === '`') quote = char;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const FUNCTION_HEADER = /\b(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>|(?:(?:async\s+)?([A-Za-z_$][\w$]*))\s*\([^)]*\))\s*(?::[^=>{]+)?\s*(?:=>)?\s*\{/g;

function findFunctions(source) {
  const blocks = [];
  let match;
  FUNCTION_HEADER.lastIndex = 0;
  while ((match = FUNCTION_HEADER.exec(source)) !== null) {
    const name = match[1] || match[2] || match[3];
    if (KEYWORDS.has(name)) continue;
    const open = findOpenBrace(source, match.index);
    const close = findCloseBrace(source, open);
    if (open < 0 || close < 0) continue;
    blocks.push({ name, start: match.index, open, close });
  }
  return blocks;
}

function ownLineCount(source, block, blocks) {
  const startLine = source.slice(0, block.start).split('\n').length;
  const endLine = source.slice(0, block.close).split('\n').length;
  const nested = new Set();
  for (const other of blocks) {
    if (other === block || other.start <= block.start || other.close >= block.close) continue;
    const from = source.slice(0, other.start).split('\n').length;
    const to = source.slice(0, other.close).split('\n').length;
    for (let line = from; line <= to; line += 1) nested.add(line);
  }
  let count = 0;
  for (let line = startLine; line <= endLine; line += 1) {
    if (!nested.has(line)) count += 1;
  }
  return count;
}

test('auditoría de líneas: archivos <= 150 y funciones <= 30', () => {
  const sources = collectSources(ROOT);
  assert.ok(sources.length > 0);
  const violations = [];
  for (const file of sources) {
    const source = fs.readFileSync(file, 'utf8');
    const lines = source.split('\n').length;
    const relative = path.relative(ROOT, file);
    if (lines > MAX_FILE_LINES) violations.push(`${relative}: ${lines} líneas de archivo`);
    const blocks = findFunctions(source);
    for (const block of blocks) {
      const count = ownLineCount(source, block, blocks);
      if (count > MAX_FUNCTION_LINES) {
        violations.push(`${relative}: función ${block.name} (${count} líneas)`);
      }
    }
  }
  assert.deepEqual(violations, []);
});
