/** Map transport failures to safe error envelopes (docs/API_SPEC.md#error-mapping). */

/**
 * Write an error response or delegate after headers have been sent.
 * @param {Error & {status?: number}} error Express or middleware failure.
 * @param {import('express').Request} _request Current request.
 * @param {import('express').Response} response Current response.
 * @param {import('express').NextFunction} next Express fallback.
 * @returns {void}
 */
export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error.status >= 400 && error.status < 500) {
    response.status(400).json({
      ok: false,
      error: { code: 'INVALID_REQUEST', message: 'Invalid request body' },
    });
    return;
  }

  response.status(500).json({
    ok: false,
    error: { code: 'INTERNAL_ERROR', message: 'An internal error occurred' },
  });

  // TODO(Gate 4): Map typed Task Service and DSL errors, including partial analysis.
}
