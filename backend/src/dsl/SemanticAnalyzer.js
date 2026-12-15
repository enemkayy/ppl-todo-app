/** Pending module. Validate raw commands and normalize meaning before dispatch. See docs/DSL_SPEC.md#semantic-rules. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {object} ast Raw TaskLang AST.
 * @param {{findTaskById: function, now: Date, timezone: string}} context Read-only lookup and one request clock sample.
 * @returns {Promise<{valid: boolean, errors: object[], command?: object}>} Proposed semantic result with a normalized command on success.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function analyzeSemantics(ast, { findTaskById, now, timezone }) {
  // TODO(Gate 2): Apply all SEM-01–SEM-14 rules, finish local checks before lookup, and preserve deadline clear versus omission.
  throw new ImplementationPendingError('analyzeSemantics');
}
