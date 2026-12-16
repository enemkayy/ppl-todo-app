/** Validate Gregorian calendar dates and resolve TaskLang deadlines (docs/DSL_SPEC.md#semantic-rules). */
import { ValidationError } from './errors.js';

const maxRelativeDays = 36_500;

function utcCalendarDate(year, month, day) {
  // setUTCFullYear preserves years 0000–0099, which Date.UTC would shift into the 1900s.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

/**
 * @param {unknown} date Candidate Gregorian calendar date.
 * @returns {string} Validated YYYY-MM-DD date.
 * @throws {ValidationError} If the date is malformed, outside years 0001–9999, or does not exist.
 */
export function validateCalendarDate(date) {
  if (typeof date === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
    const [year, month, day] = date.split('-').map(Number);
    const parsed = utcCalendarDate(year, month, day);
    // Date normalizes overflow, so compare each field to reject days such as February 30.
    if (year !== 0 && parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() + 1 === month && parsed.getUTCDate() === day) {
      return date;
    }
  }
  throw new ValidationError('dueDate', 'Deadline must be a real YYYY-MM-DD date in years 0001 to 9999');
}

/**
 * @param {Date} now Request clock sample.
 * @param {string} timezone Application timezone.
 * @param {number} days Calendar-day count after the caller converts any weeks.
 * @returns {string} Resolved YYYY-MM-DD date.
 * @throws {ValidationError} If the day count or resolved deadline is outside the TaskLang range.
 * @throws {TypeError|RangeError} If the internal clock sample or timezone is invalid.
 */
export function resolveRelativeDate(now, timezone, days) {
  if (!Number.isInteger(days) || days < 1 || days > maxRelativeDays) {
    throw new ValidationError('duration', 'Relative deadline must be 1 to 36,500 calendar days');
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('Relative deadline resolution requires a valid clock sample');
  }
  if (typeof timezone !== 'string' || timezone.length === 0) {
    throw new TypeError('Relative deadline resolution requires an application timezone');
  }

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    era: 'short',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const parts = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]));
  // Gregorian era years have no zero. Date arithmetic uses astronomical years.
  const year = parts.era === 'BC' ? 1 - Number(parts.year) : Number(parts.year);
  // Use UTC as a calendar workspace after choosing the local date, so DST cannot shift the result.
  const resolved = utcCalendarDate(year, Number(parts.month), Number(parts.day) + days);
  const resolvedYear = resolved.getUTCFullYear();
  if (!(resolvedYear >= 1 && resolvedYear <= 9999)) {
    throw new ValidationError('dueDate', 'Resolved deadline must be in years 0001 to 9999');
  }
  return resolved.toISOString().slice(0, 10);
}
