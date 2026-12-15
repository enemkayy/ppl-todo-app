/** Pending raw AST visitor. See docs/DSL_SPEC.md#raw-ast-and-normalization. */
import TaskDSLVisitor from './generated/TaskDSLVisitor.js';
import { ImplementationPendingError } from '../utils/errors.js';

/** Visit a successful program parse tree and build the approved raw AST. */
export class ASTGeneration extends TaskDSLVisitor {
  /**
   * @param {object} context Program context from a diagnostic-free parse.
   * @returns {object} Raw AST with ordered modifiers and original deadline expressions.
   * @throws {ImplementationPendingError} Until the command visitors are implemented.
   */
  visitProgram(context) {
    // TODO(Gate 2): Dispatch to the eight command visitors and decode token
    // values while preserving case, duplicates, and both deadline variants.
    throw new ImplementationPendingError('AST generation');
  }
}
