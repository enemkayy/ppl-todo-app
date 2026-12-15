/** Pending module. Provide shared field rules for the task service, DSL semantics, and model validation. See docs/DSL_SPEC.md#semantic-rules and docs/API_SPEC.md#task-dto-and-requests. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {unknown} title Candidate task title.
 * @returns {string} Trimmed title after validation.
 * @throws {ImplementationPendingError} Until Gate 3 is implemented.
 */
export function validateTitle(title) {
  // TODO(Gate 3): Count Unicode code points after trimming and enforce the 1–200 limit.
  throw new ImplementationPendingError('validateTitle');
}

/**
 * @param {object} fields Task fields from an approved create or patch shape.
 * @param {{partial: boolean}} options Whether omitted fields must be preserved.
 * @returns {object} Validated and normalized fields.
 * @throws {ImplementationPendingError} Until Gate 3 is implemented.
 */
export function validateTaskFields(fields, { partial }) {
  // TODO(Gate 3): Keep omitted patch fields absent, preserve explicit clears, and normalize tags in first-occurrence order.
  throw new ImplementationPendingError('validateTaskFields');
}
