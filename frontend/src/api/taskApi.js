/** Transport adapter for the five task routes in docs/API_SPEC.md. */
import { axiosClient } from './axiosClient.js';

/**
 * Send approved DTOs and criteria to the task routes.
 * Each method returns the Axios response promise with the REST envelope in data.
 * Request failures reject with the original Axios error for the caller to handle.
 * The initialization shell leaves this adapter idle until the routes are implemented.
 */
export const taskApi = {
  /** @param {{status?: string, priority?: string}} [criteria] Approved filter values. */
  list(criteria) {
    return axiosClient.get('/tasks', { params: criteria });
  },

  /** @param {number} id Validated positive safe-integer task ID. */
  get(id) {
    return axiosClient.get('/tasks/' + id);
  },

  /** @param {{title: string, priority?: string, dueDate?: string | null, tags?: string[]}} task Create body. */
  create(task) {
    return axiosClient.post('/tasks', task);
  },

  /**
   * @param {number} id Validated positive safe-integer task ID.
   * @param {{title?: string, priority?: string, status?: string, dueDate?: string | null, tags?: string[]}} patch Nonempty changes.
   */
  update(id, patch) {
    return axiosClient.patch('/tasks/' + id, patch);
  },

  /** @param {number} id Validated positive safe-integer task ID. */
  remove(id) {
    return axiosClient.delete('/tasks/' + id);
  },
};
