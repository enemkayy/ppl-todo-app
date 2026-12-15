/** Pending module. Provide shared calendar-date validation and arithmetic. See docs/DSL_SPEC.md#semantic-rules. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * @param {string} date Candidate Gregorian calendar date.
 * @returns {string} Validated YYYY-MM-DD date.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function validateCalendarDate(date) {
  // TODO(Gate 2): Check the actual day of month and the supported year range 0001–9999.
  throw new ImplementationPendingError('validateCalendarDate');
}

/**
 * @param {Date} now Request clock sample.
 * @param {string} timezone Application timezone.
 * @param {number} days Validated day count, after converting weeks.
 * @returns {string} Resolved YYYY-MM-DD date.
 * @throws {ImplementationPendingError} Until Gate 2 is implemented.
 */
export function resolveRelativeDate(now, timezone, days) {
  // TODO(Gate 2): Find the calendar date in the app timezone and add calendar days independently of elapsed hours.
  throw new ImplementationPendingError('resolveRelativeDate');
}
