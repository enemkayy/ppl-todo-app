/** Isolate task queries, atomic writes, and DTO conversion (docs/ARCHITECTURE.md#storage-and-concurrency). */
import { InfrastructureError } from "../utils/errors.js";

/**
 * @typedef {object} Task
 * @property {number} id Public numeric ID.
 * @property {string} title Trimmed task title.
 * @property {'pending' | 'completed'} status Current task status.
 * @property {'low' | 'medium' | 'high'} priority Task priority.
 * @property {string | null} dueDate Gregorian calendar deadline or null.
 * @property {string[]} tags Normalized task tags.
 * @property {string} createdAt UTC ISO creation timestamp.
 * @property {string} updatedAt UTC ISO update timestamp.
 */

/**
 * @param {object} task Stored document or lean query result.
 * @returns {Task} Public DTO.
 */
// Convert a stored task to a public DTO.
// The purpose of this function is to isolate the repository from any changes in the storage schema, and to ensure that the DTO is always in the expected format.
function toTaskDto(task) {
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    tags: [...task.tags],
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

async function hasUniqueIdIndex(taskModel) {
  try {
    const indexes = await taskModel.listIndexes();
    return indexes.some(
      (index) =>
        index.unique === true &&
        index.key.id === 1 &&
        Object.keys(index.key).length === 1 &&
        !index.sparse &&
        !index.partialFilterExpression,
    );
  } catch (error) {
    if (error.code === 26) return false; // MongoDB NamespaceNotFound on a new database.
    throw error;
  }
}

/**
 * @param {import('mongoose').Model} taskModel Task model bound to the active connection.
 * @returns {object} Task read, write, and storage readiness operations.
 */
export function createTaskRepository(taskModel) {
  return {
    /**
     * Establish and verify an unconditional unique index on the public task ID.
     * @throws {InfrastructureError} If the required index is unavailable after creation.
     */
    async ensureIdIndex() {
      if (await hasUniqueIdIndex(taskModel)) return;
      await taskModel.createIndexes();
      if (!(await hasUniqueIdIndex(taskModel))) {
        throw new InfrastructureError(
          "Required unique task ID index is unavailable",
        );
      }
    },

    /** @returns {Promise<number | null>} Highest public ID, or null for an empty collection. */
    async getMaxId() {
      const task = await taskModel
        .findOne()
        .sort({ id: -1 })
        .select("id -_id")
        .read("primary")
        .lean();
      return task === null ? null : task.id;
    },

    /**
     * @param {{status?: string, priority?: string}} [criteria] Validated equalities combined with AND.
     * @returns {Promise<Task[]>} All matching DTOs in ascending public ID order.
     */
    async list(criteria = {}) {
      const tasks = await taskModel.find(criteria).sort({ id: 1 }).lean();
      return tasks.map(toTaskDto);
    },

    /**
     * @param {number} id Public ID.
     * @returns {Promise<Task | null>} Matching task, if any.
     */
    async getById(id) {
      const task = await taskModel.findOne({ id }).lean();
      return task === null ? null : toTaskDto(task);
    },

    /**
     * @param {object} fields Validated task fields and allocated ID.
     * @returns {Promise<Task>} Inserted task.
     */
    async insert(fields) {
      return toTaskDto(await taskModel.create(fields));
    },

    /**
     * @param {number} id Public ID.
     * @param {object} patch Validated editable fields.
     * @returns {Promise<Task | null>} Post-update task, or null if the write matched no task.
     */
    async update(id, patch) {
      const task = await taskModel
        .findOneAndUpdate(
          { id },
          { $set: patch },
          { returnDocument: "after", runValidators: true, upsert: false },
        )
        .lean();
      return task === null ? null : toTaskDto(task);
    },

    /**
     * @param {number} id Public ID.
     * @returns {Promise<{id: number} | null>} Actual removal outcome.
     */
    async delete(id) {
      const { deletedCount } = await taskModel.deleteOne({ id });
      return deletedCount === 1 ? { id } : null;
    },
  };
}
