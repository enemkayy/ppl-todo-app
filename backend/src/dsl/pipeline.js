/** Orchestrate TaskLang analysis and execution (docs/DSL_SPEC.md#pipeline-and-interpretation, docs/API_SPEC.md). */
import antlr4 from 'antlr4';
import TaskDSLLexer from './generated/TaskDSLLexer.js';
import TaskDSLParser from './generated/TaskDSLParser.js';
import { ASTGeneration } from './ASTGeneration.js';
import { runCommand } from './CodeRunner.js';
import { ErrorListener } from './ErrorListener.js';
import { analyzeSemantics } from './SemanticAnalyzer.js';
import { InfrastructureError, TaskNotFoundError } from '../utils/errors.js';

/** @typedef {'lexical' | 'syntax' | 'ast' | 'semantic'} Stage */
/** @typedef {'passed' | 'failed' | 'skipped'} StageStatus */
/** @typedef {import('./ErrorListener.js').Diagnostic} Diagnostic */
/** @typedef {import('./CodeRunner.js').CommandResult} CommandResult */

/**
 * Actual artifacts available at the end of a request.
 * @typedef {object} Analysis
 * @property {Record<Stage, StageStatus>} stages Status of each analysis stage.
 * @property {{type: string, value: string}[]} tokens Tokens through EOF once filled.
 * @property {string | null} parseTree Serialized ANTLR tree, including recovery when available.
 * @property {import('./ASTGeneration.js').RawAst | null} ast Raw AST from a successful parse.
 * @property {{valid: boolean, errors: import('./SemanticAnalyzer.js').SemanticIssue[]} | null} semantic Completed validation.
 */

/** @typedef {{clock: () => Date, timezone: string, findTaskById: (id: number) => Promise<object | null>}} AnalyzeContext */
/** @typedef {{clock: () => Date, timezone: string, taskService: import('./CodeRunner.js').TaskService}} ExecuteContext */

/**
 * Pipeline result for the REST boundary. An infrastructure cause is internal for logging.
 * @typedef {(
 *   {analysis: Analysis, result: CommandResult | null} |
 *   {analysis: Analysis, result: null, error: {
 *     code: 'LEXICAL_ERROR' | 'SYNTAX_ERROR' | 'SEMANTIC_ERROR' | 'EXECUTION_ERROR',
 *     stage: Stage | 'execution', message: string, diagnostics?: Diagnostic[]
 *   }, cause?: InfrastructureError}
 * )} PipelineOutcome
 */

/** Replace ANTLR's console listener with a collector local to the stage. */
function collectDiagnostics(recognizer) {
  const listener = new ErrorListener();
  recognizer.removeErrorListeners();
  recognizer.addErrorListener(listener);
  return listener.diagnostics;
}

/** Attach the safe failure and leave downstream analysis stages skipped. */
function failure(analysis, stage, code, message, diagnostics) {
  // Dispatch failures retain all completed analysis stages.
  if (stage !== 'execution') analysis.stages[stage] = 'failed';
  const error = { code, stage, message };
  if (diagnostics) error.diagnostics = diagnostics;
  return { analysis, result: null, error };
}

/** Preserve the infrastructure cause for logs and expose only its safe message. */
function infrastructureFailure(analysis, stage, error) {
  const cause = error instanceof InfrastructureError
    ? error
    : new InfrastructureError(`TaskLang ${stage} failed`, { cause: error });
  return { ...failure(analysis, stage, 'EXECUTION_ERROR', cause.publicMessage), cause };
}

/** Run the four analysis stages, exposing the normalized command only to Execute. */
async function analyzeInput(command, { findTaskById, clock, timezone }) {
  const analysis = {
    stages: { lexical: 'skipped', syntax: 'skipped', ast: 'skipped', semantic: 'skipped' },
    tokens: [], parseTree: null, ast: null, semantic: null,
  };
  let stage = 'lexical';
  try {
    const now = clock();
    const lexer = new TaskDSLLexer(antlr4.CharStreams.fromString(command));
    const lexicalDiagnostics = collectDiagnostics(lexer);
    const stream = new antlr4.CommonTokenStream(lexer);
    // Fill first so tokens and diagnostics from the whole input survive a lexical error.
    stream.fill();
    analysis.tokens = stream.tokens.map(token => ({
      type: token.type === antlr4.Token.EOF ? 'EOF' : TaskDSLLexer.symbolicNames[token.type],
      value: token.text,
    }));
    if (lexicalDiagnostics.length > 0) {
      return { outcome: failure(analysis, stage, 'LEXICAL_ERROR', lexicalDiagnostics[0].message, lexicalDiagnostics) };
    }
    analysis.stages.lexical = 'passed';

    stage = 'syntax';
    const parser = new TaskDSLParser(stream);
    const syntaxDiagnostics = collectDiagnostics(parser);
    const tree = parser.program();
    // ANTLR may recover a tree even when it reports failed syntax.
    if (tree) analysis.parseTree = tree.toStringTree(TaskDSLParser.ruleNames);
    if (syntaxDiagnostics.length > 0) {
      return { outcome: failure(analysis, stage, 'SYNTAX_ERROR', syntaxDiagnostics[0].message, syntaxDiagnostics) };
    }
    analysis.stages.syntax = 'passed';

    stage = 'ast';
    analysis.ast = new ASTGeneration().visit(tree);
    analysis.stages.ast = 'passed';

    stage = 'semantic';
    const semantics = await analyzeSemantics(analysis.ast, { findTaskById, now, timezone });
    const { valid, errors } = semantics;
    analysis.semantic = { valid, errors };
    if (!valid) {
      return { outcome: failure(analysis, stage, 'SEMANTIC_ERROR', errors[0].message) };
    }
    analysis.stages.semantic = 'passed';
    return { outcome: { analysis, result: null }, normalizedCommand: semantics.command };
  } catch (error) {
    return { outcome: infrastructureFailure(analysis, stage, error) };
  }
}

/**
 * Analyze raw TaskLang using only a read-only task lookup and one clock sample.
 * @param {string} command Raw, transport-validated TaskLang input.
 * @param {AnalyzeContext} context Read-only lookup, clock, and application timezone.
 * @returns {Promise<PipelineOutcome>} Available artifacts and a null result, with failure details if applicable.
 */
export async function analyzeCommand(command, context) {
  const { outcome } = await analyzeInput(command, context);
  return outcome;
}

/**
 * Analyze fresh input against current data and dispatch after all stages pass.
 * @param {string} command Raw, transport-validated TaskLang input.
 * @param {ExecuteContext} context Shared task operations, clock, and application timezone.
 * @returns {Promise<PipelineOutcome>} Available artifacts and the execution result or failure details.
 */
export async function executeCommand(command, { taskService, clock, timezone }) {
  const { outcome, normalizedCommand } = await analyzeInput(command, {
    findTaskById: id => taskService.getTaskById(id), clock, timezone,
  });
  if ('error' in outcome) return outcome;

  try {
    return { analysis: outcome.analysis, result: await runCommand(normalizedCommand, taskService) };
  } catch (error) {
    if (error instanceof TaskNotFoundError) {
      return failure(outcome.analysis, 'execution', 'SEMANTIC_ERROR', error.publicMessage);
    }
    return infrastructureFailure(outcome.analysis, 'execution', error);
  }
}
