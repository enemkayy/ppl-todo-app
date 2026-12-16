/** Exercise Analyze and Execute HTTP contracts and persistence (docs/API_SPEC.md and docs/DSL_SPEC.md). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTaskService } from '../../src/services/taskService.js';
import { commandRequest, expectError, expectSuccess, expectTask, openApp, request } from '../fixtures/http.js';
import { mongoTest } from '../fixtures/mongoHttp.js';
import { taskLangFixture } from '../fixtures/tasklang.js';

const passed = { lexical: 'passed', syntax: 'passed', ast: 'passed', semantic: 'passed' };
const eof = { type: 'EOF', value: '<EOF>' };
const skipped = { lexical: 'skipped', syntax: 'skipped', ast: 'skipped', semantic: 'skipped' };
const valid = { valid: true, errors: [] };

/** Assert the exact paired DSL error and partial-analysis envelope. */
function expectDslError(response, status, error) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  const analysis = response.body.data?.analysis;
  assert.deepEqual(response.body, { ok: false, error, data: { analysis, result: null } });
  assert.deepEqual(Object.keys(analysis).sort(), ['ast', 'parseTree', 'semantic', 'stages', 'tokens']);
  assert.deepEqual(Object.keys(analysis.stages).sort(), ['ast', 'lexical', 'semantic', 'syntax']);
  return analysis;
}

/** Assert a completed analysis and return the actual command result. */
function expectExecution(response) {
  const { analysis, result } = expectSuccess(response);
  assert.deepEqual(response.body.data, { analysis, result });
  assert.deepEqual(analysis.stages, passed);
  assert.deepEqual(analysis.semantic, valid);
  assert.deepEqual(analysis.tokens.at(-1), eof);
  assert.equal(typeof analysis.parseTree, 'string');
  assert.equal(typeof analysis.ast.type, 'string');
  return { analysis, result };
}

mongoTest('E01 Analyze returns all artifacts and leaves MongoDB tasks and counters untouched', async (_t, fixture) => {
  const { commandRequest } = fixture;
  const { service } = await fixture.open();
  await service.createTask({ title: 'Preserve' });
  const baseUrl = await fixture.openHttp({ taskService: service });
  const before = await fixture.snapshot();
  assert.deepEqual(expectSuccess(await commandRequest(baseUrl, 'analyze', 'edit 1 @high')), {
    analysis: {
      stages: passed,
      tokens: [{ type: 'EDIT', value: 'edit' }, { type: 'INTEGER', value: '1' }, { type: 'PRIORITY', value: '@high' }, eof],
      parseTree: '(program (command (editTask edit 1 (editModifier (addModifier @high)))) <EOF>)',
      ast: { type: 'UpdateTask', taskId: 1, modifiers: [{ type: 'PriorityModifier', value: 'high' }] },
      semantic: valid,
    },
    result: null,
  });
  assert.deepEqual(await fixture.snapshot(), before);
});

mongoTest('E02 Execute persists a create, resolves the configured calendar and advances the counter', async (_t, fixture) => {
  const { commandRequest } = fixture;
  const { service } = await fixture.open();
  let samples = 0;
  const baseUrl = await fixture.openHttp({
    taskService: service,
    appTimezone: 'Pacific/Auckland',
    /** Return a UTC date that is already the next calendar day in the configured timezone. */
    clock() {
      samples++;
      return new Date('2026-12-31T11:30:00Z');
    },
  });
  const { analysis, result } = expectExecution(await commandRequest(baseUrl, 'execute', 'add "  Study  " @high in 1w #PPL #ppl'));
  assert.equal(result.command, 'add');
  expectTask(result.data, { id: 1, title: 'Study', status: 'pending', priority: 'high', dueDate: '2027-01-08', tags: ['ppl'] });
  assert.deepEqual(analysis.ast.modifiers[1], { type: 'RelativeDeadline', amount: 1, unit: 'w' });
  assert.equal(samples, 1);
  const stored = await fixture.tasks.findOne({ id: 1 });
  assert.deepEqual(result.data, {
    id: stored.id, title: stored.title, status: stored.status, priority: stored.priority,
    dueDate: stored.dueDate, tags: stored.tags, createdAt: stored.createdAt.toISOString(), updatedAt: stored.updatedAt.toISOString(),
  });
  assert.deepEqual(await fixture.counters.find().toArray(), [{ _id: 'taskId', sequence: 1 }]);
});

