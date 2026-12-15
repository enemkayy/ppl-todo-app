/** Pending module. Mount the REST task routes once their controllers are available. See docs/API_SPEC.md#routes. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {object} controller Task REST handlers.
 * @returns {import('express').Router} Router mountable under /api.
 * @throws {ImplementationPendingError} Until Gate 4 is implemented.
 */
export function taskRoutes(controller) {
  // TODO(Gate 4): Register the five approved task routes with their corresponding handlers.
  throw new ImplementationPendingError('taskRoutes');
}
