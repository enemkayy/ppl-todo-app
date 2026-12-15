/** Share the browser REST client across the Task and DSL adapters (docs/API_SPEC.md). */
import axios from 'axios';

// Vite forwards this relative URL in development. Hosted builds can use
// a public API base URL that includes /api.
export const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});
