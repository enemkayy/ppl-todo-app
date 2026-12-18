/** Verify task form drafts, validation parity with the shared backend rules, and request bodies (FORM-02–FORM-04). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { validateCalendarDate } from '../../backend/src/utils/dateUtils.js';
import { validateTags, validateTaskFields, validateTitle } from '../../backend/src/validators/taskValidator.js';
import {
  buildCreateFields, buildEditPatch, createDraft, parseTags, serverErrorField, validateDraft,
} from '../src/components/tasks/taskFormFields.js';

const storedTask = {
  id: 4, title: 'Study PPL', status: 'completed', priority: 'high', dueDate: '2027-01-20',
  tags: ['school', 'ppl'], createdAt: '2026-12-18T01:00:00.000Z', updatedAt: '2026-12-18T02:00:00.000Z',
};
const emoji = '😀';

/** Return the backend's normalized result, or null when the shared rule rejects the input. */
function backendResult(validate, input) {
  try {
    return { value: validate(input) };
  } catch {
    return null;
  }
}

test('starts create sessions from the approved defaults', () => {
  assert.deepEqual(createDraft(null), { title: '', priority: 'medium', dueDate: '', tags: '' });
});

test('starts edit sessions from the existing task values', () => {
  assert.deepEqual(createDraft(storedTask), { title: 'Study PPL', priority: 'high', dueDate: '2027-01-20', tags: 'school ppl' });
  assert.deepEqual(createDraft({ ...storedTask, dueDate: null, tags: [] }),
    { title: 'Study PPL', priority: 'high', dueDate: '', tags: '' });
});

test('parses tags separated by spaces or commas with an optional leading #', () => {
  assert.deepEqual(parseTags('School, ppl #Exam  school,,PPL'), { tags: ['school', 'ppl', 'exam'], invalid: [] });
  assert.deepEqual(parseTags('a_b-c1'), { tags: ['a_b-c1'], invalid: [] });
  assert.deepEqual(parseTags(' , ,  '), { tags: [], invalid: [] });
});

test('reports every tag that breaks the shared tag rule', () => {
  assert.deepEqual(parseTags('9lives ok café # ##double _x'), {
    tags: ['ok'], invalid: ['9lives', 'café', '#', '##double', '_x'],
  });
});

test('normalizes tags exactly like the shared backend rule', () => {
  const lists = [['School', 'ppl', 'SCHOOL'], ['Exam_1', 'exam_1', 'x-y'], ['a'], [], ['9lives'], ['ok', 'x.y'], ['ñandú']];
  for (const list of lists) {
    const backend = backendResult(validateTags, list);
    const { tags, invalid } = parseTags(list.join(' '));
    if (backend) assert.deepEqual({ tags, invalid }, { tags: backend.value, invalid: [] }, list.join(' '));
    else assert.notEqual(invalid.length, 0, list.join(' '));
  }
});

test('accepts a complete draft and normalizes its values', () => {
  const { errors, values } = validateDraft({ title: '  Study PPL  ', priority: 'high', dueDate: '2027-01-20', tags: 'School ppl' });
  assert.deepEqual(errors, {});
  assert.deepEqual(values, { title: 'Study PPL', priority: 'high', dueDate: '2027-01-20', tags: ['school', 'ppl'] });
});

test('treats an empty deadline as no deadline', () => {
  const { errors, values } = validateDraft({ title: 'Read', priority: 'medium', dueDate: '', tags: '' });
  assert.deepEqual(errors, {});
  assert.deepEqual(values, { title: 'Read', priority: 'medium', dueDate: null, tags: [] });
});

test('rejects titles that are empty after trimming, including Unicode spaces', () => {
  for (const title of ['', '   ', '\u3000\u00a0\t']) {
    const { errors } = validateDraft({ title, priority: 'medium', dueDate: '', tags: '' });
    assert.deepEqual(Object.keys(errors), ['title'], JSON.stringify(title));
  }
});

test('counts title length in Unicode code points after trimming', () => {
  const longest = validateDraft({ title: '  ' + emoji.repeat(200) + '  ', priority: 'low', dueDate: '', tags: '' });
  assert.deepEqual(longest.errors, {});
  assert.equal(longest.values.title, emoji.repeat(200));

  const tooLong = validateDraft({ title: ' ' + emoji.repeat(201) + ' ', priority: 'low', dueDate: '', tags: '' });
  assert.deepEqual(Object.keys(tooLong.errors), ['title']);
  assert.match(tooLong.errors.title, /201/);
});

test('matches the shared title rule at its boundaries', () => {
  const titles = ['', ' ', '\u3000', 'a', '  Ôn tập môn PPL  ', emoji.repeat(200), ' ' + emoji.repeat(201) + ' ',
    'x'.repeat(200), 'x'.repeat(201), 'Title\twith tab'];
  for (const title of titles) {
    const backend = backendResult(validateTitle, title);
    const { errors, values } = validateDraft({ title, priority: 'medium', dueDate: '', tags: '' });
    if (backend) assert.equal(values.title, backend.value, JSON.stringify(title));
    else assert.ok(errors.title, JSON.stringify(title));
  }
});

test('rejects a priority outside low, medium, and high', () => {
  const { errors } = validateDraft({ title: 'Read', priority: 'urgent', dueDate: '', tags: '' });
  assert.deepEqual(Object.keys(errors), ['priority']);
});

test('matches the shared Gregorian deadline rule, including past dates and year bounds', () => {
  const dates = ['2028-02-29', '2027-02-29', '2027-02-30', '2027-04-31', '2027-13-01', '0000-01-01', '0001-01-01',
    '9999-12-31', '10000-01-01', '2027-1-5', '2020-06-15', ' 2027-01-20'];
  for (const dueDate of dates) {
    const backend = backendResult(validateCalendarDate, dueDate);
    const { errors, values } = validateDraft({ title: 'Read', priority: 'medium', dueDate, tags: '' });
    if (backend) assert.equal(values.dueDate, backend.value, dueDate);
    else assert.ok(errors.dueDate, dueDate);
  }
});

