/** Pending module. Isolate task reads and atomic writes from Task Service. See docs/ARCHITECTURE.md#storage-and-concurrency. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {import('mongoose').Model} taskModel Task model bound to the active connection.
 * @returns {object} Proposed repository with list, lookup, insert, patch, delete, and maximum-ID reads.
 * @throws {ImplementationPendingError} Until Gate 3 is implemented.
 */
export function createTaskRepository(taskModel) {
  // TODO(Gate 3): Use atomic patch and delete results to report a target lost before the write. Apply update validators.
  throw new ImplementationPendingError('createTaskRepository');
}
