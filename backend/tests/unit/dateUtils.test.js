/** Exercise shared Gregorian validation and relative deadlines with fixed clock samples. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRelativeDate, validateCalendarDate } from '../../src/utils/dateUtils.js';
import { ValidationError } from '../../src/utils/errors.js';

const appTimezone = 'Asia/Ho_Chi_Minh';

test('absolute dates accept past dates and the supported year boundaries', () => {
  for (const date of ['0001-01-01', '0004-02-29', '0099-12-31', '2000-02-29', '2024-02-29', '9999-12-31']) {
    assert.equal(validateCalendarDate(date), date);
  }
});

test('absolute dates reject invalid Gregorian months, days and century leap dates', () => {
  for (const date of ['0001-02-29', '0099-02-29', '0100-02-29', '1900-02-29', '2100-02-29',
    '2026-02-29', '2024-02-30', '2024-04-31', '2024-00-01', '2024-13-01', '2024-01-00']) {
    assert.throws(() => validateCalendarDate(date), ValidationError);
  }
});

test('absolute dates reject noncanonical values, unsupported years and mismatched types', () => {
  for (const date of ['0000-12-31', '10000-01-01', '99-01-01', '2024-2-01', '2024-02-1',
    '2024-02-01\n', ' 2024-02-01', '2024-02-01T00:00:00Z', 20240201, null, false, [], new Date(0)]) {
    assert.throws(() => validateCalendarDate(date), ValidationError);
  }
});

test('relative deadlines use the app date on either side of local midnight', () => {
  const before = new Date('2026-12-15T16:59:59.999Z');
  const after = new Date('2026-12-15T17:00:00.000Z');
  assert.equal(resolveRelativeDate(before, appTimezone, 1), '2026-12-16');
  assert.equal(resolveRelativeDate(after, appTimezone, 1), '2026-12-17');
  assert.equal(resolveRelativeDate(after, 'UTC', 1), '2026-12-16');
  assert.equal(after.toISOString(), '2026-12-15T17:00:00.000Z');
});

test('relative deadlines cross month, leap day and year boundaries', () => {
  assert.equal(resolveRelativeDate(new Date('2024-02-28T12:00:00Z'), appTimezone, 1), '2024-02-29');
  assert.equal(resolveRelativeDate(new Date('2024-02-28T12:00:00Z'), appTimezone, 2), '2024-03-01');
  assert.equal(resolveRelativeDate(new Date('2026-12-30T17:00:00Z'), appTimezone, 1), '2027-01-01');
});

test('relative deadlines add calendar days across daylight saving transitions', () => {
  const timezone = 'America/New_York';
  // Adding 24 elapsed hours at these instants would give the wrong local date.
  assert.equal(resolveRelativeDate(new Date('2026-03-08T04:30:00Z'), timezone, 1), '2026-03-08');
  assert.equal(resolveRelativeDate(new Date('2026-11-01T04:30:00Z'), timezone, 1), '2026-11-02');
});

test('relative deadlines handle early years without shifting to the 1900s', () => {
  assert.equal(resolveRelativeDate(new Date('0001-01-01T12:00:00Z'), 'UTC', 1), '0001-01-02');
  assert.equal(resolveRelativeDate(new Date('0099-12-31T12:00:00Z'), 'UTC', 1), '0100-01-01');
  assert.equal(resolveRelativeDate(new Date('0000-12-31T12:00:00Z'), 'UTC', 1), '0001-01-01');
  assert.throws(() => resolveRelativeDate(new Date('0000-01-01T00:00:00Z'), 'UTC', 1), {
    name: 'ValidationError',
    field: 'dueDate',
  });
});

test('relative deadlines accept the inclusive day limit and reject invalid day counts', () => {
  const now = new Date('2000-01-01T00:00:00Z');
  assert.equal(resolveRelativeDate(now, 'UTC', 36_500), '2099-12-07');
  for (const days of [0, -1, 1.5, 36_501, Number.MAX_SAFE_INTEGER + 1, Infinity, NaN, '7', null]) {
    assert.throws(() => resolveRelativeDate(now, 'UTC', days), {
      name: 'ValidationError',
      field: 'duration',
    });
  }
});

test('relative deadlines reject results above year 9999', () => {
  const now = new Date('9999-12-30T12:00:00Z');
  assert.equal(resolveRelativeDate(now, 'UTC', 1), '9999-12-31');
  assert.throws(() => resolveRelativeDate(now, 'UTC', 2), {
    name: 'ValidationError',
    field: 'dueDate',
  });
});

test('invalid internal clock samples and timezones are distinguishable from input rejections', () => {
  const now = new Date('2026-12-15T17:00:00Z');
  assert.throws(() => resolveRelativeDate(new Date(NaN), appTimezone, 1), TypeError);
  assert.throws(() => resolveRelativeDate(now.toISOString(), appTimezone, 1), TypeError);
  assert.throws(() => resolveRelativeDate(now, undefined, 1), TypeError);
  assert.throws(() => resolveRelativeDate(now, 'Unknown/Zone', 1), RangeError);
});
