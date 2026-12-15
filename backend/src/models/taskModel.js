/** Pending module. Define the Mongoose task schema and its public ID index. See docs/ARCHITECTURE.md#storage-and-concurrency and docs/API_SPEC.md#task-dto-and-requests. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {import('mongoose').Connection} connection Explicit connection for model registration.
 * @returns {import('mongoose').Model} Model for the tasks collection.
 * @throws {ImplementationPendingError} Until Gate 3 is implemented.
 */
export function createTaskModel(connection) {
  // TODO(Gate 3): Define the unique public ID index, enable timestamps and apply the shared Unicode title rule.
  throw new ImplementationPendingError('createTaskModel');
}
