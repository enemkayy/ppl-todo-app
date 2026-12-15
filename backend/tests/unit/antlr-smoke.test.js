/** Gate 1 assertions for the pinned runtime and approved grammar. See docs/verification/gate-1-antlr.md. */
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';

import antlr4 from 'antlr4';
import TaskDSLLexer from '../../src/dsl/generated/TaskDSLLexer.js';
import TaskDSLParser from '../../src/dsl/generated/TaskDSLParser.js';
import TaskDSLVisitor from '../../src/dsl/generated/TaskDSLVisitor.js';

class DiagnosticListener extends antlr4.error.ErrorListener {
  diagnostics = [];

  syntaxError(_recognizer, _offendingSymbol, line, column, message) {
    this.diagnostics.push({ message, line, column });
  }
}

class CommandRuleVisitor extends TaskDSLVisitor {
  visitProgram(context) {
    const command = context.command().getChild(0);
    return TaskDSLParser.ruleNames[command.ruleIndex];
  }
}

function tokenize(input) {
  const lexer = new TaskDSLLexer(antlr4.CharStreams.fromString(input));
  const listener = new DiagnosticListener();
  lexer.removeErrorListeners();
  lexer.addErrorListener(listener);
  const stream = new antlr4.CommonTokenStream(lexer);
  stream.fill();
  assert.equal(stream.tokens.at(-1).type, antlr4.Token.EOF);
  return { stream, diagnostics: listener.diagnostics };
}

function parse(stream) {
  const parser = new TaskDSLParser(stream);
  const listener = new DiagnosticListener();
  parser.removeErrorListeners();
  parser.addErrorListener(listener);

  const tree = parser.program();
  const serialized = tree.toStringTree(TaskDSLParser.ruleNames);
  const passed = listener.diagnostics.length === 0;
  const commandRule = passed ? new CommandRuleVisitor().visit(tree) : null;
  return { tree, serialized, passed, commandRule, diagnostics: listener.diagnostics };
}

test('native ESM loads generated modules and exact runtime, with generation metadata', (t) => {
  const manifest = JSON.parse(readFileSync(new URL(import.meta.resolve('antlr4/package.json')), 'utf8'));
  const project = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(manifest.version, '4.9.2');
  assert.equal(project.dependencies.antlr4, '4.9.2');
  assert.equal(project.type, 'module');
  assert.match(process.version, /^v24\./);
  const spec = readFileSync(new URL('../../../docs/DSL_SPEC.md', import.meta.url), 'utf8');
  const grammar = readFileSync(new URL('../../src/dsl/grammar/TaskDSL.g4', import.meta.url), 'utf8');
  const grammarBlocks = [...spec.matchAll(/^```antlr\r?\n([\s\S]*?)^```\r?$/gm)];
  assert.equal(grammarBlocks.length, 1);
  assert.equal(grammar.replace(/\r\n/g, '\n'), grammarBlocks[0][1].replace(/\r\n/g, '\n'));
  assert.ok(TaskDSLLexer.prototype instanceof antlr4.Lexer);
  assert.ok(TaskDSLParser.prototype instanceof antlr4.Parser);
  assert.ok(TaskDSLVisitor.prototype instanceof antlr4.tree.ParseTreeVisitor);
  for (const name of ['TaskDSLLexer.js', 'TaskDSLParser.js', 'TaskDSLVisitor.js']) {
    const source = readFileSync(new URL('../../src/dsl/generated/' + name, import.meta.url), 'utf8');
    assert.match(source, /^\/\/ Generated from TaskDSL\.g4 by ANTLR 4\.9\.2\r?\n/);
  }
  for (const name of ['TaskDSL.tokens', 'TaskDSLLexer.tokens', 'TaskDSL.interp', 'TaskDSLLexer.interp']) {
    assert.ok(statSync(new URL('../../src/dsl/generated/' + name, import.meta.url)).size > 0, name);
  }
  t.diagnostic(JSON.stringify({ node: process.version, platform: process.platform, arch: process.arch, runtime: manifest.version }));
});

const validCases = [
  {
    input: 'add "Study PPL" @high in 3d #school #ppl',
    types: ['ADD', 'STRING', 'PRIORITY', 'IN', 'DURATION', 'TAG', 'TAG'],
    values: ['add', '"Study PPL"', '@high', 'in', '3d', '#school', '#ppl'],
    rule: 'addTask',
  },
  { input: 'list', types: ['LIST'], values: ['list'], rule: 'listTasks' },
  {
    input: 'edit 1 no due',
    types: ['EDIT', 'INTEGER', 'NO', 'DUE'],
    values: ['edit', '1', 'no', 'due'],
    rule: 'editTask',
  },
  {
    input: 'filter pending @high',
    types: ['FILTER', 'PENDING', 'PRIORITY'],
    values: ['filter', 'pending', '@high'],
    rule: 'filterTasks',
  },
  {
    input: 'add "Ôn tập môn PPL"',
    types: ['ADD', 'STRING'],
    values: ['add', '"Ôn tập môn PPL"'],
    rule: 'addTask',
  },
];

for (const { input, types, values, rule } of validCases) {
  test('valid ' + input, (t) => {
    const { stream, diagnostics } = tokenize(input);
    assert.deepEqual(diagnostics, []);
    assert.deepEqual(stream.tokens.map((token) =>
      token.type === antlr4.Token.EOF ? 'EOF' : TaskDSLLexer.symbolicNames[token.type]),
    [...types, 'EOF']);
    assert.deepEqual(stream.tokens.map((token) => token.text), [...values, '<EOF>']);

    const result = parse(stream);
    assert.deepEqual(result.diagnostics, []);
    assert.equal(result.passed, true);
    assert.equal(result.tree.EOF().symbol, stream.tokens.at(-1));
    assert.equal(stream.LA(1), antlr4.Token.EOF);
    assert.ok(result.serialized.startsWith('(program (command (' + rule + ' '), result.serialized);
    assert.ok(result.serialized.endsWith(' <EOF>)'), result.serialized);
    assert.equal(result.commandRule, rule);
    t.diagnostic(JSON.stringify({ parseTree: result.serialized, visitor: result.commandRule }));
  });
}

for (const [input, column] of [['add "Task" $', 11], ['add "Task', 4]]) {
  test('lexical error ' + input, (t) => {
    const { diagnostics } = tokenize(input);
    assert.equal(diagnostics.length, 1);
    assert.equal(diagnostics[0].line, 1);
    assert.equal(diagnostics[0].column, column);
    assert.match(diagnostics[0].message, /^token recognition error/);
    t.diagnostic(JSON.stringify(diagnostics));
  });
}

const syntaxCases = [
  ['add', 3, /^missing STRING at '<EOF>'$/],
  ['remove @high', 7, /expecting INTEGER/],
  ['list done 1', 5, /expecting <EOF>/],
];

for (const [input, column, message] of syntaxCases) {
  test('syntax error ' + input, (t) => {
    const { stream, diagnostics } = tokenize(input);
    assert.deepEqual(diagnostics, []);

    const result = parse(stream);
    assert.equal(result.diagnostics.length, 1);
    assert.equal(result.diagnostics[0].line, 1);
    assert.equal(result.diagnostics[0].column, column);
    assert.match(result.diagnostics[0].message, message);
    assert.match(result.serialized, /^\(program /);
    assert.equal(result.passed, false);
    assert.equal(result.commandRule, null);
    t.diagnostic(JSON.stringify({ diagnostics: result.diagnostics, recoveredTree: result.serialized }));
  });
}
