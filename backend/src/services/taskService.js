/** Apply the shared task business rules for REST and TaskLang (docs/ARCHITECTURE.md and docs/API_SPEC.md). */
import { InfrastructureError, ValidationError } from '../utils/errors.js';
import { validatePriority, validateStatus, validateTaskFields, validateTaskId } from '../validators/taskValidator.js';

const filterValidators = { status: validateStatus, priority: validatePriority };

function validateCriteria(criteria) {
  if (criteria === null || typeof criteria !== 'object' ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(criteria))) {
    throw new ValidationError('filters', 'Task filters must be a plain object');
  }

  const normalized = {};
  for (const key of Reflect.ownKeys(criteria)) {
    if (!Object.hasOwn(filterValidators, key)) {
      throw new ValidationError('filters', 'Task filters include an unknown criterion');
    }
    normalized[key] = filterValidators[key](criteria[key]);
  }
  return normalized;
}

async function useStorage(operation, action) {
  try {
    return await action();
  } catch (error) {
    if (error instanceof InfrastructureError) throw error;
    throw new InfrastructureError(operation, { cause: error });
  }
}

/**
 * Define the seven shared task operations using explicit storage dependencies.
 * @param {{taskRepository: object, counterRepository: object}} dependencies Task repository and ID allocator.
 * @returns {object} Task operations. Validation precedes storage access, and missing task results are null.
 */
export function createTaskService({ taskRepository, counterRepository }) {
  /**
   * @param {number} id Public task ID.
   * @param {object} patch Nonempty editable fields.
   * @returns {Promise<object | null>} Updated task, or null if no task matched.
   * @throws {ValidationError|InfrastructureError} If the input or storage operation fails.
   */
  async function updateTask(id, patch) {
    const taskId = validateTaskId(id);
    const changes = validateTaskFields(patch, { partial: true });
    return useStorage('Task update failed', () => taskRepository.update(taskId, changes));
  }

  return {
    /**
     * @param {object} fields Task create input.
     * @returns {Promise<object>} Created DTO. Reserves an ID after validation.
     * @throws {ValidationError|InfrastructureError} If validation, allocation, or insertion fails.
     */
    async createTask(fields) {
      const validated = validateTaskFields(fields, { partial: false });
      const id = await useStorage('Task ID allocation failed', () => counterRepository.allocateId());
      return useStorage('Task insertion failed', () => taskRepository.insert({
        id, status: 'pending', priority: 'medium', dueDate: null, tags: [], ...validated,
      }));
    },

    /**
     * @returns {Promise<object[]>} Full ordered collection.
     * @throws {InfrastructureError} If the collection read fails.
     */
    async getAllTasks() {
      return useStorage('Task list read failed', () => taskRepository.list());
    },

    /**
     * @param {number} id Public task ID.
     * @returns {Promise<object | null>} Task, or null if absent.
     * @throws {ValidationError|InfrastructureError} If the ID or storage operation fails.
     */
    async getTaskById(id) {
      const taskId = validateTaskId(id);
      return useStorage('Task lookup failed', () => taskRepository.getById(taskId));
    },

    updateTask,

    /**
     * @param {number} id Public task ID.
     * @param {'pending' | 'completed'} status Requested status, including repeats.
     * @returns {Promise<object | null>} Updated task, or null if absent.
     * @throws {ValidationError|InfrastructureError} If the input or storage operation fails.
     */
    async updateTaskStatus(id, status) {
      return updateTask(id, { status });
    },

    /**
     * @param {number} id Public task ID.
     * @returns {Promise<{id: number} | null>} Removed public ID, or null if absent.
     * @throws {ValidationError|InfrastructureError} If the ID or storage operation fails.
     */
    async deleteTask(id) {
      const taskId = validateTaskId(id);
      return useStorage('Task deletion failed', () => taskRepository.delete(taskId));
    },

    /**
     * @param {{status?: string, priority?: string}} criteria Optional status and priority fields.
     * @returns {Promise<object[]>} Tasks matching all supplied criteria.
     * @throws {ValidationError|InfrastructureError} If the criteria or storage operation fails.
     */
    async filterTasks(criteria) {
      const filters = validateCriteria(criteria);
      return useStorage('Filtered task read failed', () => taskRepository.list(filters));
    },
  };
}
