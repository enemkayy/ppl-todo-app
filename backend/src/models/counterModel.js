/** Pending module. Define the one-document task ID sequence schema. See docs/ARCHITECTURE.md#storage-and-concurrency. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {import('mongoose').Connection} connection Explicit connection for model registration.
 * @returns {import('mongoose').Model} Model for the counters collection.
 * @throws {ImplementationPendingError} Until Gate 3 is implemented.
 */
export function createCounterModel(connection) {
  // TODO(Gate 3): Define the taskId document and nonnegative safe-integer sequence.
  throw new ImplementationPendingError('createCounterModel');
}
