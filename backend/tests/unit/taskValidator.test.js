/** Exercise shared task validation without transport, Task Service, or storage. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ValidationError } from '../../src/utils/errors.js';
import {
  validateDueDate,
  validatePriority,
  validateStatus,
  validateTags,
  validateTaskFields,
  validateTaskId,
  validateTitle,
} from '../../src/validators/taskValidator.js';

const create = { partial: false };
const patch = { partial: true };

function rejectsField(validate, field) {
  assert.throws(validate, (error) => error instanceof ValidationError && error.field === field);
}

test('titles trim surrounding whitespace and preserve Unicode text', () => {
  assert.equal(validateTitle(' \t\u00d4n t\u1eadp m\u00f4n PPL\r\n'), '\u00d4n t\u1eadp m\u00f4n PPL');
  assert.equal(validateTitle(' A '), 'A');
});

test('title limits count Unicode code points after trimming', () => {
  const emoji = '\u{1F600}';
  for (const character of ['x', emoji]) {
    const title = character.repeat(200);
    assert.equal(validateTitle(' ' + title + '\t'), title);
    rejectsField(() => validateTitle(' ' + title + character + ' '), 'title');
  }
  // A grapheme can contain two code points.
  const combiningText = 'e\u0301'.repeat(100);
  assert.equal(validateTitle(combiningText), combiningText);
  rejectsField(() => validateTitle(combiningText + 'e'), 'title');
});

test('titles reject blank strings and mismatched input types', () => {
  for (const title of ['', ' \t\r\n', 123, null, false, [], {}, undefined]) {
    rejectsField(() => validateTitle(title), 'title');
  }
});

test('IDs require positive safe integers and leave wire parsing to the caller', () => {
  assert.equal(validateTaskId(1), 1);
  assert.equal(validateTaskId(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);
  for (const id of [0, -0, -1, 1.25, Number.MAX_SAFE_INTEGER + 1, Infinity, NaN, 1n, '01', true, null]) {
    rejectsField(() => validateTaskId(id), 'id');
  }
});

test('status and priority use the exact approved enum values', () => {
  for (const status of ['pending', 'completed']) {
    assert.equal(validateStatus(status), status);
  }
  for (const priority of ['low', 'medium', 'high']) {
    assert.equal(validatePriority(priority), priority);
  }
  for (const status of ['Pending', 'completed ', 'all', '', false, null, ['pending']]) {
    rejectsField(() => validateStatus(status), 'status');
  }
  for (const priority of ['High', '@high', 'urgent', ' low', 1, null, ['high']]) {
    rejectsField(() => validatePriority(priority), 'priority');
  }
});

test('a deadline is a validated calendar string or an explicit null', () => {
  assert.equal(validateDueDate(null), null);
  assert.equal(validateDueDate('0001-01-01'), '0001-01-01');
  for (const dueDate of ['2026-02-29', false, 20260101, undefined, new Date(0)]) {
    rejectsField(() => validateDueDate(dueDate), 'dueDate');
  }
});

test('tags normalize case and preserve first occurrence order without changing the input', () => {
  const tags = Object.freeze(['Work-2', 'SCHOOL', 'work-2', 'a_1', 'school', 'B']);
  assert.deepEqual(validateTags(tags), ['work-2', 'school', 'a_1', 'b']);
  assert.deepEqual(tags, ['Work-2', 'SCHOOL', 'work-2', 'a_1', 'school', 'B']);
  assert.deepEqual(validateTags([]), []);
});

test('tags reject nonarrays and invalid bare bodies', () => {
  for (const tags of ['school', null, {}, false, ['ok', '#school'], ['2school'], ['_tag'],
    ['a b'], ['a\n'], ['\u00e9'], [''], [42], [null], [['school']], Array(1)]) {
    rejectsField(() => validateTags(tags), 'tags');
  }
});

test('create validates supplied fields and leaves defaults for the service', () => {
  const input = Object.freeze({
    title: ' Study ',
    priority: 'high',
    dueDate: '2000-02-29',
    tags: Object.freeze(['School', 'school']),
  });
  assert.deepEqual(validateTaskFields(input, create), {
    title: 'Study', priority: 'high', dueDate: '2000-02-29', tags: ['school'],
  });
  assert.deepEqual(validateTaskFields({ title: 'Study' }, create), { title: 'Study' });
  assert.deepEqual(validateTaskFields({ title: 'Study', dueDate: null, tags: [] }, create), {
    title: 'Study', dueDate: null, tags: [],
  });
  rejectsField(() => validateTaskFields({ priority: 'high' }, create), 'title');
  rejectsField(() => validateTaskFields({ title: undefined }, create), 'title');
});

test('patches accept status with other editable fields and preserve omission versus clears', () => {
  assert.deepEqual(validateTaskFields({ title: ' Revised ', status: 'completed', priority: 'low' }, patch), {
    title: 'Revised', status: 'completed', priority: 'low',
  });
  assert.deepEqual(validateTaskFields({ dueDate: null, tags: [] }, patch), { dueDate: null, tags: [] });
  assert.deepEqual(validateTaskFields({ status: 'pending' }, patch), { status: 'pending' });
  for (const field of ['title', 'priority', 'status', 'dueDate', 'tags']) {
    rejectsField(() => validateTaskFields({ [field]: undefined }, patch), field);
  }
  rejectsField(() => validateTaskFields({}, patch), 'task');
});

test('create and patch reject unknown and server-managed keys', () => {
  for (const options of [create, patch]) {
    for (const key of ['id', '_id', 'createdAt', 'updatedAt', 'unknown', 'constructor', 'toString', '__proto__']) {
      rejectsField(() => validateTaskFields({ title: 'Study', [key]: 1 }, options), 'task');
    }
  }
  rejectsField(() => validateTaskFields({ title: 'Study', status: 'pending' }, create), 'task');
});

test('write shape requires a plain object and a boolean operation option', () => {
  for (const fields of [null, undefined, 'Study', 1, true, [], new Date(0), Object.create({ title: 'Study' })]) {
    rejectsField(() => validateTaskFields(fields, create), 'task');
  }
  const nullPrototype = Object.assign(Object.create(null), { title: 'Study' });
  assert.deepEqual(validateTaskFields(nullPrototype, create), { title: 'Study' });
  assert.throws(() => validateTaskFields({ title: 'Study' }, { partial: 'false' }), TypeError);
});
