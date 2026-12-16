/** Validate and normalize shared task fields (docs/API_SPEC.md#task-dto-and-requests, docs/DSL_SPEC.md#semantic-rules). */
import { validateCalendarDate } from '../utils/dateUtils.js';
import { ValidationError } from '../utils/errors.js';

/**
 * @param {unknown} title Candidate task title.
 * @returns {string} Trimmed title after validation.
 * @throws {ValidationError} If the trimmed title is outside 1–200 Unicode code points or the input is not a string.
 */
export function validateTitle(title) {
  if (typeof title === 'string') {
    const trimmed = title.trim();
    const length = [...trimmed].length;
    if (length >= 1 && length <= 200) {
      return trimmed;
    }
  }
  throw new ValidationError('title', 'Title must be a string with 1 to 200 Unicode code points after trimming');
}

/**
 * @param {unknown} id Candidate numeric public task ID after transport parsing.
 * @returns {number} Positive safe-integer task ID.
 * @throws {ValidationError} If the input is not a positive safe integer.
 */
export function validateTaskId(id) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ValidationError('id', 'Task ID must be a positive safe integer');
  }
  return id;
}

/**
 * @param {unknown} status Candidate task status.
 * @returns {'pending' | 'completed'} Validated status.
 * @throws {ValidationError} If the input is outside the status enum.
 */
export function validateStatus(status) {
  if (status !== 'pending' && status !== 'completed') {
    throw new ValidationError('status', 'Status must be pending or completed');
  }
  return status;
}

/**
 * @param {unknown} priority Candidate task priority.
 * @returns {'low' | 'medium' | 'high'} Validated priority.
 * @throws {ValidationError} If the input is outside the priority enum.
 */
export function validatePriority(priority) {
  if (priority !== 'low' && priority !== 'medium' && priority !== 'high') {
    throw new ValidationError('priority', 'Priority must be low, medium, or high');
  }
  return priority;
}

/**
 * @param {unknown} dueDate Candidate deadline or explicit clear.
 * @returns {string | null} Validated date or explicit clear.
 * @throws {ValidationError} If the input is neither a valid calendar date nor null.
 */
export function validateDueDate(dueDate) {
  return dueDate === null ? null : validateCalendarDate(dueDate);
}

/**
 * @param {unknown} tags Candidate array of bare tag bodies.
 * @returns {string[]} Lowercase tags in first-occurrence order.
 * @throws {ValidationError} If the input is not an array of valid tag bodies.
 */
export function validateTags(tags) {
  if (!Array.isArray(tags)) {
    throw new ValidationError('tags', 'Tags must be an array of bare tag bodies');
  }

  const normalized = new Set();
  for (const tag of tags) {
    if (typeof tag !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(tag)) {
      throw new ValidationError('tags', 'Each tag must start with an ASCII letter and contain only letters, digits, underscores, or hyphens');
    }
    normalized.add(tag.toLowerCase());
  }
  return [...normalized];
}

const fieldValidators = {
  title: validateTitle,
  priority: validatePriority,
  status: validateStatus,
  dueDate: validateDueDate,
  tags: validateTags,
};

/**
 * @param {unknown} fields Plain object of create or patch fields.
 * @param {{partial: boolean}} options Whether to validate a patch instead of a create.
 * @returns {object} New object with only validated submitted fields. The service supplies create defaults.
 * @throws {ValidationError} If the fields or write shape are invalid.
 * @throws {TypeError} If the caller omits a boolean partial option.
 */
export function validateTaskFields(fields, { partial }) {
  if (typeof partial !== 'boolean') {
    throw new TypeError('partial must be a boolean');
  }
  if (fields === null || typeof fields !== 'object') {
    throw new ValidationError('task', 'Task fields must be a plain object');
  }
  const prototype = Object.getPrototypeOf(fields);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new ValidationError('task', 'Task fields must be a plain object');
  }

  const keys = Reflect.ownKeys(fields);
  if (partial && keys.length === 0) {
    throw new ValidationError('task', 'Task patch must include at least one field');
  }
  if (!partial && !Object.hasOwn(fields, 'title')) {
    throw new ValidationError('title', 'Task creation requires a title');
  }

  const normalized = {};
  for (const key of keys) {
    if (!Object.hasOwn(fieldValidators, key) || (!partial && key === 'status')) {
      throw new ValidationError('task', 'Task fields include an unknown or server-managed field');
    }
    normalized[key] = fieldValidators[key](fields[key]);
  }
  return normalized;
}
