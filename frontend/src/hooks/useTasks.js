/** Pending task-view state and REST orchestration hook (DESIGN.md#task-view-and-feedback). */

/**
 * @returns {object} Proposed state and actions for the full collection, active view,
 * task form, mutations, and list retry.
 * @throws {Error} Until task interactions are implemented.
 */
export function useTasks() {
  // TODO(Gate 5): Bind taskApi, reset the view after a successful mutation, and
  // keep mutation feedback when a subsequent full-list refresh fails.
  throw new Error('Task view state is pending implementation');
}
