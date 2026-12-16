/** Dispatch validated TaskLang commands through Task Service (docs/DSL_SPEC.md#pipeline-and-interpretation). */
import { TaskNotFoundError } from '../utils/errors.js';

/** @typedef {ReturnType<typeof import('../services/taskService.js').createTaskService>} TaskService */
/**
 * The command and its API result payload, with applied criteria on filters.
 * @typedef {(
 *   {command: 'add' | 'show' | 'edit' | 'done' | 'reopen', data: object} |
 *   {command: 'list', data: object[]} |
 *   {command: 'remove', data: {id: number}} |
 *   {command: 'filter', data: {tasks: object[], filters: {status?: string, priority?: string}}}
 * )} CommandResult
 */

/** Require the actual service result because a target can disappear after lookup. */
function requireTask(result) {
  if (result === null) throw new TaskNotFoundError();
  return result;
}

/**
 * Execute one normalized command, with any writes performed by Task Service.
 * @param {import('./SemanticAnalyzer.js').NormalizedCommand} command Validated fields from this execution request.
 * @param {TaskService} taskService Bound shared task operations.
 * @returns {Promise<CommandResult>} Result from the actual service call.
 * @throws {TaskNotFoundError} When the dispatch target has disappeared since semantic analysis.
 * @throws {Error} If a service operation or internal dispatch fails.
 */
export async function runCommand(command, taskService) {
  const { type, ...fields } = command;
  switch (type) {
    case 'CreateTask':
      return { command: 'add', data: await taskService.createTask(fields) };
    case 'ListTasks':
      return { command: 'list', data: await taskService.getAllTasks() };
    case 'ShowTask':
      return { command: 'show', data: requireTask(await taskService.getTaskById(fields.taskId)) };
    case 'UpdateTask': {
      // Rest properties preserve supplied fields, including null and empty arrays for clears.
      const { taskId, ...patch } = fields;
      return { command: 'edit', data: requireTask(await taskService.updateTask(taskId, patch)) };
    }
    case 'CompleteTask':
      return { command: 'done', data: requireTask(await taskService.updateTaskStatus(fields.taskId, 'completed')) };
    case 'ReopenTask':
      return { command: 'reopen', data: requireTask(await taskService.updateTaskStatus(fields.taskId, 'pending')) };
    case 'DeleteTask':
      return { command: 'remove', data: requireTask(await taskService.deleteTask(fields.taskId)) };
    case 'FilterTasks':
      return { command: 'filter', data: { tasks: await taskService.filterTasks(fields), filters: fields } };
    default:
      throw new TypeError('Cannot dispatch an unknown TaskLang command');
  }
}
