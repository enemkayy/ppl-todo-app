/** Verify TaskLang lexical and syntax gating and raw AST construction (docs/DSL_SPEC.md). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeCommand, executeCommand } from '../../src/dsl/pipeline.js';
import { taskLangFixture } from '../fixtures/tasklang.js';

const eof = { type: 'EOF', value: '<EOF>' };
const add = { type: 'ADD', value: 'add' };
const title = { type: 'STRING', value: '"Task"' };

const lexicalCases = [
  ['B01', 'add "Task" $', 11, '$', [add, title]],
  ['B02', 'add "Task', 4, '"Task', [add]],
  ['B03', 'add "Task" @', 11, '@', [add, title]],
  ['B04', 'add "Task" #', 11, '#', [add, title]],
  ['B05', 'add "Task";', 10, ';', [add, title]],
];

for (const [id, input, column, unrecognized, tokens] of lexicalCases) {
  test(id + ' collects lexical diagnostics and skips syntax for ' + input, async () => {
    const fixture = taskLangFixture();
    const before = fixture.snapshot();
    const outcome = await executeCommand(input, fixture.execute);
    const message = "token recognition error at: '" + unrecognized + "'";
    assert.deepEqual(outcome, {
      analysis: {
        stages: { lexical: 'failed', syntax: 'skipped', ast: 'skipped', semantic: 'skipped' },
        tokens: [...tokens, eof], parseTree: null, ast: null, semantic: null,
      },
      error: { code: 'LEXICAL_ERROR', stage: 'lexical', message, diagnostics: [{ message, line: 1, column }] },
      result: null,
    });
    assert.deepEqual(fixture.calls, []);
    assert.deepEqual(fixture.snapshot(), before);
    assert.equal(fixture.clockCount(), 1);
  });
}

const syntaxCases = [
  ['C01', 'add', 3, "missing STRING at '<EOF>'", '(program (command (addTask add <missing undefined>)) <EOF>)'],
  ['C02', 'remove', 6, "missing INTEGER at '<EOF>'", '(program (command (removeTask remove <missing undefined>)) <EOF>)'],
  ['C03', 'remove @high', 7, "mismatched input '@high' expecting INTEGER", '(program (command (removeTask remove @high)) <EOF>)'],
  ['C04', 'edit 1', 6, /expecting .*STRING/, '(program (command (editTask edit 1)) <EOF>)'],
  ['C05', 'filter', 6, /expecting .*'pending'.*PRIORITY/, '(program (command (filterTasks filter)) <EOF>)'],
  ['C06', 'add "Task" in', 13, "missing DURATION at '<EOF>'", '(program (command (addTask add "Task" (addModifier (deadline in <missing undefined>)))) <EOF>)'],
  ['C07', 'list done 1', 5, "mismatched input 'done' expecting <EOF>", '(program (command (listTasks list)) done 1)'],
  ['C08', 'ADD "Task"', 0, /mismatched input 'ADD' expecting/, '(program (command ADD "Task") <EOF>)'],
];

for (const [id, input, column, expectedMessage, parseTree] of syntaxCases) {
  test(id + ' preserves the recovered tree and skips AST for ' + input, async () => {
    const fixture = taskLangFixture();
    const before = fixture.snapshot();
    const { analysis, error, result } = await executeCommand(input, fixture.execute);
    assert.deepEqual(analysis.stages, { lexical: 'passed', syntax: 'failed', ast: 'skipped', semantic: 'skipped' });
    assert.equal(analysis.parseTree, parseTree);
    assert.equal(analysis.ast, null);
    assert.equal(analysis.semantic, null);
    assert.deepEqual(analysis.tokens.at(-1), eof);
    const message = error.message;
    if (typeof expectedMessage === 'string') assert.equal(message, expectedMessage);
    else assert.match(message, expectedMessage);
    assert.deepEqual(error, {
      code: 'SYNTAX_ERROR', stage: 'syntax', message, diagnostics: [{ message, line: 1, column }],
    });
    assert.equal(result, null);
    assert.deepEqual(fixture.calls, []);
    assert.deepEqual(fixture.snapshot(), before);
  });
}

test('fills the stream after multiple lexical errors and preserves their order and original positions', async () => {
  const fixture = taskLangFixture();
  const { analysis, error } = await analyzeCommand('list\r\n  $ done 1', fixture.analyze);
  assert.deepEqual(error.diagnostics, [
    { message: "token recognition error at: '\r'", line: 1, column: 4 },
    { message: "token recognition error at: '\n'", line: 1, column: 5 },
    { message: "token recognition error at: '$'", line: 2, column: 2 },
  ]);
  assert.equal(error.message, error.diagnostics[0].message);
  assert.deepEqual(analysis.tokens, [
    { type: 'LIST', value: 'list' }, { type: 'DONE', value: 'done' }, { type: 'INTEGER', value: '1' }, eof,
  ]);
  assert.equal(analysis.parseTree, null);
});

test('keeps multiple syntax diagnostics in parser order after recovery', async () => {
  const fixture = taskLangFixture();
  const before = fixture.snapshot();
  const { error, analysis, result } = await executeCommand('edit 1 due no tags in', fixture.execute);
  assert.deepEqual(error.diagnostics, [
    { message: "missing DATE at 'no'", line: 1, column: 11 },
    { message: "missing DURATION at '<EOF>'", line: 1, column: 21 },
  ]);
  assert.equal(error.message, error.diagnostics[0].message);
  assert.deepEqual(analysis.stages, { lexical: 'passed', syntax: 'failed', ast: 'skipped', semantic: 'skipped' });
  assert.match(analysis.parseTree, /\(editModifier no tags\)/);
  assert.equal(analysis.ast, null);
  assert.equal(result, null);
  assert.deepEqual(fixture.calls, []);
  assert.deepEqual(fixture.snapshot(), before);
});

test('rejects raw CR and LF inside titles and at input boundaries', async () => {
  for (const [input, column] of [['add "before\rafter"', 4], ['add "before\nafter"', 4], ['\rlist', 0], ['list\n', 4]]) {
    const { error, analysis } = await analyzeCommand(input, taskLangFixture().analyze);
    assert.equal(error.code, 'LEXICAL_ERROR', input);
    assert.deepEqual([error.diagnostics[0].line, error.diagnostics[0].column], [1, column]);
    assert.deepEqual(analysis.tokens.at(-1), eof);
    assert.equal(analysis.stages.syntax, 'skipped');
  }
});

test('accepts token adjacency, whitespace, and semicolons inside titles and consumes EOF', async () => {
  const { analysis, error } = await analyzeCommand('\tadd "A;B" @high#School\t', taskLangFixture().analyze);
  assert.equal(error, undefined);
  assert.deepEqual(analysis.tokens, [
    add, { type: 'STRING', value: '"A;B"' }, { type: 'PRIORITY', value: '@high' },
    { type: 'TAG', value: '#School' }, eof,
  ]);
  assert.equal(analysis.parseTree, '(program (command (addTask add "A;B" (addModifier @high) (addModifier #School))) <EOF>)');
  assert.deepEqual(analysis.ast, {
    type: 'CreateTask', title: 'A;B',
    modifiers: [{ type: 'PriorityModifier', value: 'high' }, { type: 'TagModifier', value: 'School' }],
  });
});

test('lexes longest matches and reports empty input or recognized trailing tokens as syntax failures', async () => {
  const cases = [
    ['', [eof]],
    [' \t', [eof]],
    ['ADD "Task"', [{ type: 'IDENTIFIER', value: 'ADD' }, title, eof]],
    ['listx', [{ type: 'IDENTIFIER', value: 'listx' }, eof]],
    ['remove 1d', [{ type: 'REMOVE', value: 'remove' }, { type: 'DURATION', value: '1d' }, eof]],
  ];
  for (const [input, tokens] of cases) {
    const outcome = await analyzeCommand(input, taskLangFixture().analyze);
    assert.equal(outcome.error.code, 'SYNTAX_ERROR', input);
    assert.deepEqual(outcome.analysis.tokens, tokens);
    assert.equal(outcome.analysis.ast, null);
  }
});

test('decodes supported escapes and keeps modifier order, duplicates, case, and deadline expressions', async () => {
  const input = 'edit 0001 " A \\"quote\\" and \\\\ path " #School in 03d @HIGH due 2026-12-26 #School no due no tags';
  const { analysis } = await analyzeCommand(input, taskLangFixture().analyze);
  assert.deepEqual(analysis.ast, {
    type: 'UpdateTask', taskId: 1,
    modifiers: [
      { type: 'TitleModifier', value: ' A "quote" and \\ path ' },
      { type: 'TagModifier', value: 'School' },
      { type: 'RelativeDeadline', amount: 3, unit: 'd' },
      { type: 'PriorityModifier', value: 'HIGH' },
      { type: 'AbsoluteDeadline', value: '2026-12-26' },
      { type: 'TagModifier', value: 'School' },
      { type: 'ClearDeadline' },
      { type: 'ClearTags' },
    ],
  });
  const invalid = await analyzeCommand('add "bad\\n"', taskLangFixture().analyze);
  assert.equal(invalid.error.code, 'LEXICAL_ERROR');
  assert.equal(invalid.analysis.ast, null);
});

test('retains original unsafe numeric digits and converts safely representable literals with leading zeros', async () => {
  const fixture = taskLangFixture();
  const oversized = '0009007199254740993';
  const { analysis } = await analyzeCommand('edit ' + oversized + ' in ' + oversized + 'w', fixture.analyze);
  assert.deepEqual(analysis.ast, {
    type: 'UpdateTask', taskId: oversized,
    modifiers: [{ type: 'RelativeDeadline', amount: oversized, unit: 'w' }],
  });
  const zeros = '0'.repeat(100);
  const safe = await analyzeCommand('edit ' + zeros + '1 in ' + zeros + '1d', fixture.analyze);
  assert.deepEqual(safe.analysis.ast, {
    type: 'UpdateTask', taskId: 1,
    modifiers: [{ type: 'RelativeDeadline', amount: 1, unit: 'd' }],
  });
  assert.deepEqual(fixture.calls, [['getTaskById', 1]]);
});
