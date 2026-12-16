/** Format calendar dates without shifting them through the browser's timezone (DESIGN.md). */

const appCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});
const deadlineLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric',
});

/**
 * Read the current calendar date in the application timezone.
 * @param {Date} [now] Clock instant.
 * @returns {string} Calendar date in YYYY-MM-DD form.
 */
export function getToday(now = new Date()) {
  const { year, month, day } = Object.fromEntries(
    appCalendar.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return [year, month, day].join('-');
}

/**
 * Format the calendar fields of a deadline.
 * @param {string} date API deadline in YYYY-MM-DD form.
 * @returns {string} Human-readable label for the same date.
 */
export function formatDate(date) {
  return deadlineLabel.format(new Date(date + 'T00:00:00Z'));
}
