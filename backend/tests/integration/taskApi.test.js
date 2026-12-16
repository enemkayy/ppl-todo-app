/** Exercise the task REST contract and its shared persistence (docs/API_SPEC.md). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commandRequest, expectError, expectSuccess, expectTask, openApp, request } from '../fixtures/http.js';
import { mongoTest } from '../fixtures/mongoHttp.js';
import { taskDto, taskLangFixture } from '../fixtures/tasklang.js';

mongoTest('E04 reads a Task REST create through TaskLang', async (_t, fixture) => {
  const { request, commandRequest } = fixture;
  const { service } = await fixture.open();
  const baseUrl = await fixture.openHttp({ taskService: service });
  const task = expectSuccess(await request(baseUrl, '/tasks', {
    method: 'POST', json: { title: 'REST to TaskLang', priority: 'high', tags: ['PPL'] },
  }), 201);
  const shown = expectSuccess(await commandRequest(baseUrl, 'execute', 'show ' + task.id));
  assert.deepEqual(shown.result, { command: 'show', data: task });
  assert.equal((await fixture.tasks.findOne({ id: task.id })).title, task.title);
});

mongoTest('E05 updates a TaskLang create through Task REST', async (_t, fixture) => {
  const { request, commandRequest } = fixture;
  const { service } = await fixture.open();
  const baseUrl = await fixture.openHttp({ taskService: service });
  const added = expectSuccess(await commandRequest(baseUrl, 'execute', 'add "TaskLang to REST" #school'));
  const task = added.result.data;
  const patch = { title: 'Changed through REST', status: 'completed' };
  const updated = expectSuccess(await request(baseUrl, '/tasks/' + task.id, { method: 'PATCH', json: patch }));
  assert.deepEqual(updated, { ...task, ...patch, updatedAt: updated.updatedAt });
  const shown = expectSuccess(await commandRequest(baseUrl, 'execute', 'show ' + task.id));
  assert.deepEqual(shown.result, { command: 'show', data: updated });
  assert.equal((await fixture.tasks.findOne({ id: task.id })).status, 'completed');
  assert.equal((await fixture.counters.findOne({ _id: 'taskId' })).sequence, 1);
});

mongoTest('both task creation paths accept 200 Unicode code points and reject 201 without writes', async (_t, fixture) => {
  const { request, commandRequest } = fixture;
  const { service } = await fixture.open();
  const baseUrl = await fixture.openHttp({ taskService: service });
  const title = '😀'.repeat(200);
  const valid = ' ' + title + ' ';
  const invalid = ' ' + title + '😀 ';
  const rest = expectSuccess(await request(baseUrl, '/tasks', { method: 'POST', json: { title: valid } }), 201);
  const dsl = expectSuccess(await commandRequest(baseUrl, 'execute', 'add "' + valid + '"'));
  assert.equal(rest.title, title);
  assert.equal(dsl.result.data.title, title);
  const before = await fixture.snapshot();
  assert.deepEqual(before.tasks.map(task => task.title), [title, title]);
  assert.deepEqual(before.counters, [{ _id: 'taskId', sequence: 2 }]);
  expectError(await request(baseUrl, '/tasks', { method: 'POST', json: { title: invalid } }), 400, 'INVALID_REQUEST');
  expectError(await request(baseUrl, '/tasks/1', { method: 'PATCH', json: { title: invalid } }), 400, 'INVALID_REQUEST');
  const rejected = await commandRequest(baseUrl, 'execute', 'add "' + invalid + '"');
  assert.equal(rejected.status, 422);
  assert.equal(rejected.body.error.code, 'SEMANTIC_ERROR');
  assert.deepEqual(rejected.body.data.analysis.semantic.errors.map(error => error.code), ['SEM-01']);
  assert.deepEqual(await fixture.snapshot(), before);
});

const badIds = ['0', '000', '-1', '1.0', '1e2', '0x10', '9007199254740992',
  '0009007199254740993', '99'.repeat(40), '%2B1', '%201', '1%0A', '%D9%A1', '%', '1%2F2'];
const badQueries = ['unknown=1', 'sort=id', 'search=one', 'page=1', 'limit=10', 'status=', 'priority',
  'priority=HIGH', 'priority=urgent', 'status=done', 'status=%20pending', 'priority=high+',
  'status=pending&status=pending', 'priority=high&%70riority=low', 'status%5B%5D=pending',
  'status%5Bvalue%5D=pending', '__proto__=pending'];
const badCreates = [null, [], 3, 'title', {}, { title: 123 }, { title: '   ' },
  { title: 'Valid', status: 'pending' }, { title: 'Valid', id: 2 }, { title: 'Valid', extra: true },
  { title: 'Valid', createdAt: '2026-01-01' }, { title: 'Valid', priority: ['high'] },
  { title: 'Valid', dueDate: 20261201 }, { title: 'Valid', dueDate: '0000-01-01' },
  { title: 'Valid', dueDate: '2026-02-29' }, { title: 'Valid', tags: '#work' },
  { title: 'Valid', tags: ['#work'] }, { title: 'Valid', tags: ['valid', 2] }];
const badPatches = [null, [], 3, 'title', {}, { id: 1 }, { createdAt: 0 }, { updatedAt: 0 },
  { status: true }, { status: 'Completed' }, { priority: 3 }, { dueDate: '2028-2-29' },
  { status: 'completed', title: '' }, { title: 'Valid', tags: null }, { extra: true }];

/** Check transport validation before any task or counter can change. */
async function rejectInvalidTaskRequests(baseUrl, send = request) {
  for (const id of badIds) {
    for (const method of ['GET', 'PATCH', 'DELETE']) {
      const json = method === 'PATCH' ? { title: 'Would update' } : undefined;
      expectError(await send(baseUrl, '/tasks/' + id, { method, json }), 400, 'INVALID_REQUEST');
    }
  }
  for (const query of badQueries) {
    expectError(await send(baseUrl, '/tasks?' + query), 400, 'INVALID_REQUEST');
  }
  for (const [method, path, bodies] of [
    ['POST', '/tasks', badCreates],
    ['PATCH', '/tasks/1', badPatches],
  ]) {
    for (const json of bodies) {
      expectError(await send(baseUrl, path, { method, json }), 400, 'INVALID_REQUEST');
    }
    for (const raw of ['{', '{"__proto__":{},"title":"Valid"}']) {
      expectError(await send(baseUrl, path, { method, raw }), 400, 'INVALID_REQUEST');
    }
    expectError(await send(baseUrl, path, { method }), 400, 'INVALID_REQUEST');
  }
}

