/** Pending module. Map task REST requests to shared Task Service calls and DTO envelopes. See docs/API_SPEC.md#routes. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {object} taskService The seven operations documented in docs/ARCHITECTURE.md.
 * @returns {object} Proposed Express handlers for list, lookup, create, patch, and delete.
 * @throws {ImplementationPendingError} Until Gate 4 is implemented.
 */
export function createTaskController(taskService) {
  // TODO(Gate 4): Validate transport input before dispatch and map absent task results to TASK_NOT_FOUND. Apply multi-field patches atomically.
  throw new ImplementationPendingError('createTaskController');
}
