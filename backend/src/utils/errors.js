/** Classify backend failures for the context-specific mappings in docs/API_SPEC.md#error-mapping. */

/** Signals invalid input at a shared validation boundary. */
export class ValidationError extends Error {
  /**
   * @param {string} field Name of the field or input being validated.
   * @param {string} publicMessage Caller-authored message safe to display, without raw input.
   */
  constructor(field, publicMessage) {
    super(publicMessage);
    this.name = 'ValidationError';
    this.field = field;
    this.publicMessage = publicMessage;
  }
}

/** Signals a missing task, including a target lost before a write. */
export class TaskNotFoundError extends Error {
  constructor() {
    super('Task not found');
    this.name = 'TaskNotFoundError';
    this.publicMessage = this.message;
  }
}

/** Signals completed TaskLang validation that rejected the command. */
export class SemanticError extends Error {
  /**
   * @param {{code: string, message: string}[]} issues SEM-xx rule failures with display-safe messages.
   */
  constructor(issues) {
    super('TaskLang semantic validation failed');
    this.name = 'SemanticError';
    this.issues = issues;
    this.publicMessage = this.message;
  }
}

/** Keeps unexpected backend details available for internal diagnostics. */
export class InfrastructureError extends Error {
  /**
   * @param {string} message Internal description of the failed operation.
   * @param {ErrorOptions} [options] Optional original failure as `cause`.
   */
  constructor(message, options) {
    super(message, options);
    this.name = 'InfrastructureError';
    this.publicMessage = 'An internal error occurred';
  }
}

/** Signals an unfinished module when a contributor invokes it directly. */
export class ImplementationPendingError extends Error {
  /** @param {string} operation Pending operation name for local debugging. */
  constructor(operation) {
    super(operation + ' is pending implementation');
    this.name = 'ImplementationPendingError';
  }
}