test('rejects a partially entered date instead of clearing the deadline', () => {
  const { errors } = validateDraft({ title: 'Read', priority: 'medium', dueDate: '', tags: '' }, { dueDateIncomplete: true });
  assert.deepEqual(Object.keys(errors), ['dueDate']);
});

test('names the invalid tags in the tag error', () => {
  const { errors } = validateDraft({ title: 'Read', priority: 'medium', dueDate: '', tags: 'ok 9lives café' });
  assert.deepEqual(Object.keys(errors), ['tags']);
  assert.match(errors.tags, /9lives/);
  assert.match(errors.tags, /café/);
});

test('reports every invalid field at once', () => {
  const { errors } = validateDraft({ title: ' ', priority: 'medium', dueDate: '2027-02-30', tags: '#' });
  assert.deepEqual(Object.keys(errors).sort(), ['dueDate', 'tags', 'title']);
});

test('creates with the title and priority and omits empty optional fields', () => {
  assert.deepEqual(buildCreateFields({ title: 'Read', priority: 'medium', dueDate: null, tags: [] }),
    { title: 'Read', priority: 'medium' });
  assert.deepEqual(buildCreateFields({ title: 'Study PPL', priority: 'high', dueDate: '2027-01-20', tags: ['school', 'ppl'] }),
    { title: 'Study PPL', priority: 'high', dueDate: '2027-01-20', tags: ['school', 'ppl'] });
});

test('produces create bodies the shared validator accepts unchanged', () => {
  const bodies = [
    buildCreateFields({ title: 'Read', priority: 'low', dueDate: null, tags: [] }),
    buildCreateFields({ title: emoji.repeat(200), priority: 'high', dueDate: '0001-01-01', tags: ['a', 'b-c'] }),
  ];
  for (const body of bodies) assert.deepEqual(validateTaskFields(body, { partial: false }), body);
});

test('sends no patch when nothing changed, including whitespace-only title edits', () => {
  const unchanged = validateDraft({ ...createDraft(storedTask), title: '  Study PPL ' }).values;
  assert.deepEqual(buildEditPatch(storedTask, unchanged), {});
});

test('patches only the changed editable fields', () => {
  const values = { title: 'Prepare PPL', priority: 'low', dueDate: '2027-01-20', tags: ['school', 'ppl'] };
  assert.deepEqual(buildEditPatch(storedTask, values), { title: 'Prepare PPL', priority: 'low' });
});

test('clears the deadline with null and the tags with an empty array', () => {
  const values = { title: 'Study PPL', priority: 'high', dueDate: null, tags: [] };
  assert.deepEqual(buildEditPatch(storedTask, values), { dueDate: null, tags: [] });
});

test('sets a new deadline and replaces reordered or extended tags', () => {
  const task = { ...storedTask, dueDate: null };
  assert.deepEqual(buildEditPatch(task, { title: 'Study PPL', priority: 'high', dueDate: '2027-02-01', tags: ['ppl', 'school'] }),
    { dueDate: '2027-02-01', tags: ['ppl', 'school'] });
  assert.deepEqual(buildEditPatch(storedTask, { title: 'Study PPL', priority: 'high', dueDate: '2027-01-20', tags: ['school', 'ppl', 'exam'] }),
    { tags: ['school', 'ppl', 'exam'] });
});

test('produces patches the shared validator accepts unchanged', () => {
  const patches = [
    buildEditPatch(storedTask, { title: 'Study PPL', priority: 'high', dueDate: null, tags: [] }),
    buildEditPatch(storedTask, { title: 'Renamed', priority: 'medium', dueDate: '2027-01-21', tags: ['exam'] }),
  ];
  for (const patch of patches) assert.deepEqual(validateTaskFields(patch, { partial: true }), patch);
});

test('maps shared validator failures to the matching form field', () => {
  const formFields = ['title', 'priority', 'dueDate', 'tags'];
  const invalidBodies = [
    [{ title: '' }, false], [{ priority: 'urgent' }, false], [{ title: 'x', priority: 'urgent' }, false],
    [{ title: 'x', dueDate: '2027-02-30' }, false], [{ title: 'x', tags: 'school' }, false],
    [{ title: 'x', tags: ['9lives'] }, false], [{ title: 'x', status: 'completed' }, false], [{}, true],
    [{ title: 'x', id: 3 }, false], [{ title: ' '.repeat(3) }, true],
  ];
  for (const [body, partial] of invalidBodies) {
    let failure;
    try { validateTaskFields(body, { partial }); } catch (error) { failure = error; }
    assert.ok(failure, JSON.stringify(body));
    const expected = formFields.includes(failure.field) ? failure.field : null;
    assert.equal(serverErrorField({ code: 'INVALID_REQUEST', message: failure.publicMessage }), expected, JSON.stringify(body));
  }
});

test('keeps other failures at form level', () => {
  for (const error of [
    { code: 'TASK_NOT_FOUND', message: 'Task not found' },
    { code: 'INTERNAL_ERROR', message: 'An internal error occurred' },
    { code: 'REQUEST_FAILED', message: 'Could not save the task change. Check the connection and try again.' },
    { code: 'OPERATION_PENDING', message: 'Wait for the current operation to finish.' },
    { code: 'INTERNAL_ERROR', message: 'Title lookup failed' },
    undefined, null,
  ]) {
    assert.equal(serverErrorField(error), null, JSON.stringify(error));
  }
});
