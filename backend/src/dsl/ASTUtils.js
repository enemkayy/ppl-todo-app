/** Pending module. Decode TaskLang token values for the raw AST. See docs/DSL_SPEC.md#raw-ast-and-normalization. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {string} text STRING token, including its quotes.
 * @returns {string} Decoded title without trimming.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function decodeTitle(text) {
  // TODO(Gate 2): Decode only the grammar-approved quote and backslash escapes.
  throw new ImplementationPendingError('decodeTitle');
}

/**
 * @param {string} text ASCII digits from an integer or duration token.
 * @returns {number | string} Safe integer or original digits if unsafe.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function parseIntegerLiteral(text) {
  // TODO(Gate 2): Preserve unsafe decimal source text before converting to a JavaScript number.
  throw new ImplementationPendingError('parseIntegerLiteral');
}
