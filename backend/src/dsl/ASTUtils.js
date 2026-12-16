/** Decode TaskLang token values for the raw AST (docs/DSL_SPEC.md#raw-ast-and-normalization). */

const maxSafeDigits = String(Number.MAX_SAFE_INTEGER);

/**
 * Decode the quote and backslash escapes accepted by the lexer.
 * @param {string} text STRING token, including its quotes.
 * @returns {string} Decoded title without trimming.
 */
export function decodeTitle(text) {
  return text.slice(1, -1).replace(/\\(["\\])/g, '$1');
}

/**
 * Convert representable decimal literals while preserving unsafe source text.
 * @param {string} text ASCII digits from an integer or duration token.
 * @returns {number | string} Safe integer or the original digits if unsafe.
 */
export function parseIntegerLiteral(text) {
  // Compare digit count and then decimal text before Number could round the value.
  const digits = text.replace(/^0+/, '') || '0';
  if (digits.length > maxSafeDigits.length ||
      (digits.length === maxSafeDigits.length && digits > maxSafeDigits)) {
    return text;
  }
  return Number(digits);
}
