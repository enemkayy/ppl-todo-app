/** Pending module. Orchestrate lexical, syntax, AST, semantic, and optional interpretation stages. See docs/DSL_SPEC.md#pipeline-and-interpretation and docs/API_SPEC.md. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {string} command Raw TaskLang input.
 * @param {{findTaskById: function, clock: function, timezone: string}} context Proposed read-only lookup, clock, and timezone.
 * @returns {Promise<object>} Proposed pipeline outcome carrying analysis and any failed-stage diagnostics.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function analyzeCommand(command, context) {
  // TODO(Gate 2): Fill tokens through EOF and stop on stage diagnostics. Preserve available artifacts and keep the call read-only.
  throw new ImplementationPendingError('analyzeCommand');
}

/**
 * @param {string} command Raw TaskLang input.
 * @param {{taskService: object, clock: function, timezone: string}} context Proposed service, clock, and timezone.
 * @returns {Promise<object>} Proposed pipeline outcome carrying analysis and the result or error.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function executeCommand(command, context) {
  // TODO(Gate 2): Analyze the submitted command with a new clock sample and invoke CodeRunner only after every stage passes.
  throw new ImplementationPendingError('executeCommand');
}