mongoTest('E03 invalid Execute requests preserve MongoDB state and return lexical, syntax and ordered semantic errors', async (_t, fixture) => {
  const { request, commandRequest } = fixture;
  const { service } = await fixture.open();
  await service.createTask({ title: 'Keep' });
  const baseUrl = await fixture.openHttp({ taskService: service });
  const before = await fixture.snapshot();
  expectError(await request(baseUrl, '/dsl/execute', {
    method: 'POST', json: { command: 'add "Would write"', result: null },
  }), 400, 'INVALID_REQUEST');
  assert.deepEqual(await fixture.snapshot(), before);
  for (const [command, status, code] of [
    ['add "Keep" $', 400, 'LEXICAL_ERROR'],
    ['add', 400, 'SYNTAX_ERROR'],
    ['add "" @urgent @low due 2026-02-30', 422, 'SEMANTIC_ERROR'],
    ['remove 999', 422, 'SEMANTIC_ERROR'],
  ]) {
    const response = await commandRequest(baseUrl, 'execute', command);
    assert.equal(response.status, status);
    assert.equal(response.body.error.code, code);
    const { analysis } = response.body.data;
    assert.equal(response.body.data.result, null);
    if (command.startsWith('add ""')) {
      assert.deepEqual(analysis.stages, { ...passed, semantic: 'failed' });
      assert.equal(analysis.ast.title, '');
      assert.equal(analysis.semantic.valid, false);
      assert.deepEqual(analysis.semantic.errors.map(error => error.code), ['SEM-01', 'SEM-02', 'SEM-07', 'SEM-06']);
      assert.equal(response.body.error.message, analysis.semantic.errors[0].message);
    } else if (command === 'remove 999') {
      assert.deepEqual(analysis.semantic, { valid: false, errors: [{ code: 'SEM-04', message: 'Task not found' }] });
    }
    assert.deepEqual(await fixture.snapshot(), before);
  }
});

test('DSL rejects invalid transport before sampling the clock or invoking the service', async t => {
  const fixture = taskLangFixture();
  const baseUrl = await openApp(t, { taskService: fixture.taskService, clock: fixture.analyze.clock });
  const before = fixture.snapshot();
  for (const action of ['analyze', 'execute']) {
    const path = '/dsl/' + action;
    for (const json of [null, [], 'list', 2, true, {}, { command: null }, { command: 5 }, { command: ['list'] },
      { command: 'list', extra: 1 }, { command: 'add "Would write"', ast: { type: 'ListTasks' } }]) {
      expectError(await request(baseUrl, path, { method: 'POST', json }), 400, 'INVALID_REQUEST');
    }
    for (const raw of ['{', '{"command":"list","__proto__":{}}', undefined]) {
      expectError(await request(baseUrl, path, { method: 'POST', raw }), 400, 'INVALID_REQUEST');
    }
  }
  assert.equal(fixture.clockCount(), 0);
  assert.deepEqual(fixture.calls, []);
  assert.deepEqual(fixture.snapshot(), before);
});

test('DSL passes empty, whitespace and forbidden characters through to the language unchanged', async t => {
  const fixture = taskLangFixture();
  const baseUrl = await openApp(t, { taskService: fixture.taskService, clock: fixture.analyze.clock });
  for (const [command, column] of [['', 0], ['  \t', 3]]) {
    const response = await commandRequest(baseUrl, 'analyze', command);
    const { message } = response.body.error;
    const analysis = expectDslError(response, 400, {
      code: 'SYNTAX_ERROR', stage: 'syntax', message, diagnostics: [{ message, line: 1, column }],
    });
    assert.deepEqual(analysis.tokens, [eof]);
    assert.deepEqual(analysis.stages, { ...skipped, lexical: 'passed', syntax: 'failed' });
  }
  const diagnostics = [
    { message: "token recognition error at: '\r'", line: 1, column: 4 },
    { message: "token recognition error at: '\n'", line: 1, column: 5 },
    { message: "token recognition error at: '$'", line: 2, column: 2 },
  ];
  const lexical = expectDslError(await commandRequest(baseUrl, 'execute', 'list\r\n  $ done 1'), 400, {
    code: 'LEXICAL_ERROR', stage: 'lexical', message: diagnostics[0].message, diagnostics,
  });
  assert.deepEqual(lexical, {
    stages: { ...skipped, lexical: 'failed' },
    tokens: [{ type: 'LIST', value: 'list' }, { type: 'DONE', value: 'done' }, { type: 'INTEGER', value: '1' }, eof],
    parseTree: null, ast: null, semantic: null,
  });
  assert.equal(fixture.clockCount(), 3);
  assert.deepEqual(fixture.calls, []);
});

