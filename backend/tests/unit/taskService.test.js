/** Verify the shared Task Service with explicit repository doubles (docs/ARCHITECTURE.md). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTaskService } from '../../src/services/taskService.js';
import { InfrastructureError, ValidationError } from '../../src/utils/errors.js';

const task = {
  id: 7,
  title: 'Study',
  status: 'pending',
  priority: 'medium',
  dueDate: null,
  tags: [],
  createdAt: '2026-12-15T00:00:00.000Z',
  updatedAt: '2026-12-15T00:00:00.000Z',
};

function makeService(t, operations = {}) {
  const calls = [];
  function record(name, fallback) {
    return t.mock.fn((...args) => {
      calls.push([name, ...args]);
      return (operations[name] ?? fallback)(...args);
    });
  }
  const service = createTaskService({
    taskRepository: {
      list: record('list', async () => [task]),
      getById: record('getById', async () => task),
      insert: record('insert', async fields => ({ ...task, ...fields })),
      update: record('update', async (id, patch) => ({ ...task, id, ...patch })),
      delete: record('delete', async id => ({ id })),
    },
    counterRepository: { allocateId: record('allocateId', async () => task.id) },
  });
  return { calls, service };
}

test('validates the complete create input before allocating or inserting', async t => {
  const { calls, service } = makeService(t);
  const invalid = [
    undefined, null, [], 'Study', {}, { title: '' }, { title: '  ' }, { title: 2 },
    { title: '😀'.repeat(201) }, { title: 'Study', status: 'pending' },
    { title: 'Study', id: 5 }, { title: 'Study', createdAt: task.createdAt },
    { title: 'Study', unexpected: true }, { title: 'Study', priority: undefined },
    { title: 'Study', priority: 'urgent' }, { title: 'Study', dueDate: '2026-02-29' },
    { title: 'Study', tags: 'school' }, { title: 'Study', tags: ['#school'] },
  ];
  for (const fields of invalid) await assert.rejects(service.createTask(fields), ValidationError);
  assert.deepEqual(calls, []);
});

test('allocates before inserting the trimmed title and create defaults, then returns the DTO', async t => {
  const { calls, service } = makeService(t);
  assert.deepEqual(await service.createTask({ title: ' Study ' }), task);
  assert.deepEqual(calls, [
    ['allocateId'],
    ['insert', { id: 7, title: 'Study', status: 'pending', priority: 'medium', dueDate: null, tags: [] }],
  ]);
});

test('accepts 200 Unicode code points and preserves optional fields with normalized tags', async t => {
  const { calls, service } = makeService(t);
  const title = '😀'.repeat(200);
  const result = await service.createTask({
    title: ' ' + title + ' ', dueDate: '2028-02-29', priority: 'high', tags: ['PPL', 'School', 'ppl'],
  });
  assert.deepEqual(result, { ...task, title, dueDate: '2028-02-29', priority: 'high', tags: ['ppl', 'school'] });
  assert.deepEqual(calls[1][1].tags, ['ppl', 'school']);
});

test('allocation failure prevents insertion and retains the internal cause', async t => {
  const cause = new Error('private storage details');
  const { calls, service } = makeService(t, { allocateId: async () => { throw cause; } });
  await assert.rejects(service.createTask({ title: 'Study' }), error => {
    assert.ok(error instanceof InfrastructureError);
    assert.equal(error.cause, cause);
    assert.equal(error.publicMessage, 'An internal error occurred');
    return true;
  });
  assert.deepEqual(calls, [['allocateId']]);
});

test('insertion failure does not retry, recycle the ID, or roll back allocation', async t => {
  const cause = new Error('insert rejected');
  const { calls, service } = makeService(t, { insert: async () => { throw cause; } });
  await assert.rejects(service.createTask({ title: 'Study' }), { name: 'InfrastructureError', cause });
  assert.deepEqual(calls.map(([name]) => name), ['allocateId', 'insert']);
});

test('reads complete, empty, existing, and missing results through the task repository', async t => {
  const { calls, service } = makeService(t);
  assert.deepEqual(await service.getAllTasks(), [task]);
  assert.equal(await service.getTaskById(7), task);
  assert.deepEqual(calls, [['list'], ['getById', 7]]);
  const empty = makeService(t, { list: async () => [], getById: async () => null }).service;
  assert.deepEqual(await empty.getAllTasks(), []);
  assert.equal(await empty.getTaskById(999), null);
});

test('rejects invalid IDs before every ID-based repository call', async t => {
  const { calls, service } = makeService(t);
  for (const id of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, '7', null, undefined]) {
    await assert.rejects(service.getTaskById(id), ValidationError);
    await assert.rejects(service.updateTask(id, { title: 'Updated' }), ValidationError);
    await assert.rejects(service.updateTaskStatus(id, 'completed'), ValidationError);
    await assert.rejects(service.deleteTask(id), ValidationError);
  }
  assert.deepEqual(calls, []);
});

test('applies individual and combined patches in one write each and preserves omitted fields', async t => {
  const { calls, service } = makeService(t);
  const cases = [
    [{ title: ' Updated ' }, { title: 'Updated' }],
    [{ priority: 'high' }, { priority: 'high' }],
    [{ dueDate: '0001-01-01' }, { dueDate: '0001-01-01' }],
    [{ tags: ['PPL', 'ppl'] }, { tags: ['ppl'] }],
    [{ status: 'completed', title: ' Updated ' }, { status: 'completed', title: 'Updated' }],
    [{ dueDate: null }, { dueDate: null }],
    [{ tags: [] }, { tags: [] }],
  ];
  for (const [input, expected] of cases) {
    assert.deepEqual(await service.updateTask(7, input), { ...task, ...expected });
  }
  assert.deepEqual(calls, cases.map(([, patch]) => ['update', 7, patch]));
});

test('rejects invalid and empty patches before writing', async t => {
  const { calls, service } = makeService(t);
  const invalid = [
    [], null, {}, { id: 8 }, { updatedAt: task.updatedAt }, { other: true },
    { title: 'Updated', status: 'open' }, { priority: null }, { dueDate: undefined }, { tags: [2] },
  ];
  for (const patch of invalid) await assert.rejects(service.updateTask(7, patch), ValidationError);
  await assert.rejects(service.updateTaskStatus(7, 'open'), ValidationError);
  assert.deepEqual(calls, []);
});

test('completes and reopens repeatedly through the same update operation and returns actual zero matches', async t => {
  const { calls, service } = makeService(t, { update: async (id, patch) => id === 7 ? { ...task, ...patch } : null });
  for (const status of ['completed', 'completed', 'pending', 'pending']) {
    assert.equal((await service.updateTaskStatus(7, status)).status, status);
  }
  assert.equal(await service.updateTaskStatus(999, 'completed'), null);
  assert.equal(await service.updateTask(999, { title: 'Updated' }), null);
  assert.deepEqual(calls, [
    ['update', 7, { status: 'completed' }], ['update', 7, { status: 'completed' }],
    ['update', 7, { status: 'pending' }], ['update', 7, { status: 'pending' }],
    ['update', 999, { status: 'completed' }], ['update', 999, { title: 'Updated' }],
  ]);
});

test('returns successful and zero-match deletion results without touching the counter', async t => {
  const { calls, service } = makeService(t, { delete: async id => id === 7 ? { id } : null });
  assert.deepEqual(await service.deleteTask(7), { id: 7 });
  assert.equal(await service.deleteTask(999), null);
  assert.deepEqual(calls, [['delete', 7], ['delete', 999]]);
});

test('delegates empty, single, and combined filters and returns empty results', async t => {
  const { calls, service } = makeService(t, { list: async criteria => criteria.status === 'completed' ? [] : [task] });
  assert.deepEqual(await service.filterTasks({}), [task]);
  assert.deepEqual(await service.filterTasks({ status: 'pending' }), [task]);
  assert.deepEqual(await service.filterTasks({ priority: 'medium' }), [task]);
  assert.deepEqual(await service.filterTasks({ priority: 'medium', status: 'pending' }), [task]);
  assert.deepEqual(await service.filterTasks({ priority: 'medium', status: 'completed' }), []);
  assert.deepEqual(calls, [
    ['list', {}], ['list', { status: 'pending' }], ['list', { priority: 'medium' }],
    ['list', { priority: 'medium', status: 'pending' }], ['list', { priority: 'medium', status: 'completed' }],
  ]);
});

test('rejects invalid filter shapes, unknown keys, and explicitly invalid criteria', async t => {
  const { calls, service } = makeService(t);
  const invalid = [
    undefined, null, [], 'pending', { page: 1 }, { [Symbol('status')]: 'pending' },
    { status: undefined }, { status: 'Pending' }, { priority: null }, { priority: 'urgent' },
  ];
  for (const criteria of invalid) await assert.rejects(service.filterTasks(criteria), ValidationError);
  assert.deepEqual(calls, []);
});

test('distinguishes unexpected failures in task repository operations from validation and absence', async t => {
  const cause = new Error('private storage details');
  const fail = async () => { throw cause; };
  const knownFailure = new InfrastructureError('Already classified');
  const { service } = makeService(t, {
    list: fail,
    getById: fail,
    update: fail,
    delete: async () => { throw knownFailure; },
  });
  await assert.rejects(service.getAllTasks(), { name: 'InfrastructureError', cause });
  await assert.rejects(service.getTaskById(7), { name: 'InfrastructureError', cause });
  await assert.rejects(service.updateTask(7, { title: 'Updated' }), { name: 'InfrastructureError', cause });
  await assert.rejects(service.updateTaskStatus(7, 'pending'), { name: 'InfrastructureError', cause });
  await assert.rejects(service.filterTasks({}), { name: 'InfrastructureError', cause });
  await assert.rejects(service.deleteTask(7), error => error === knownFailure);
});
