/** Transport adapter for the five task routes in docs/API_SPEC.md. */
import { axiosClient } from './axiosClient.js';

/**
 * Send approved DTOs and criteria to the task routes.
 * Each method returns the Axios response promise with the REST envelope in data.
 * Request failures reject with the original Axios error for the caller to handle.
 */
export const taskApi = {
  /**
   * List tasks with optional approved status and priority criteria.
   * Bypass the browser cache so a post-mutation refresh gets its own list read.
   * @param {{status?: string, priority?: string}} [criteria] Approved filter values.
   * @returns {Promise<import('axios').AxiosResponse>} Full or filtered list envelope.
   */
  list(criteria) {
    return axiosClient.get('/tasks', {
      params: criteria,
      adapter: 'fetch',
      fetchOptions: { cache: 'no-store' },
    });
  },

  /**
   * Retrieve a task by public ID.
   * @param {number} id Positive safe-integer task ID.
   */
  get(id) {
    return axiosClient.get('/tasks/' + id);
  },

  /**
   * Create a task from the approved create body.
   * @param {{title: string, priority?: string, dueDate?: string | null, tags?: string[]}} task Create body.
   */
  create(task) {
    return axiosClient.post('/tasks', task);
  },

  /**
   * Patch the supplied task fields, including status when provided.
   * @param {number} id Validated positive safe-integer task ID.
   * @param {{title?: string, priority?: string, status?: string, dueDate?: string | null, tags?: string[]}} patch Nonempty changes.
   */
  update(id, patch) {
    return axiosClient.patch('/tasks/' + id, patch);
  },

  /**
   * Delete a task by public ID.
   * @param {number} id Positive safe-integer task ID.
   */
  remove(id) {
    return axiosClient.delete('/tasks/' + id);
  },
};
