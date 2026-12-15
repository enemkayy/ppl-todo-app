/** Pending module. Manage the MongoDB connection lifecycle at process startup and shutdown. See docs/ARCHITECTURE.md#storage-and-concurrency. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {string} mongodbUri Private MongoDB connection URI.
 * @returns {Promise<import('mongoose').Connection>} Connected database.
 * @throws {ImplementationPendingError} Until Gate 3 is implemented.
 */
export function connectDatabase(mongodbUri) {
  // TODO(Gate 3): Connect through Mongoose and propagate connection errors to startup.
  throw new ImplementationPendingError('connectDatabase');
}
