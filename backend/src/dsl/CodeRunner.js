/** Pending module. Dispatch a validated normalized command to the shared Task Service. See docs/DSL_SPEC.md#pipeline-and-interpretation. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {object} command Semantically validated command with resolved dueDate when applicable.
 * @param {object} taskService The bound shared Task Service operations.
 * @returns {Promise<object>} Command result in the API contract.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function runCommand(command, taskService) {
  // TODO(Gate 2): Forward dueDate unchanged and surface mutation targets lost after lookup.
  throw new ImplementationPendingError('runCommand');
}
