/** Collect ANTLR diagnostics for the TaskLang pipeline (docs/API_SPEC.md#error-mapping). */
import antlr4 from 'antlr4';

/** @typedef {{message: string, line: number, column: number}} Diagnostic */

/** Collect lexer or parser diagnostics per request in listener order. */
export class ErrorListener extends antlr4.error.ErrorListener {
  /** @type {Diagnostic[]} */
  diagnostics = [];

  /**
   * Append the original diagnostic and position in listener order.
   * @param {object} _recognizer Lexer or parser that reported the error.
   * @param {object | null} _offendingSymbol Parser token when available.
   * @param {number} line One-based line.
   * @param {number} column Zero-based column.
   * @param {string} message ANTLR diagnostic.
   * @returns {void}
   */
  syntaxError(_recognizer, _offendingSymbol, line, column, message) {
    this.diagnostics.push({ message, line, column });
  }
}
