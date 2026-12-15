/** Internal error types shared by the backend (docs/ARCHITECTURE.md). */

/** Signals an unfinished module when a contributor invokes it directly. */
export class ImplementationPendingError extends Error {
  /** @param {string} operation Pending operation name for local debugging. */
  constructor(operation) {
    super(operation + ' is pending implementation');
    this.name = 'ImplementationPendingError';
  }
}

// TODO(Gate 4): Define typed application errors for the mappings in docs/API_SPEC.md.
