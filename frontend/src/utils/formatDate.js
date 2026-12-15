/** Pending calendar-date display helpers (DESIGN.md, docs/ARCHITECTURE.md). */

/**
 * @param {string} _date An API deadline in YYYY-MM-DD form.
 * @returns {string} A human-readable label for the same calendar date.
 * @throws {Error} Until date presentation is implemented.
 */
export function formatDate(_date) {
  // TODO(Gate 5): Format the calendar fields without shifting the deadline
  // through the browser's local time zone. Callers handle absent due dates.
  throw new Error('Deadline formatting is pending implementation');
}
