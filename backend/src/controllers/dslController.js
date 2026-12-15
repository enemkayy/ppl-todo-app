/** Pending module. Accept raw Analyze and Execute requests and serialize pipeline outcomes. See docs/API_SPEC.md#analysis-and-command-results. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {object} pipeline Analyze and Execute entry points with their dependencies bound.
 * @returns {object} Proposed Express handlers for the two DSL routes.
 * @throws {ImplementationPendingError} Until Gate 4 is implemented.
 */
export function createDslController(pipeline) {
  // TODO(Gate 4): Forward raw command text and preserve partial analysis on stage or dispatch failure.
  throw new ImplementationPendingError('createDslController');
}
