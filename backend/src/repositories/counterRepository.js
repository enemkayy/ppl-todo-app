/** Pending module. Verify and allocate the task ID sequence. See docs/ARCHITECTURE.md#storage-and-concurrency. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {import('mongoose').Model} counterModel Counter model bound to the active connection.
 * @returns {object} Proposed repository with startup verification and atomic ID allocation.
 * @throws {ImplementationPendingError} Until Gate 3 is implemented.
 */
export function createCounterRepository(counterModel) {
  // TODO(Gate 3): Verify against the previously read maximum task ID. Seed an empty database with insert-only semantics. Guard allocation at the safe-integer limit.
  throw new ImplementationPendingError('createCounterRepository');
}
