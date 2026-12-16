/** Verify SEM-01–SEM-14 and TaskLang normalization (docs/DSL_SPEC.md#semantic-rules). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeCommand, executeCommand } from '../../src/dsl/pipeline.js';
import { analyzeSemantics } from '../../src/dsl/SemanticAnalyzer.js';
import { requestTime, seedTasks, taskDto, taskLangFixture } from '../fixtures/tasklang.js';

const semanticCases = [
  ['D01', 'add ""', 'SEM-01'],
  ['D02', 'add "Task" @urgent', 'SEM-02'],
  ['D03', 'add "Task" in 0d', 'SEM-05'],
  ['D04', 'add "Task" due 2026-02-30', 'SEM-06'],
  ['D05', 'remove 999', 'SEM-04', [['getTaskById', 999]]],
  ['D06', 'done 0', 'SEM-03'],
  ['D07', 'add "Task" @high @low', 'SEM-07'],
  ['D08', 'add "Task" in 3d in 5d', 'SEM-08'],
  ['D09', 'edit 1 no tags #school', 'SEM-11'],
  ['D10', 'edit 1 no due in 3d', 'SEM-10'],
  ['D11', 'filter pending completed', 'SEM-13'],
  ['D12', 'filter @high @low', 'SEM-14'],
  ['D13', 'edit 1 "Title A" "Title B"', 'SEM-09'],
  ['D14', 'edit 1 no tags no tags', 'SEM-12'],
];

for (const [id, input, code, calls = []] of semanticCases) {
  test(id + ' rejects ' + input + ' with ' + code, async () => {
    const fixture = taskLangFixture();
    const before = fixture.snapshot();
    const { analysis, error, result } = await executeCommand(input, fixture.execute);
    assert.deepEqual(analysis.stages, { lexical: 'passed', syntax: 'passed', ast: 'passed', semantic: 'failed' });
    assert.deepEqual(analysis.tokens.at(-1), { type: 'EOF', value: '<EOF>' });
    assert.match(analysis.parseTree, /^\(program /);
    assert.equal(typeof analysis.ast.type, 'string');
    const message = analysis.semantic.errors[0].message;
    assert.ok(message.length > 0);
    assert.deepEqual(analysis.semantic, { valid: false, errors: [{ code, message }] });
    assert.deepEqual(error, { code: 'SEMANTIC_ERROR', stage: 'semantic', message });
    assert.equal(result, null);
    assert.deepEqual(fixture.calls, calls);
    assert.deepEqual(fixture.snapshot(), before);
  });
}

test('reports local issues in encounter order before any existence lookup', async () => {
  const fixture = taskLangFixture();
  const before = fixture.snapshot();
  const outcome = await executeCommand('edit 999 "" @HIGH @high no due in 0w no due #One no tags #Two', fixture.execute);
  assert.deepEqual(outcome.analysis.semantic.errors.map(issue => issue.code), [
    'SEM-01', 'SEM-02', 'SEM-07', 'SEM-10', 'SEM-05', 'SEM-12', 'SEM-11',
  ]);
  assert.equal(outcome.error.message, outcome.analysis.semantic.errors[0].message);
  assert.deepEqual(fixture.calls, []);
  assert.deepEqual(fixture.snapshot(), before);
});

test('rejects identical duplicate singletons and conflicts in either order', async () => {
  const cases = [
    ['add "Task" @high @high', 'SEM-07'],
    ['add "Task" in 1d in 1d', 'SEM-08'],
    ['add "Task" due 2026-12-26 in 1d', 'SEM-08'],
    ['edit 1 "Same" "Same"', 'SEM-09'],
    ['edit 1 due 2026-12-26 no due', 'SEM-10'],
    ['edit 1 #school no tags', 'SEM-11'],
    ['edit 1 no due no due', 'SEM-12'],
    ['filter pending pending', 'SEM-13'],
    ['filter @high @high', 'SEM-14'],
    ['filter @HIGH', 'SEM-02'],
  ];
  for (const [input, code] of cases) {
    const fixture = taskLangFixture();
    const before = fixture.snapshot();
    const result = await executeCommand(input, fixture.execute);
    assert.deepEqual(result.analysis.semantic.errors.map(issue => issue.code), [code], input);
    assert.equal(result.result, null);
    assert.deepEqual(fixture.calls, []);
    assert.deepEqual(fixture.snapshot(), before);
  }
});

test('trims titles and accepts 200 Unicode code points while rejecting 201', async () => {
  const fixture = taskLangFixture();
  const title = '😀'.repeat(200);
  const valid = await executeCommand('add " ' + title + ' "', fixture.execute);
  assert.equal(valid.analysis.ast.title, ' ' + title + ' ');
  assert.equal(valid.result.data.title, title);
  assert.deepEqual(fixture.calls, [['createTask', { title }]]);
  const before = fixture.snapshot();
  const invalid = await executeCommand('edit 1 " ' + title + '😀 "', fixture.execute);
  assert.equal(invalid.analysis.semantic.errors[0].code, 'SEM-01');
  assert.equal(invalid.result, null);
  assert.deepEqual(fixture.calls, [['createTask', { title }]]);
  assert.deepEqual(fixture.snapshot(), before);
});

test('accepts the final safe task ID and rejects unsafe IDs without lookup', async () => {
  const maxId = Number.MAX_SAFE_INTEGER;
  const finalTask = taskDto(maxId, 'Last safe ID');
  const fixture = taskLangFixture({ tasks: [...seedTasks(), finalTask] });
  const before = fixture.snapshot();
  const valid = await executeCommand('show 0009007199254740991', fixture.execute);
  assert.deepEqual(valid.analysis.ast, { type: 'ShowTask', taskId: maxId });
  assert.deepEqual(valid.result, { command: 'show', data: finalTask });
  const invalid = await executeCommand('remove 9007199254740992', fixture.execute);
  assert.equal(invalid.analysis.ast.taskId, '9007199254740992');
  assert.equal(invalid.analysis.semantic.errors[0].code, 'SEM-03');
  assert.deepEqual(fixture.calls, [['getTaskById', maxId], ['getTaskById', maxId]]);
  assert.deepEqual(fixture.snapshot(), before);
});

const dateCases = [
  ['in 36500d', '2126-11-21'],
  ['in 36501d', 'SEM-05'],
  ['in 5214w', '2126-11-19'],
  ['in 5215w', 'SEM-05'],
  ['in 0001w', '2026-12-22'],
  ['in 0009007199254740993d', 'SEM-05'],
  ['due 2024-02-29', '2024-02-29'],
  ['due 1900-02-29', 'SEM-06'],
  ['due 2000-02-29', '2000-02-29'],
  ['due 0000-01-01', 'SEM-06'],
  ['due 0001-01-01', '0001-01-01'],
  ['due 9999-12-31', '9999-12-31'],
];

for (const [deadline, expected] of dateCases) {
  test('validates calendar and duration boundary ' + deadline, async () => {
    const fixture = taskLangFixture();
    const before = fixture.snapshot();
    const outcome = await executeCommand('add "Task" ' + deadline, fixture.execute);
    if (expected.startsWith('SEM-')) {
      assert.equal(outcome.analysis.semantic.errors[0].code, expected);
      assert.equal(outcome.result, null);
      assert.deepEqual(fixture.calls, []);
      assert.deepEqual(fixture.snapshot(), before);
    } else {
      assert.equal(outcome.result.data.dueDate, expected);
      assert.deepEqual(fixture.calls, [['createTask', { title: 'Task', dueDate: expected }]]);
    }
  });
}

test('resolves calendar days across timezone midnight and checks resolved year boundaries', async () => {
  const cases = [
    ['2026-12-15T16:59:59.999Z', '2026-12-16'],
    ['2026-12-15T17:00:00.000Z', '2026-12-17'],
    ['2024-02-28T09:00:00.000Z', '2024-02-29'],
    ['0000-12-31T12:00:00.000Z', '0001-01-01'],
    ['9999-12-30T12:00:00.000Z', '9999-12-31'],
    ['9999-12-31T12:00:00.000Z', 'SEM-06'],
  ];
  for (const [instant, expected] of cases) {
    const fixture = taskLangFixture({ clock: () => new Date(instant) });
    const before = fixture.snapshot();
    const outcome = await executeCommand('edit 1 in 1d', fixture.execute);
    assert.deepEqual(outcome.analysis.ast.modifiers, [{ type: 'RelativeDeadline', amount: 1, unit: 'd' }]);
    if (expected === 'SEM-06') {
      assert.equal(outcome.analysis.semantic.errors[0].code, expected);
      assert.equal(outcome.result, null);
      assert.deepEqual(fixture.calls, []);
      assert.deepEqual(fixture.snapshot(), before);
    } else {
      assert.equal(outcome.result.data.dueDate, expected);
      assert.deepEqual(fixture.calls, [['getTaskById', 1], ['updateTask', 1, { dueDate: expected }]]);
    }
  }
});

test('normalizes a frozen raw AST without modifying its title, deadline, or ordered tags', async () => {
  const fixture = taskLangFixture();
  const modifiers = [
    { type: 'TagModifier', value: 'School' },
    { type: 'RelativeDeadline', amount: 1, unit: 'w' },
    { type: 'TagModifier', value: 'HOME' },
    { type: 'TagModifier', value: 'school' },
    { type: 'TagModifier', value: 'Home' },
  ];
  const ast = Object.freeze({
    type: 'CreateTask', title: ' Task ', modifiers: Object.freeze(modifiers.map(modifier => Object.freeze(modifier))),
  });
  const raw = structuredClone(ast);
  const result = await analyzeSemantics(ast, { ...fixture.analyze, now: new Date(requestTime) });
  assert.deepEqual(result, {
    valid: true, errors: [], command: { type: 'CreateTask', title: 'Task', dueDate: '2026-12-22', tags: ['school', 'home'] },
  });
  assert.deepEqual(ast, raw);
  assert.deepEqual(fixture.calls, []);
});

test('normalizes absolute dates, omitted fields, explicit clears, and ordered filter conditions', async () => {
  const cases = [
    ['edit 1 due 2024-02-29', { type: 'AbsoluteDeadline', value: '2024-02-29' }, { dueDate: '2024-02-29' }],
    ['edit 1 @low', { type: 'PriorityModifier', value: 'low' }, { priority: 'low' }],
    ['edit 1 no due no tags', { type: 'ClearDeadline' }, { dueDate: null, tags: [] }],
  ];
  for (const [input, rawModifier, fields] of cases) {
    const fixture = taskLangFixture();
    const { analysis } = await analyzeCommand(input, fixture.analyze);
    const before = structuredClone(analysis.ast);
    assert.deepEqual(before.modifiers[0], rawModifier);
    const observed = await analyzeSemantics(analysis.ast, { ...fixture.analyze, now: new Date(requestTime) });
    assert.deepEqual(observed, { valid: true, errors: [], command: { type: 'UpdateTask', taskId: 1, ...fields } });
    assert.deepEqual(analysis.ast, before);
  }
  const filter = await analyzeCommand('filter @high completed @HIGH', taskLangFixture().analyze);
  assert.deepEqual(filter.analysis.ast.conditions, [
    { type: 'PriorityCondition', value: 'high' },
    { type: 'StatusCondition', value: 'completed' },
    { type: 'PriorityCondition', value: 'HIGH' },
  ]);
  assert.deepEqual(filter.analysis.semantic.errors.map(issue => issue.code), ['SEM-14', 'SEM-02']);
});
