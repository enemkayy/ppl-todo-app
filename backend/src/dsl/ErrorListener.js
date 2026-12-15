/** Pending ANTLR diagnostic adapter for the production pipeline. See docs/API_SPEC.md. */
import antlr4 from 'antlr4';
import { ImplementationPendingError } from '../utils/errors.js';

/** Collect lexer or parser diagnostics per request in listener order. */
export class ErrorListener extends antlr4.error.ErrorListener {
  /**
   * @param {object} recognizer Lexer or parser that reported the error.
   * @param {object | null} offendingSymbol Parser token when available.
   * @param {number} line One-based line.
   * @param {number} column Zero-based column.
   * @param {string} message ANTLR diagnostic.
   * @returns {void}
   * @throws {ImplementationPendingError} Until the diagnostic adapter is implemented.
   */
  syntaxError(recognizer, offendingSymbol, line, column, message) {
    // TODO(Gate 2): Append {message, line, column} to an instance-owned list
    // and use stage-specific listener instances during analysis.
    throw new ImplementationPendingError('DSL diagnostic collection');
  }
}