test('DSL preserves EOF, failed syntax, recovered tree and original parser diagnostics', async t => {
  const { taskService, calls } = taskLangFixture();
  const baseUrl = await openApp(t, { taskService });
  const message = "missing STRING at '<EOF>'";
  const analysis = expectDslError(await commandRequest(baseUrl, 'execute', 'add'), 400, {
    code: 'SYNTAX_ERROR', stage: 'syntax', message, diagnostics: [{ message, line: 1, column: 3 }],
  });
  assert.deepEqual(analysis, {
    stages: { ...skipped, lexical: 'passed', syntax: 'failed' },
    tokens: [{ type: 'ADD', value: 'add' }, eof],
    parseTree: '(program (command (addTask add <missing undefined>)) <EOF>)', ast: null, semantic: null,
  });
  const diagnostics = [
    { message: "missing DATE at 'no'", line: 1, column: 11 },
    { message: "missing DURATION at '<EOF>'", line: 1, column: 21 },
  ];
  const recovered = expectDslError(await commandRequest(baseUrl, 'analyze', 'edit 1 due no tags in'), 400, {
    code: 'SYNTAX_ERROR', stage: 'syntax', message: diagnostics[0].message, diagnostics,
  });
  assert.deepEqual(recovered.stages, analysis.stages);
  assert.deepEqual(recovered.tokens.at(-1), eof);
  assert.match(recovered.parseTree, /\(editModifier no tags\)/);
  assert.equal(recovered.ast, null);
  assert.equal(recovered.semantic, null);
  assert.deepEqual(calls, []);
});

test('semantic lookup infrastructure failure preserves earlier artifacts and redacts the cause', async t => {
  const fixture = taskLangFixture();
  const baseUrl = await openApp(t, { taskService: fixture.taskService });
  const command = 'remove 1';
  const { analysis: before } = expectSuccess(await commandRequest(baseUrl, 'analyze', command));
  const snapshot = fixture.snapshot();
  /** Inject a lookup exception before semantic validation can finish. */
  async function rejectLookup() {
    throw new Error('Private connection and driver details');
  }
  const lookup = t.mock.method(fixture.taskService, 'getTaskById', rejectLookup);
  const analysis = expectDslError(await commandRequest(baseUrl, 'execute', command), 500, {
    code: 'EXECUTION_ERROR', stage: 'semantic', message: 'An internal error occurred',
  });
  assert.deepEqual(analysis, { ...before, stages: { ...passed, semantic: 'failed' }, semantic: null });
  assert.equal(lookup.mock.callCount(), 1);
  assert.deepEqual(fixture.calls, [['getTaskById', 1]]);
  assert.deepEqual(fixture.snapshot(), snapshot);
});

test('early pipeline infrastructure failure still returns all four stage keys', async t => {
  const { taskService, calls } = taskLangFixture();
  const baseUrl = await openApp(t, {
    taskService,
    /** Simulate an unavailable clock at the first pipeline stage. */
    clock() {
      throw new Error('Private clock failure details');
    },
  });
  const analysis = expectDslError(await commandRequest(baseUrl, 'analyze', 'list'), 500, {
    code: 'EXECUTION_ERROR', stage: 'lexical', message: 'An internal error occurred',
  });
  assert.deepEqual(analysis, { stages: { ...skipped, lexical: 'failed' }, tokens: [], parseTree: null, ast: null, semantic: null });
  assert.deepEqual(calls, []);
});

mongoTest('E08 MongoDB rejects a DSL insert with code 121 and HTTP preserves completed analysis', async (t, fixture) => {
  const { commandRequest } = fixture;
  const { service } = await fixture.open();
  const baseUrl = await fixture.openHttp({ taskService: service });
  const command = 'add "Blocked insert"';
  const analyzed = expectSuccess(await commandRequest(baseUrl, 'analyze', command));
  // MongoDB rejects the actual insert after allocation. The permitted ID gap remains visible.
  await fixture.db.command({ collMod: 'tasks', validator: { title: { $ne: 'Blocked insert' } } });
  const logged = t.mock.method(console, 'error', () => {});
  const analysis = expectDslError(await commandRequest(baseUrl, 'execute', command), 500, {
    code: 'EXECUTION_ERROR', stage: 'execution', message: 'An internal error occurred',
  });
  assert.deepEqual(analysis, analyzed.analysis);
  assert.deepEqual(analysis.stages, passed);
  assert.deepEqual(logged.mock.calls.map(call => call.arguments), [['TaskLang execution failed', { databaseCode: 121 }]]);
  assert.deepEqual(await fixture.snapshot(), { tasks: [], counters: [{ _id: 'taskId', sequence: 1 }] });
  assert.equal(expectExecution(await commandRequest(baseUrl, 'execute', 'add "Allowed insert"')).result.data.id, 2);
});

