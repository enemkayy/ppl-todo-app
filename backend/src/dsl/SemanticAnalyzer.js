/** Validate a raw TaskLang AST and normalize its fields (docs/DSL_SPEC.md#semantic-rules). */
import { resolveRelativeDate } from '../utils/dateUtils.js';
import { TaskNotFoundError, ValidationError } from '../utils/errors.js';
import { validateDueDate, validatePriority, validateStatus, validateTags, validateTaskId, validateTitle } from '../validators/taskValidator.js';

/** @typedef {{code: string, message: string}} SemanticIssue An ordered TaskLang rule violation. */
/** @typedef {{findTaskById: (id: number) => Promise<object | null>, now: Date, timezone: string}} SemanticContext */
/** @typedef {{title?: string, priority?: 'low' | 'medium' | 'high', dueDate?: string | null, tags?: string[]}} TaskFields */

/**
 * Validated fields for dispatch. Omitted fields stay absent and clears have explicit values.
 * @typedef {(
 *   ({type: 'CreateTask', title: string} & TaskFields) |
 *   {type: 'ListTasks'} |
 *   {type: 'ShowTask' | 'CompleteTask' | 'ReopenTask' | 'DeleteTask', taskId: number} |
 *   ({type: 'UpdateTask', taskId: number} & TaskFields) |
 *   {type: 'FilterTasks', status?: 'pending' | 'completed', priority?: 'low' | 'medium' | 'high'}
 * )} NormalizedCommand
 */

/** Record expected field errors while letting unexpected failures reach the pipeline. */
function validateField(errors, code, validate, message) {
  try {
    return validate();
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    errors.push({ code, message: message ?? error.publicMessage });
  }
}

/** Reject each repeated singleton at its position in the command. */
function checkSingleton(seen, key, errors, code, message) {
  if (seen.has(key)) errors.push({ code, message });
  seen.add(key);
}

/** Report a clear conflict once, when the second field kind first appears. */
function checkClearConflict(seen, key, other, errors, code, message) {
  if (!seen.has(key) && seen.has(other)) errors.push({ code, message });
}

/** Use the shared priority enum for both modifiers and filters. */
function normalizePriority(value, errors) {
  return validateField(errors, 'SEM-02', () => validatePriority(value), `Unsupported priority: ${value}`);
}

/** Resolve a deadline from the sampled request time or validate the literal date. */
function normalizeDeadline(modifier, { now, timezone }, errors) {
  if (modifier.type === 'AbsoluteDeadline') {
    return validateField(errors, 'SEM-06', () => validateDueDate(modifier.value));
  }

  // Unsafe decimal text stays unconverted. The calendar helper validates the day bound.
  const { amount, unit } = modifier;
  const days = Number.isSafeInteger(amount) ? amount * (unit === 'w' ? 7 : 1) : NaN;
  try {
    return resolveRelativeDate(now, timezone, days);
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    errors.push({ code: error.field === 'duration' ? 'SEM-05' : 'SEM-06', message: error.publicMessage });
  }
}

