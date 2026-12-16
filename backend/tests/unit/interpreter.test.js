/** Verify TaskLang dispatch, pipeline isolation, and failure handling (docs/DSL_SPEC.md and docs/API_SPEC.md). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASTGeneration } from '../../src/dsl/ASTGeneration.js';
import { analyzeCommand, executeCommand } from '../../src/dsl/pipeline.js';
import { InfrastructureError } from '../../src/utils/errors.js';
import { seedTasks, taskDto, taskLangFixture } from '../fixtures/tasklang.js';

const passed = { lexical: 'passed', syntax: 'passed', ast: 'passed', semantic: 'passed' };
const [first, second] = seedTasks();
const completedFirst = { ...first, status: 'completed' };

const createCases = [
  ['A01', 'add "Study PPL"', { title: 'Study PPL' }],
  ['A02', 'add "Study PPL" @high', { title: 'Study PPL', priority: 'high' }],
  ['A03', 'add "Task" in 3d', { title: 'Task', dueDate: '2026-12-18' }],
  ['A04', 'add "Task" due 2026-12-26', { title: 'Task', dueDate: '2026-12-26' }],
  ['A05', 'add "Task" #school #ppl', { title: 'Task', tags: ['school', 'ppl'] }],
  ['A06', 'add "Task" #school @high in 1w', { title: 'Task', tags: ['school'], priority: 'high', dueDate: '2026-12-22' }],
  ['A16', 'add "Ôn tập môn PPL"', { title: 'Ôn tập môn PPL' }],
];

for (const [id, input, fields] of createCases) {
  test(id + ' dispatches ' + input + ' with only submitted fields', async () => {
    const fixture = taskLangFixture();
    const { analysis, result, error } = await executeCommand(input, fixture.execute);
    const expected = taskDto(3, fields.title, fields);
    assert.equal(error, undefined);
    assert.deepEqual(analysis.stages, passed);
    assert.deepEqual(analysis.semantic, { valid: true, errors: [] });
    assert.deepEqual(fixture.calls, [['createTask', fields]]);
    assert.deepEqual(result, { command: 'add', data: expected });
    assert.deepEqual(fixture.snapshot(), { tasks: [first, second, expected], sequence: 3 });
    assert.equal(fixture.clockCount(), 1);
  });
}

const updated = { ...first, title: 'New title', priority: 'low' };
const clearedDue = { ...first, dueDate: null };
const clearedTags = { ...first, tags: [] };
const commandCases = [
  { id: 'A07', input: 'list', result: { command: 'list', data: [first, second] }, calls: [['getAllTasks']] },
  { id: 'A08', input: 'show 1', result: { command: 'show', data: first }, calls: [['getTaskById', 1], ['getTaskById', 1]] },
  {
    id: 'A09', input: 'edit 1 "New title" @low', result: { command: 'edit', data: updated },
    calls: [['getTaskById', 1], ['updateTask', 1, { title: 'New title', priority: 'low' }]], tasksAfter: [updated, second],
  },
  {
    id: 'A10', input: 'edit 1 no due', result: { command: 'edit', data: clearedDue },
    calls: [['getTaskById', 1], ['updateTask', 1, { dueDate: null }]], tasksAfter: [clearedDue, second],
  },
  {
    id: 'A11', input: 'edit 1 no tags', result: { command: 'edit', data: clearedTags },
    calls: [['getTaskById', 1], ['updateTask', 1, { tags: [] }]], tasksAfter: [clearedTags, second],
  },
  {
    id: 'A12', input: 'done 1', result: { command: 'done', data: completedFirst },
    calls: [['getTaskById', 1], ['updateTaskStatus', 1, 'completed']], tasksAfter: [completedFirst, second],
  },
  {
    id: 'A13', input: 'reopen 1', seed: [completedFirst, second], result: { command: 'reopen', data: first },
    calls: [['getTaskById', 1], ['updateTaskStatus', 1, 'pending']], tasksAfter: [first, second],
  },
  {
    id: 'A14', input: 'remove 2', result: { command: 'remove', data: { id: 2 } },
    calls: [['getTaskById', 2], ['deleteTask', 2]], tasksAfter: [first],
  },
  {
    id: 'A15', input: 'filter pending @high',
    seed: [first, second, taskDto(3, 'Completed high', { status: 'completed', priority: 'high' }), taskDto(4, 'Pending medium')],
    result: { command: 'filter', data: { tasks: [first], filters: { status: 'pending', priority: 'high' } } },
    calls: [['filterTasks', { status: 'pending', priority: 'high' }]],
  },
];

for (const { id, input, seed, result, calls, tasksAfter } of commandCases) {
  test(id + ' dispatches ' + input + ' and returns the service result', async () => {
    const fixture = taskLangFixture({ tasks: seed });
    const before = fixture.snapshot();
    const outcome = await executeCommand(input, fixture.execute);
    assert.deepEqual(outcome.result, result);
    assert.equal(outcome.error, undefined);
    assert.deepEqual(outcome.analysis.stages, passed);
    assert.deepEqual(outcome.analysis.semantic, { valid: true, errors: [] });
    assert.deepEqual(fixture.calls, calls);
    assert.deepEqual(fixture.snapshot(), { tasks: tasksAfter ?? before.tasks, sequence: before.sequence });
    assert.equal(fixture.clockCount(), 1);
  });
}

test('applies filter criteria in either order or alone and preserves empty results', async () => {
  const cases = [
    ['filter @high pending', { priority: 'high', status: 'pending' }, [first]],
    ['filter completed', { status: 'completed' }, [second]],
    ['filter @high', { priority: 'high' }, [first]],
    ['filter @low pending', { priority: 'low', status: 'pending' }, []],
  ];
  for (const [input, filters, tasks] of cases) {
    const fixture = taskLangFixture();
    const before = fixture.snapshot();
    const { result, analysis } = await executeCommand(input, fixture.execute);
    assert.deepEqual(result, { command: 'filter', data: { tasks, filters } });
    assert.deepEqual(analysis.ast.conditions.map(condition => condition.value), Object.values(filters));
    assert.deepEqual(fixture.calls, [['filterTasks', filters]]);
    assert.deepEqual(fixture.snapshot(), before);
  }
});

test('forwards both explicit clears and leaves omitted update fields intact', async () => {
  const fixture = taskLangFixture();
  const { result } = await executeCommand('edit 1 no tags no due', fixture.execute);
  assert.deepEqual(result, { command: 'edit', data: { ...first, tags: [], dueDate: null } });
  assert.deepEqual(fixture.calls, [['getTaskById', 1], ['updateTask', 1, { tags: [], dueDate: null }]]);
  const replacement = await executeCommand('edit 1 #New #NEW #other #new', fixture.execute);
  assert.deepEqual(replacement.result.data, { ...first, tags: ['new', 'other'], dueDate: null });
  assert.deepEqual(fixture.calls.at(-1), ['updateTask', 1, { tags: ['new', 'other'] }]);
  assert.equal(fixture.snapshot().sequence, 2);
});

test('delegates repeated completion and reopening to the idempotent status operation', async () => {
  const fixture = taskLangFixture();
  const before = fixture.snapshot();
  for (const [input, id, status, task] of [['done 2', 2, 'completed', second], ['reopen 1', 1, 'pending', first]]) {
    const { result, analysis } = await executeCommand(input, fixture.execute);
    assert.deepEqual(analysis.stages, passed);
    assert.deepEqual(result, { command: input.split(' ')[0], data: task });
    assert.deepEqual(fixture.calls.slice(-2), [['getTaskById', id], ['updateTaskStatus', id, status]]);
  }
  assert.deepEqual(fixture.snapshot(), before);
});

test('Analyze returns real artifacts and never dispatches service commands', async () => {
  const fixture = taskLangFixture();
  const before = fixture.snapshot();
  const outcome = await analyzeCommand('add "Task" in 3d', fixture.analyze);
  assert.deepEqual(outcome, {
    analysis: {
      stages: passed,
      tokens: [
        { type: 'ADD', value: 'add' }, { type: 'STRING', value: '"Task"' }, { type: 'IN', value: 'in' },
        { type: 'DURATION', value: '3d' }, { type: 'EOF', value: '<EOF>' },
      ],
      parseTree: '(program (command (addTask add "Task" (addModifier (deadline in 3d)))) <EOF>)',
      ast: { type: 'CreateTask', title: 'Task', modifiers: [{ type: 'RelativeDeadline', amount: 3, unit: 'd' }] },
      semantic: { valid: true, errors: [] },
    },
    result: null,
  });
  assert.deepEqual(fixture.calls, []);
  for (const input of ['list', 'filter pending']) {
    const read = await analyzeCommand(input, fixture.analyze);
    assert.deepEqual(read.analysis.stages, passed);
    assert.equal(read.result, null);
  }
  assert.deepEqual(fixture.calls, []);
  for (const input of ['show 1', 'edit 1 no due', 'done 1', 'reopen 1', 'remove 1']) {
    const idBased = await analyzeCommand(input, fixture.analyze);
    assert.deepEqual(idBased.analysis.stages, passed);
    assert.equal(idBased.result, null);
  }
  assert.deepEqual(fixture.calls, Array.from({ length: 5 }, () => ['getTaskById', 1]));
  assert.deepEqual(fixture.snapshot(), before);
});

test('Execute samples its own clock once and forwards the resolved deadline unchanged', async () => {
  const samples = ['2026-12-15T16:59:59.999Z', '2026-12-15T17:00:00.000Z'];
  const fixture = taskLangFixture({ clock: () => new Date(samples.shift()) });
  const input = 'edit 1 in 1d';
  const before = fixture.snapshot();
  const analyzed = await analyzeCommand(input, fixture.analyze);
  assert.equal(fixture.clockCount(), 1);
  assert.deepEqual(fixture.snapshot(), before);
  const executed = await executeCommand(input, fixture.execute);
  assert.equal(fixture.clockCount(), 2);
  assert.deepEqual(executed.analysis.ast, analyzed.analysis.ast);
  assert.deepEqual(executed.result, { command: 'edit', data: { ...first, dueDate: '2026-12-17' } });
  assert.deepEqual(fixture.calls, [
    ['getTaskById', 1], ['getTaskById', 1], ['updateTask', 1, { dueDate: '2026-12-17' }],
  ]);
});

test('Execute ignores prior artifacts and checks task existence again from submitted text', async () => {
  const fixture = taskLangFixture();
  const input = 'remove 1';
  const analyzed = await analyzeCommand(input, fixture.analyze);
  assert.deepEqual(analyzed.analysis.stages, passed);
  fixture.removeExternally(1);
  const afterDeletion = fixture.snapshot();
  const outcome = await executeCommand(input, { ...fixture.execute, analysis: analyzed.analysis });
  assert.deepEqual(outcome.analysis.semantic, { valid: false, errors: [{ code: 'SEM-04', message: 'Task not found' }] });
  assert.deepEqual(outcome.error, { code: 'SEMANTIC_ERROR', stage: 'semantic', message: 'Task not found' });
  assert.equal(outcome.result, null);
  assert.deepEqual(fixture.calls, [['getTaskById', 1], ['getTaskById', 1]]);
  assert.deepEqual(fixture.snapshot(), afterDeletion);

  const invalid = await executeCommand('list done 2', { ...fixture.execute, ast: analyzed.analysis.ast });
  assert.equal(invalid.error.code, 'SYNTAX_ERROR');
  assert.deepEqual(fixture.calls, [['getTaskById', 1], ['getTaskById', 1]]);
  assert.deepEqual(fixture.snapshot(), afterDeletion);
});

const lostTargets = [
  ['show 1', ['getTaskById', 1]],
  ['edit 1 no due', ['updateTask', 1, { dueDate: null }]],
  ['done 1', ['updateTaskStatus', 1, 'completed']],
  ['reopen 1', ['updateTaskStatus', 1, 'pending']],
  ['remove 1', ['deleteTask', 1]],
];

for (const [input, dispatch] of lostTargets) {
  test('reports a target lost after semantic validation for ' + input, async t => {
    const fixture = taskLangFixture();
    const read = fixture.taskService.getTaskById.bind(fixture.taskService);
    // The first read succeeds, then another request removes the task before dispatch.
    t.mock.method(fixture.taskService, 'getTaskById', async id => {
      const task = await read(id);
      if (task) fixture.removeExternally(id);
      return task;
    });
    const outcome = await executeCommand(input, fixture.execute);
    assert.deepEqual(outcome.analysis.stages, passed);
    assert.deepEqual(outcome.analysis.semantic, { valid: true, errors: [] });
    assert.deepEqual(outcome.error, { code: 'SEMANTIC_ERROR', stage: 'execution', message: 'Task not found' });
    assert.equal(outcome.result, null);
    assert.deepEqual(fixture.calls, [['getTaskById', 1], dispatch]);
    assert.deepEqual(fixture.snapshot(), { tasks: [second], sequence: 2 });
  });
}

test('a failed semantic lookup preserves earlier artifacts and leaves semantic unavailable', async t => {
  const fixture = taskLangFixture();
  const before = fixture.snapshot();
  const outage = new Error('Private storage details');
  const read = t.mock.method(fixture.taskService, 'getTaskById', async () => { throw outage; });
  const { analysis, error, result, cause } = await executeCommand('remove 1', fixture.execute);
  assert.deepEqual(analysis.stages, { ...passed, semantic: 'failed' });
  assert.deepEqual(analysis.tokens, [{ type: 'REMOVE', value: 'remove' }, { type: 'INTEGER', value: '1' }, { type: 'EOF', value: '<EOF>' }]);
  assert.equal(analysis.parseTree, '(program (command (removeTask remove 1)) <EOF>)');
  assert.deepEqual(analysis.ast, { type: 'DeleteTask', taskId: 1 });
  assert.equal(analysis.semantic, null);
  assert.deepEqual(error, { code: 'EXECUTION_ERROR', stage: 'semantic', message: 'An internal error occurred' });
  assert.equal(result, null);
  assert.ok(cause instanceof InfrastructureError);
  assert.equal(cause.cause, outage);
  assert.deepEqual(read.mock.calls.map(call => call.arguments), [[1]]);
  assert.deepEqual(fixture.calls, []);
  assert.deepEqual(fixture.snapshot(), before);
});

test('a dispatch outage preserves completed analysis and the original infrastructure error', async t => {
  const fixture = taskLangFixture();
  const before = fixture.snapshot();
  const outage = new InfrastructureError('Private write failure');
  const update = t.mock.method(fixture.taskService, 'updateTask', async () => { throw outage; });
  const { analysis, error, result, cause } = await executeCommand('edit 1 @low', fixture.execute);
  assert.deepEqual(analysis.stages, passed);
  assert.deepEqual(analysis.semantic, { valid: true, errors: [] });
  assert.deepEqual(error, { code: 'EXECUTION_ERROR', stage: 'execution', message: 'An internal error occurred' });
  assert.equal(result, null);
  assert.equal(cause, outage);
  assert.deepEqual(update.mock.calls.map(call => call.arguments), [[1, { priority: 'low' }]]);
  assert.deepEqual(fixture.calls, [['getTaskById', 1]]);
  assert.deepEqual(fixture.snapshot(), before);
});

test('an unexpected visitor failure preserves tokens and the successful parse tree', async t => {
  const fixture = taskLangFixture();
  const fault = new Error('Visitor failed');
  t.mock.method(ASTGeneration.prototype, 'visit', () => { throw fault; });
  const { analysis, error, result, cause } = await executeCommand('list', fixture.execute);
  assert.deepEqual(analysis, {
    stages: { lexical: 'passed', syntax: 'passed', ast: 'failed', semantic: 'skipped' },
    tokens: [{ type: 'LIST', value: 'list' }, { type: 'EOF', value: '<EOF>' }],
    parseTree: '(program (command (listTasks list)) <EOF>)', ast: null, semantic: null,
  });
  assert.deepEqual(error, { code: 'EXECUTION_ERROR', stage: 'ast', message: 'An internal error occurred' });
  assert.equal(result, null);
  assert.equal(cause.cause, fault);
  assert.deepEqual(fixture.calls, []);
});
