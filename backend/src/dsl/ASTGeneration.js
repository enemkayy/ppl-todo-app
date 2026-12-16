/** Build TaskLang's raw AST from a successful ANTLR parse (docs/DSL_SPEC.md#raw-ast-and-normalization). */
import TaskDSLVisitor from './generated/TaskDSLVisitor.js';
import { decodeTitle, parseIntegerLiteral } from './ASTUtils.js';

/**
 * Ordered source modifiers with decoded titles and unresolved deadlines.
 * @typedef {(
 *   {type: 'TitleModifier' | 'PriorityModifier' | 'TagModifier' | 'AbsoluteDeadline', value: string} |
 *   {type: 'RelativeDeadline', amount: number | string, unit: 'd' | 'w'} |
 *   {type: 'ClearDeadline' | 'ClearTags'}
 * )} RawModifier
 */

/**
 * Source commands and fields before semantic normalization.
 * @typedef {(
 *   {type: 'CreateTask', title: string, modifiers: RawModifier[]} |
 *   {type: 'ListTasks'} |
 *   {type: 'ShowTask' | 'CompleteTask' | 'ReopenTask' | 'DeleteTask', taskId: number | string} |
 *   {type: 'UpdateTask', taskId: number | string, modifiers: RawModifier[]} |
 *   {type: 'FilterTasks', conditions: {type: 'StatusCondition' | 'PriorityCondition', value: string}[]}
 * )} RawAst
 */

/** Read an ID from the INTEGER terminal of an ID-based command. */
function readTaskId(context) {
  return parseIntegerLiteral(context.INTEGER().getText());
}

/** Visit a diagnostic-free program and preserve its source-level structure. */
export class ASTGeneration extends TaskDSLVisitor {
  /**
   * Visit the command within the program root.
   * @param {ReturnType<import('./generated/TaskDSLParser.js').default['program']>} context Program parse tree.
   * @returns {RawAst} Command AST.
   */
  visitProgram(context) {
    return this.visit(context.command());
  }

  /** Dispatch to the matched command alternative. */
  visitCommand(context) {
    return this.visit(context.getChild(0));
  }

  /** Build the create node with its title and ordered modifiers. */
  visitAddTask(context) {
    return {
      type: 'CreateTask',
      title: decodeTitle(context.STRING().getText()),
      modifiers: this.visit(context.addModifier()),
    };
  }

  /** Build the list node. */
  visitListTasks() {
    return { type: 'ListTasks' };
  }

  /** Build the single-task read node. */
  visitShowTask(context) {
    return { type: 'ShowTask', taskId: readTaskId(context) };
  }

  /** Build the update node with its ID and ordered modifiers. */
  visitEditTask(context) {
    return { type: 'UpdateTask', taskId: readTaskId(context), modifiers: this.visit(context.editModifier()) };
  }

  /** Build the completion node. */
  visitCompleteTask(context) {
    return { type: 'CompleteTask', taskId: readTaskId(context) };
  }

  /** Build the reopening node. */
  visitReopenTask(context) {
    return { type: 'ReopenTask', taskId: readTaskId(context) };
  }

  /** Build the deletion node. */
  visitRemoveTask(context) {
    return { type: 'DeleteTask', taskId: readTaskId(context) };
  }

  /** Build the filter node with its conditions in source order. */
  visitFilterTasks(context) {
    return { type: 'FilterTasks', conditions: this.visit(context.filterCondition()) };
  }

  /** Build a priority, tag, or deadline modifier. */
  visitAddModifier(context) {
    if (context.PRIORITY()) {
      return { type: 'PriorityModifier', value: context.PRIORITY().getText().slice(1) };
    }
    if (context.TAG()) {
      return { type: 'TagModifier', value: context.TAG().getText().slice(1) };
    }
    return this.visit(context.deadline());
  }

  /** Build the edit-specific title and clear modifiers or reuse an add modifier. */
  visitEditModifier(context) {
    if (context.STRING()) {
      return { type: 'TitleModifier', value: decodeTitle(context.STRING().getText()) };
    }
    if (context.addModifier()) return this.visit(context.addModifier());
    return { type: context.TAGS() ? 'ClearTags' : 'ClearDeadline' };
  }

  /** Preserve a date literal or split a duration into its amount and unit. */
  visitDeadline(context) {
    if (context.DATE()) {
      return { type: 'AbsoluteDeadline', value: context.DATE().getText() };
    }
    const duration = context.DURATION().getText();
    return { type: 'RelativeDeadline', amount: parseIntegerLiteral(duration.slice(0, -1)), unit: duration.at(-1) };
  }

  /** Build a priority or status condition with the original value. */
  visitFilterCondition(context) {
    if (context.PRIORITY()) {
      return { type: 'PriorityCondition', value: context.PRIORITY().getText().slice(1) };
    }
    return { type: 'StatusCondition', value: context.getText() };
  }
}
