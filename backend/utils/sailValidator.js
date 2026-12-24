class SailValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SailValidationError';
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripCodeFences(text) {
  return String(text || '')
    .trim()
    .replace(/^```(?:[a-z]+)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

function tokenPattern(tokens, wordBoundary = false) {
  const prefix = wordBoundary ? '\\b' : '';
  const escaped = tokens.map(escapeRegex).join('|');
  return new RegExp(`${prefix}(?:${escaped})`, 'i');
}

function hasBalancedParentheses(code) {
  let depth = 0;
  let quote = null;
  for (let i = 0; i < code.length; i += 1) {
    const char = code[i];
    if (quote) {
      if (char === '\\') i += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(') depth += 1;
    else if (char === ')') {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return depth === 0 && !quote;
}

function validateSpokenSummary(summary, sailConfig) {
  const clean = stripCodeFences(summary);
  if (!clean) throw new SailValidationError('spokenSummary está vacío.');
  if (clean.includes('```') || tokenPattern(sailConfig.forbiddenSpokenTokens, true).test(clean)) {
    throw new SailValidationError('spokenSummary contiene símbolos de código.');
  }
  return clean;
}

function validateCodeOutput(code, sailConfig) {
  const clean = stripCodeFences(code);
  if (clean.length > sailConfig.maxCodeChars) {
    throw new SailValidationError('codeOutput supera el tamaño máximo permitido.');
  }
  if (!clean) return clean;
  if (clean.includes('```') || tokenPattern(sailConfig.forbiddenLegacyCalls, true).test(clean)) {
    throw new SailValidationError('codeOutput usa sintaxis SAIL no permitida.');
  }
  if (!hasBalancedParentheses(clean)) {
    throw new SailValidationError('codeOutput tiene paréntesis desbalanceados.');
  }
  return clean;
}

function validateSailOutput(parsed, sailConfig) {
  const forbidden = Object.keys(parsed || {}).filter(
    (key) => sailConfig.forbiddenLegacyKeys.includes(key),
  );
  if (forbidden.length > 0) throw new SailValidationError('Claves de salida no canónicas.');
  return {
    spokenSummary: validateSpokenSummary(parsed.spokenSummary, sailConfig),
    codeOutput: validateCodeOutput(parsed.codeOutput, sailConfig),
  };
}

module.exports = {
  SailValidationError,
  stripCodeFences,
  hasBalancedParentheses,
  validateSailOutput,
};