test('task transport rejects invalid IDs, queries, JSON and fields before calling Task Service', async t => {
  const fixture = taskLangFixture();
  const baseUrl = await openApp(t, { taskService: fixture.taskService });
  const before = fixture.snapshot();
  await rejectInvalidTaskRequests(baseUrl);
  assert.deepEqual(fixture.calls, []);
  assert.deepEqual(fixture.snapshot(), before);
});

mongoTest('invalid task REST requests leave real tasks and counters unchanged', async (_t, fixture) => {
  const { request } = fixture;
  const { service } = await fixture.open();
  await service.createTask({ title: 'Keep', tags: ['school'] });
  const baseUrl = await fixture.openHttp({ taskService: service });
  const before = await fixture.snapshot();
  await rejectInvalidTaskRequests(baseUrl, request);
  assert.deepEqual(await fixture.snapshot(), before);
});

mongoTest('five task routes return exact DTOs, statuses and envelopes with real persistence', async (_t, fixture) => {
  const { request } = fixture;
  const { service } = await fixture.open();
  const baseUrl = await fixture.openHttp({ taskService: service });
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks')), []);
  const first = expectSuccess(await request(baseUrl, '/tasks', {
    method: 'POST', json: { title: '  First  ' },
  }), 201);
  expectTask(first, { id: 1, title: 'First', status: 'pending', priority: 'medium', dueDate: null, tags: [] });
  const second = expectSuccess(await request(baseUrl, '/tasks', {
    method: 'POST', json: { title: 'Second', priority: 'high', dueDate: '2028-02-29', tags: ['PPL', 'ppl', 'Lab_2'] },
  }), 201);
  expectTask(second, {
    id: 2, title: 'Second', status: 'pending', priority: 'high', dueDate: '2028-02-29', tags: ['ppl', 'lab_2'],
  });
  const third = expectSuccess(await request(baseUrl, '/tasks', {
    method: 'POST', json: { title: 'Third', priority: 'high' },
  }), 201);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks/0002')), second);

  const updated = expectSuccess(await request(baseUrl, '/tasks/02', {
    method: 'PATCH', json: { status: 'completed', title: '  Renamed  ' },
  }));
  expectTask(updated, {
    id: 2, title: 'Renamed', status: 'completed', priority: 'high', dueDate: '2028-02-29', tags: ['ppl', 'lab_2'],
  });
  assert.equal(updated.createdAt, second.createdAt);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks')), [first, updated, third]);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks?priority=high')), [updated, third]);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks?status=pending')), [first, third]);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks?priority=high&status=completed')), [updated]);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks?status=completed&priority=low')), []);

  const cleared = expectSuccess(await request(baseUrl, '/tasks/2', {
    method: 'PATCH', json: { tags: [], dueDate: null },
  }));
  expectTask(cleared, {
    id: 2, title: 'Renamed', status: 'completed', priority: 'high', dueDate: null, tags: [],
  });
  const reopened = expectSuccess(await request(baseUrl, '/tasks/2', {
    method: 'PATCH', json: { status: 'pending' },
  }));
  assert.deepEqual(reopened, { ...cleared, status: 'pending', updatedAt: reopened.updatedAt });
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks/2', { method: 'DELETE' })), { id: 2 });
  expectError(await request(baseUrl, '/tasks/2'), 404, 'TASK_NOT_FOUND', 'Task not found');
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks')), [first, third]);
});

