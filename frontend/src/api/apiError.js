/** Read public REST errors and partial analysis from Axios failures (docs/API_SPEC.md). */

/**
 * Extract the safe fields of a failed response.
 * @param {unknown} failure Axios rejection from a task or DSL adapter.
 * @param {string} fallback Public message for transport or unexpected responses.
 * @returns {{error: object, analysis: object | null}} Public error and any server analysis.
 */
export function readApiError(failure, fallback) {
  const body = failure?.response?.data;
  if (body?.ok !== false || typeof body.error?.message !== 'string') {
    return { error: { code: 'REQUEST_FAILED', message: fallback }, analysis: null };
  }

  const { code, message, stage, diagnostics } = body.error;
  const error = { code, message };
  if (stage) error.stage = stage;
  if (diagnostics) error.diagnostics = diagnostics;
  return { error, analysis: body.data?.analysis ?? null };
}
