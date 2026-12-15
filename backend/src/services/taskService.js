/** Pending shared task business layer. See docs/ARCHITECTURE.md and docs/API_SPEC.md. */
import { ImplementationPendingError } from '../utils/errors.js';

/**
 * Define the shared task operations for HTTP and TaskLang callers.
 * @param {{taskRepository: object, counterRepository: object}} dependencies Proposed service dependencies.
 * @returns {object} Seven task operations. Each rejects until its business rules are implemented.
 */
export function createTaskService({ taskRepository, counterRepository }) {
  return {
    /**
     * @param {object} task Create fields.
     * @returns {Promise<object>} Created task DTO.
     * @throws {ImplementationPendingError} Until Gate 3 is implemented.
     */
    async createTask(task) {
      // TODO(Gate 3): Validate and normalize create fields before allocating an ID and inserting.
      throw new ImplementationPendingError('createTask');
    },

    /**
     * @returns {Promise<object[]>} All task DTOs.
     * @throws {ImplementationPendingError} Until Gate 3 is implemented.
     */
    async getAllTasks() {
      // TODO(Gate 3): Read the full collection through the task repository.
      throw new ImplementationPendingError('getAllTasks');
    },

    /**
     * @param {number} id Public task ID.
     * @returns {Promise<object | null>} Task or null if absent.
     * @throws {ImplementationPendingError} Until Gate 3 is implemented.
     */
    async getTaskById(id) {
      // TODO(Gate 3): Validate the ID and resolve a read-only lookup.
      throw new ImplementationPendingError('getTaskById');
    },

    /**
     * @param {number} id Public task ID.
     * @param {object} patch Nonempty changes.
     * @returns {Promise<object | null>} Updated task or null if absent.
     * @throws {ImplementationPendingError} Until Gate 3 is implemented.
     */
    async updateTask(id, patch) {
      // TODO(Gate 3): Apply all supplied fields in one write and preserve omitted fields.
      throw new ImplementationPendingError('updateTask');
    },

    /**
     * @param {number} id Public task ID.
     * @param {'pending' | 'completed'} status Requested status.
     * @returns {Promise<object | null>} Task with updated status or null if absent.
     * @throws {ImplementationPendingError} Until Gate 3 is implemented.
     */
    async updateTaskStatus(id, status) {
      // TODO(Gate 3): Reuse the update rules and support repeated completion and reopening.
      throw new ImplementationPendingError('updateTaskStatus');
    },

    /**
     * @param {number} id Public task ID.
     * @returns {Promise<{id: number} | null>} Removed ID or null if absent.
     * @throws {ImplementationPendingError} Until Gate 3 is implemented.
     */
    async deleteTask(id) {
      // TODO(Gate 3): Report the actual delete outcome and preserve the counter.
      throw new ImplementationPendingError('deleteTask');
    },

    /**
     * @param {{status?: string, priority?: string}} criteria Approved filter fields.
     * @returns {Promise<object[]>} Tasks matching all supplied criteria.
     * @throws {ImplementationPendingError} Until Gate 3 is implemented.
     */
    async filterTasks(criteria) {
      // TODO(Gate 3): Validate conditions and apply an AND query when both are present.
      throw new ImplementationPendingError('filterTasks');
    },
  };
}