/** Normalize create or edit modifiers and report local issues in encounter order. */
function normalizeModifiers(modifiers, context, errors) {
  const fields = {};
  const seen = new Set();
  const tags = [];
  const dueConflict = 'A deadline cannot be supplied together with no due';
  const tagConflict = 'Tags cannot be supplied together with no tags';

  for (const modifier of modifiers) {
    switch (modifier.type) {
      case 'TitleModifier':
        checkSingleton(seen, 'title', errors, 'SEM-09', 'An edit can have only one title modifier');
        fields.title = validateField(errors, 'SEM-01', () => validateTitle(modifier.value));
        break;
      case 'PriorityModifier':
        checkSingleton(seen, 'priority', errors, 'SEM-07', 'A command can have only one priority modifier');
        fields.priority = normalizePriority(modifier.value, errors);
        break;
      case 'RelativeDeadline':
      case 'AbsoluteDeadline':
        checkClearConflict(seen, 'deadline', 'clearDeadline', errors, 'SEM-10', dueConflict);
        checkSingleton(seen, 'deadline', errors, 'SEM-08', 'A command can have only one supplied deadline');
        fields.dueDate = normalizeDeadline(modifier, context, errors);
        break;
      case 'ClearDeadline':
        checkClearConflict(seen, 'clearDeadline', 'deadline', errors, 'SEM-10', dueConflict);
        checkSingleton(seen, 'clearDeadline', errors, 'SEM-12', 'An edit can clear the deadline only once');
        fields.dueDate = null;
        break;
      case 'TagModifier':
        checkClearConflict(seen, 'tag', 'clearTags', errors, 'SEM-11', tagConflict);
        seen.add('tag');
        tags.push(modifier.value);
        break;
      case 'ClearTags':
        checkClearConflict(seen, 'clearTags', 'tag', errors, 'SEM-11', tagConflict);
        checkSingleton(seen, 'clearTags', errors, 'SEM-12', 'An edit can clear tags only once');
        fields.tags = [];
        break;
      default:
        throw new TypeError('Unexpected TaskLang modifier');
    }
  }
  // An omitted tag list stays absent. A clear sets an empty replacement list.
  if (tags.length > 0) fields.tags = validateTags(tags);
  return fields;
}

/** Validate filter conditions and collect the applied criteria. */
function normalizeConditions(conditions, errors) {
  const filters = {};
  const seen = new Set();
  for (const condition of conditions) {
    switch (condition.type) {
      case 'StatusCondition':
        checkSingleton(seen, 'status', errors, 'SEM-13', 'A filter can have only one status condition');
        filters.status = validateStatus(condition.value);
        break;
      case 'PriorityCondition':
        checkSingleton(seen, 'priority', errors, 'SEM-14', 'A filter can have only one priority condition');
        filters.priority = normalizePriority(condition.value, errors);
        break;
      default:
        throw new TypeError('Unexpected TaskLang filter condition');
    }
  }
  return filters;
}

/** Collect local issues before the analyzer can access storage. */
function normalizeCommand(ast, context, errors) {
  const { type } = ast;
  switch (type) {
    case 'CreateTask': {
      const title = validateField(errors, 'SEM-01', () => validateTitle(ast.title));
      return { type, title, ...normalizeModifiers(ast.modifiers, context, errors) };
    }
    case 'UpdateTask': {
      const taskId = validateField(errors, 'SEM-03', () => validateTaskId(ast.taskId));
      return { type, taskId, ...normalizeModifiers(ast.modifiers, context, errors) };
    }
    case 'ListTasks':
      return { type };
    case 'ShowTask':
    case 'CompleteTask':
    case 'ReopenTask':
    case 'DeleteTask':
      return { type, taskId: validateField(errors, 'SEM-03', () => validateTaskId(ast.taskId)) };
    case 'FilterTasks':
      return { type, ...normalizeConditions(ast.conditions, errors) };
    default:
      throw new TypeError('Unexpected TaskLang command');
  }
}

/**
 * Validate all local fields, then read existence for an ID-based command.
 * @param {import('./ASTGeneration.js').RawAst} ast Raw AST, retained unchanged.
 * @param {SemanticContext} context Read-only lookup, clock sample, and application timezone.
 * @returns {Promise<{valid: true, errors: [], command: NormalizedCommand} | {valid: false, errors: SemanticIssue[]}>}
 * @throws {Error} If the lookup or an internal dependency fails.
 */
export async function analyzeSemantics(ast, context) {
  const errors = [];
  const command = normalizeCommand(ast, context, errors);
  if (errors.length > 0) return { valid: false, errors };

  // Task Service returns null for an absent record and rejects on infrastructure failures.
  if ('taskId' in command && await context.findTaskById(command.taskId) === null) {
    return { valid: false, errors: [{ code: 'SEM-04', message: new TaskNotFoundError().publicMessage }] };
  }
  return { valid: true, errors: [], command };
}
