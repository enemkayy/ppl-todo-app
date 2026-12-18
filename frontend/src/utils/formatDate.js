/** Read application calendar dates and present deadlines without using the browser's timezone (DESIGN.md). */

const millisecondsPerDay = 86_400_000;
const appCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
const deadlineLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric',
});

/** Read the date and time fields of an instant in the application timezone. */
function appCalendarParts(now) {
  return Object.fromEntries(appCalendar.formatToParts(now).map(({ type, value }) => [type, value]));
}

/**
 * Read the current calendar date in the application timezone.
 * @param {Date} [now] Clock instant.
 * @returns {string} Calendar date in YYYY-MM-DD form.
 */
export function getToday(now = new Date()) {
  const { year, month, day } = appCalendarParts(now);
  return [year.padStart(4, '0'), month, day].join('-');
}

/**
 * Schedule the next midnight using the current Vietnam wall clock, which has a fixed daily offset.
 * @param {Date} now Clock instant.
 * @returns {number} Milliseconds until the next application calendar day.
 */
export function millisecondsUntilNextAppDay(now) {
  const { hour, minute, second } = appCalendarParts(now);
  const secondsSinceMidnight = Number(hour) * 3600 + Number(minute) * 60 + Number(second);
  return millisecondsPerDay - secondsSinceMidnight * 1000 - now.getUTCMilliseconds();
}

/** Map a calendar label to a day ordinal without introducing local timestamps. */
function calendarDay(date) {
  return Date.parse(date + 'T00:00:00Z') / millisecondsPerDay;
}

/**
 * Classify the deadline for display using the supplied application calendar date.
 * @param {string | null} dueDate API deadline in YYYY-MM-DD form, when present.
 * @param {'pending' | 'completed'} status Actual task status.
 * @param {string} today Application date in YYYY-MM-DD form.
 * @returns {{tone: string, label?: string} | null} Deadline appearance, or null for no deadline.
 */
export function getDeadlinePresentation(dueDate, status, today) {
  if (!dueDate) return null;
  if (status === 'completed') return { tone: 'completed' };
  const daysLeft = calendarDay(dueDate) - calendarDay(today);
  if (daysLeft < 0) return { tone: 'overdue', label: 'Overdue' };
  if (daysLeft === 0) return { tone: 'urgent', label: 'Today' };
  if (daysLeft === 1) return { tone: 'urgent', label: 'Tomorrow' };
  return { tone: daysLeft <= 3 ? 'soon' : 'upcoming' };
}

/**
 * Format the calendar fields of a deadline.
 * @param {string} date API deadline in YYYY-MM-DD form.
 * @returns {string} Human-readable label for the same date.
 */
export function formatDate(date) {
  return deadlineLabel.format(new Date(date + 'T00:00:00Z'));
}
