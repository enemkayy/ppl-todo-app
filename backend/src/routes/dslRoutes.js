/** Pending module. Mount the REST DSL routes once their controllers are available. See docs/API_SPEC.md#routes. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {object} controller Analyze and Execute REST handlers.
 * @returns {import('express').Router} Router mountable under /api.
 * @throws {ImplementationPendingError} Until Gate 4 is implemented.
 */
export function dslRoutes(controller) {
  // TODO(Gate 4): Register POST /dsl/analyze and POST /dsl/execute only after their controllers are usable.
  throw new ImplementationPendingError('dslRoutes');
}
