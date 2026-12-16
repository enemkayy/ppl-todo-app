/** Validate task HTTP requests and return Task Service DTOs (docs/API_SPEC.md). */
import { TaskNotFoundError, ValidationError } from '../utils/errors.js';
import { validatePriority, validateStatus, validateTaskFields, validateTaskId } from '../validators/taskValidator.js';

const maxSafeDigits = String(Number.MAX_SAFE_INTEGER);
const filterValidators = { status: validateStatus, priority: validatePriority };

/** Check the decimal representation before converting an HTTP path ID. */
function parseTaskId(text) {
  if (!text || /[^0-9]/.test(text)) {
    throw new ValidationError('id', 'Task ID must contain only ASCII digits');
  }
  const digits = text.replace(/^0+/, '') || '0';
  if (digits.length > maxSafeDigits.length ||
      (digits.length === maxSafeDigits.length && digits > maxSafeDigits)) {
    throw new ValidationError('id', 'Task ID must be a positive safe integer');
  }
  return validateTaskId(Number(digits));
}

/** Validate every query pair, including repeated keys and bracket notation. */
function readTaskFilters(url) {
  const queryStart = url.indexOf('?');
  const filters = {};
  if (queryStart === -1) return filters;

  // Read the original pairs to avoid parser-specific nesting or parameter limits.
  for (const [key, value] of new URLSearchParams(url.slice(queryStart + 1))) {
    if (!Object.hasOwn(filterValidators, key) || Object.hasOwn(filters, key)) {
      throw new ValidationError('filters', 'Use at most one status and one priority filter');
    }
    filters[key] = filterValidators[key](value);
  }
  return filters;
}

/** Map an actual zero-match read or write to the shared missing-task error. */
function requireTask(result) {
  if (result === null) throw new TaskNotFoundError();
  return result;
}

/** @typedef {ReturnType<typeof import('../services/taskService.js').createTaskService>} TaskService */
/** @typedef {import('express').RequestHandler} RequestHandler */

/**
 * Bind the shared task operations to HTTP handlers. Express forwards failures to the error middleware.
 * @param {TaskService} taskService Shared Task Service instance.
 * @returns {{list: RequestHandler, get: RequestHandler, create: RequestHandler, patch: RequestHandler, remove: RequestHandler}}
 */
export function createTaskController(taskService) {
  return {
    /** Return the full collection or the complete set matching both supplied criteria. */
    async list(request, response) {
      const filters = readTaskFilters(request.originalUrl);
      const data = Object.keys(filters).length
        ? await taskService.filterTasks(filters)
        : await taskService.getAllTasks();
      response.json({ ok: true, data });
    },

    /** Read one task by public ID or report a missing target. */
    async get(request, response) {
      const data = requireTask(await taskService.getTaskById(parseTaskId(request.params.id)));
      response.json({ ok: true, data });
    },

    /** Validate submitted fields and let Task Service supply defaults and allocate the ID. */
    async create(request, response) {
      const fields = validateTaskFields(request.body, { partial: false });
      const data = await taskService.createTask(fields);
      response.status(201).json({ ok: true, data });
    },

    /** Apply one update, preserving explicit clears and every omitted field. */
    async patch(request, response) {
      const id = parseTaskId(request.params.id);
      const fields = validateTaskFields(request.body, { partial: true });
      const result = Object.hasOwn(fields, 'status') && Object.keys(fields).length === 1
        ? await taskService.updateTaskStatus(id, fields.status)
        : await taskService.updateTask(id, fields);
      response.json({ ok: true, data: requireTask(result) });
    },

    /** Delete by public ID and report whether the write matched a task. */
    async remove(request, response) {
      const data = requireTask(await taskService.deleteTask(parseTaskId(request.params.id)));
      response.json({ ok: true, data });
    },
  };
}
