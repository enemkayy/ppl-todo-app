/** Provide independent Task Service doubles and request clocks for Gate 2 (docs/DSL_SPEC.md#planned-tests). */

export const timezone = 'Asia/Ho_Chi_Minh';
export const requestTime = '2026-12-15T08:00:00Z';
const timestamp = '2026-12-01T00:00:00.000Z';

/** Build an expected task DTO with per-case field overrides. */
export function taskDto(id, title, fields = {}) {
  return { id, title, status: 'pending', priority: 'medium', dueDate: null, tags: [], createdAt: timestamp, updatedAt: timestamp, ...fields };
}

/**
 * Create a fresh seeded collection, simulated sequence, and service call log.
 * @param {{tasks?: object[], clock?: () => Date}} [options] Per-case seed and clock override.
 * @returns {object} Independent service doubles, contexts, snapshots, and call log.
 */
export function taskLangFixture({ tasks = seedTasks(), clock = () => new Date(requestTime) } = {}) {
  const collection = new Map(tasks.map(task => [task.id, structuredClone(task)]));
  let sequence = Math.max(0, ...collection.keys());
  let clockSamples = 0;
  const calls = [];

  /** Return the simulated collection in the service's public ID order. */
  function orderedTasks() {
    return [...collection.values()].sort((first, second) => first.id - second.id);
  }

  /** Capture tasks and the allocation sequence by value for no-write assertions. */
  function snapshot() {
    return structuredClone({ tasks: orderedTasks(), sequence });
  }

  /** Simulate a change made by a separate request without logging an engine call. */
  function removeExternally(id) {
    collection.delete(id);
  }

  /** Apply a simulated patch and return the service's nullable outcome. */
  function patchTask(id, fields) {
    const previous = collection.get(id);
    if (previous === undefined) return null;
    const task = { ...previous, ...structuredClone(fields) };
    collection.set(id, task);
    return structuredClone(task);
  }

  const taskService = {
    /** Record create arguments and apply simulated service defaults and allocation. */
    async createTask(fields) {
      calls.push(['createTask', structuredClone(fields)]);
      const { title, ...optional } = fields;
      const task = taskDto(++sequence, title, structuredClone(optional));
      collection.set(task.id, task);
      return structuredClone(task);
    },

    /** Read the complete collection. */
    async getAllTasks() {
      calls.push(['getAllTasks']);
      return structuredClone(orderedTasks());
    },

    /** Read a task by ID with null for absence. */
    async getTaskById(id) {
      calls.push(['getTaskById', id]);
      return structuredClone(collection.get(id) ?? null);
    },

    /** Record the exact update patch and apply it. */
    async updateTask(id, fields) {
      calls.push(['updateTask', id, structuredClone(fields)]);
      return patchTask(id, fields);
    },

    /** Record the status-specific service call and apply the status. */
    async updateTaskStatus(id, status) {
      calls.push(['updateTaskStatus', id, status]);
      return patchTask(id, { status });
    },

    /** Remove only the supplied target and return its public ID on success. */
    async deleteTask(id) {
      calls.push(['deleteTask', id]);
      return collection.delete(id) ? { id } : null;
    },

    /** Return tasks matching every supplied criterion. */
    async filterTasks(filters) {
      calls.push(['filterTasks', structuredClone(filters)]);
      return structuredClone(orderedTasks().filter(task => Object.entries(filters).every(([key, value]) => task[key] === value)));
    },
  };

  /** Supply one recorded sample whenever the pipeline invokes the clock. */
  function requestClock() {
    clockSamples++;
    return clock();
  }

  /** Read the number of requested samples. */
  function clockCount() {
    return clockSamples;
  }

  return {
    snapshot, removeExternally, clockCount, calls, taskService,
    analyze: { findTaskById: id => taskService.getTaskById(id), clock: requestClock, timezone },
    execute: { taskService, clock: requestClock, timezone },
  };
}

/** Seed the cross-command fixtures with two tasks and populated editable fields. */
export function seedTasks() {
  return [
    taskDto(1, 'First', { priority: 'high', dueDate: '2026-12-20', tags: ['keep'] }),
    taskDto(2, 'Second', { status: 'completed', priority: 'low' }),
  ];
}
