/** Transport adapter for Analyze and Execute in docs/API_SPEC.md. */
import { axiosClient } from './axiosClient.js';

/**
 * Send raw command text. Axios returns a response with the REST envelope in
 * data and rejects on HTTP errors, which may carry partial analysis.
 */
export const dslApi = {
  /**
   * Ask the server to analyze the raw command without executing it.
   * @param {string} command Raw TaskLang source.
   * @returns {Promise<import('axios').AxiosResponse>} Analyze response.
   */
  analyze(command) {
    return axiosClient.post('/dsl/analyze', { command });
  },

  /**
   * Ask the server to validate and execute the raw command.
   * @param {string} command Raw TaskLang source to validate and execute on the server.
   * @returns {Promise<import('axios').AxiosResponse>} Execute response.
   */
  execute(command) {
    return axiosClient.post('/dsl/execute', { command });
  },
};
