/** Verify calendar-day deadline presentation and the application midnight boundary (DESIGN.md). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { getDeadlinePresentation, getToday, millisecondsUntilNextAppDay } from '../src/utils/formatDate.js';

test('classifies pending deadlines at every urgency boundary', () => {
  const today = '2026-12-18';
  const cases = [
    ['2026-12-17', { tone: 'overdue', label: 'Overdue' }],
    ['2026-12-18', { tone: 'urgent', label: 'Today' }],
    ['2026-12-19', { tone: 'urgent', label: 'Tomorrow' }],
    ['2026-12-20', { tone: 'soon' }],
    ['2026-12-21', { tone: 'soon' }],
    ['2026-12-22', { tone: 'upcoming' }],
    ['2027-03-01', { tone: 'upcoming' }],
  ];
  for (const [date, expected] of cases) {
    assert.deepEqual(getDeadlinePresentation(date, 'pending', today), expected, date);
  }
});

test('omits missing deadlines and suppresses urgency for completed tasks', () => {
  const today = '2026-12-18';
  for (const status of ['pending', 'completed']) {
    assert.equal(getDeadlinePresentation(null, status, today), null);
  }
  for (const date of ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-22']) {
    assert.deepEqual(getDeadlinePresentation(date, 'completed', today), { tone: 'completed' });
  }
});

test('uses calendar days through month and year rollover and leap days', () => {
  const cases = [
    ['2026-04-30', '2026-05-01', { tone: 'urgent', label: 'Tomorrow' }],
    ['2026-12-30', '2027-01-02', { tone: 'soon' }],
    ['2027-01-01', '2026-12-31', { tone: 'overdue', label: 'Overdue' }],
    ['2027-02-28', '2027-03-01', { tone: 'urgent', label: 'Tomorrow' }],
    ['2028-02-28', '2028-02-29', { tone: 'urgent', label: 'Tomorrow' }],
    ['2028-02-28', '2028-03-01', { tone: 'soon' }],
    ['2028-02-29', '2028-03-01', { tone: 'urgent', label: 'Tomorrow' }],
  ];
  for (const [today, date, expected] of cases) {
    assert.deepEqual(getDeadlinePresentation(date, 'pending', today), expected);
  }
});

test('changes urgency at midnight in Asia/Ho_Chi_Minh', () => {
  const before = new Date('2026-12-31T16:59:59.999Z');
  const midnight = new Date('2026-12-31T17:00:00.000Z');
  assert.equal(getToday(before), '2026-12-31');
  assert.equal(getToday(midnight), '2027-01-01');
  assert.equal(millisecondsUntilNextAppDay(before), 1);
  assert.equal(millisecondsUntilNextAppDay(midnight), 86_400_000);
  assert.deepEqual(getDeadlinePresentation('2027-01-01', 'pending', getToday(before)), { tone: 'urgent', label: 'Tomorrow' });
  assert.deepEqual(getDeadlinePresentation('2027-01-01', 'pending', getToday(midnight)), { tone: 'urgent', label: 'Today' });
});