test('REST path IDs accept the largest safe integer and multi-field patches dispatch once', async t => {
  const id = Number.MAX_SAFE_INTEGER;
  const task = taskDto(id, 'Boundary');
  const fixture = taskLangFixture({ tasks: [task] });
  const baseUrl = await openApp(t, { taskService: fixture.taskService });
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks/000' + id)), task);
  const patch = { title: 'Changed', status: 'completed', dueDate: null, tags: [] };
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks/' + id, {
    method: 'PATCH', json: patch,
  })), { ...task, ...patch });
  assert.deepEqual(fixture.calls, [['getTaskById', id], ['updateTask', id, patch]]);
});

mongoTest('REST update and delete report actual zero-match writes after a successful lookup', async (_t, fixture) => {
  const { request } = fixture;
  const { service } = await fixture.open();
  const baseUrl = await fixture.openHttp({ taskService: service });
  for (const method of ['PATCH', 'DELETE']) {
    const task = await service.createTask({ title: 'About to disappear' });
    const path = '/tasks/' + task.id;
    assert.deepEqual(expectSuccess(await request(baseUrl, path)), task);
    assert.equal((await fixture.tasks.deleteOne({ id: task.id })).deletedCount, 1);
    const before = await fixture.snapshot();
    const json = method === 'PATCH' ? { status: 'completed' } : undefined;
    expectError(await request(baseUrl, path, { method, json }), 404, 'TASK_NOT_FOUND', 'Task not found');
    assert.deepEqual(await fixture.snapshot(), before);
  }
});

test('task REST redacts unexpected service failures', async t => {
  const taskService = {
    /** Simulate a driver error containing internal details. */
    async getAllTasks() {
      throw new Error('private driver details');
    },
  };
  const baseUrl = await openApp(t, { taskService });
  expectError(await request(baseUrl, '/tasks'), 500, 'INTERNAL_ERROR', 'An internal error occurred');
});