mongoTest('E09 Execute rejects a target deleted through REST after successful Analyze', async (_t, fixture) => {
  const { request, commandRequest } = fixture;
  const { service } = await fixture.open();
  await service.createTask({ title: 'Target' });
  const baseUrl = await fixture.openHttp({ taskService: service });
  const command = 'done 1';
  const prior = expectSuccess(await commandRequest(baseUrl, 'analyze', command));
  assert.deepEqual(prior.analysis.stages, passed);
  assert.equal(prior.result, null);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks/1', { method: 'DELETE' })), { id: 1 });
  const before = await fixture.snapshot();
  const analysis = expectDslError(await commandRequest(baseUrl, 'execute', command), 422, {
    code: 'SEMANTIC_ERROR', stage: 'semantic', message: 'Task not found',
  });
  assert.deepEqual(analysis, {
    ...prior.analysis, stages: { ...passed, semantic: 'failed' },
    semantic: { valid: false, errors: [{ code: 'SEM-04', message: 'Task not found' }] },
  });
  assert.deepEqual(await fixture.snapshot(), before);
});

mongoTest('DSL distinguishes a successful semantic lookup from an actual zero-match dispatch write', async (_t, fixture) => {
  const { commandRequest } = fixture;
  const { service, taskRepository, counterRepository } = await fixture.open();
  const lost = await service.createTask({ title: 'Racing target' });
  const other = await service.createTask({ title: 'Unaffected' });
  const baseUrl = await fixture.openHttp({
    taskService: createTaskService({
      counterRepository,
      taskRepository: {
        ...taskRepository,
        /** Interleave a real delete after the repository read and before dispatch. */
        async getById(id) {
          const task = await taskRepository.getById(id);
          assert.equal(task.id, lost.id);
          assert.equal((await fixture.tasks.deleteOne({ id })).deletedCount, 1);
          return task;
        },
      },
    }),
  });
  const before = await fixture.snapshot();
  const analysis = expectDslError(await commandRequest(baseUrl, 'execute', 'edit 1 "Would update"'), 422, {
    code: 'SEMANTIC_ERROR', stage: 'execution', message: 'Task not found',
  });
  assert.deepEqual(analysis.stages, passed);
  assert.deepEqual(analysis.semantic, valid);
  assert.deepEqual(analysis.ast, { type: 'UpdateTask', taskId: 1, modifiers: [{ type: 'TitleModifier', value: 'Would update' }] });
  assert.deepEqual(await fixture.snapshot(), { tasks: before.tasks.filter(task => task.id === other.id), counters: before.counters });
});

mongoTest('all eight TaskLang commands return approved result variants over HTTP', async (_t, fixture) => {
  const { commandRequest } = fixture;
  const { service } = await fixture.open();
  const baseUrl = await fixture.openHttp({ taskService: service });
  /** Execute a command through HTTP and assert completed analysis. */
  async function execute(command) {
    return expectExecution(await commandRequest(baseUrl, 'execute', command));
  }

  assert.deepEqual((await execute('list')).result, { command: 'list', data: [] });
  const { result: added, analysis } = await execute('add "Task" @high due 2028-02-29 #PPL');
  assert.equal(added.command, 'add');
  expectTask(added.data, { id: 1, title: 'Task', status: 'pending', priority: 'high', dueDate: '2028-02-29', tags: ['ppl'] });
  assert.deepEqual(analysis.ast.modifiers[1], { type: 'AbsoluteDeadline', value: '2028-02-29' });
  assert.deepEqual((await execute('list')).result, { command: 'list', data: [added.data] });
  assert.deepEqual((await execute('show 1')).result, { command: 'show', data: added.data });
  assert.deepEqual((await execute('filter pending @high')).result, {
    command: 'filter', data: { tasks: [added.data], filters: { status: 'pending', priority: 'high' } },
  });
  assert.deepEqual((await execute('filter @low')).result, {
    command: 'filter', data: { tasks: [], filters: { priority: 'low' } },
  });
  const { result: edited } = await execute('edit 1 "Renamed"');
  assert.deepEqual(edited, { command: 'edit', data: { ...added.data, title: 'Renamed', updatedAt: edited.data.updatedAt } });
  const { result: cleared } = await execute('edit 1 no due no tags');
  assert.deepEqual(cleared, {
    command: 'edit', data: { ...edited.data, dueDate: null, tags: [], updatedAt: cleared.data.updatedAt },
  });
  const { result: done } = await execute('done 1');
  assert.deepEqual(done, { command: 'done', data: { ...cleared.data, status: 'completed', updatedAt: done.data.updatedAt } });
  const { result: reopened } = await execute('reopen 1');
  assert.deepEqual(reopened, { command: 'reopen', data: { ...done.data, status: 'pending', updatedAt: reopened.data.updatedAt } });
  assert.deepEqual((await execute('remove 1')).result, { command: 'remove', data: { id: 1 } });
  assert.deepEqual(await fixture.snapshot(), { tasks: [], counters: [{ _id: 'taskId', sequence: 1 }] });
});
