/** Map transport failures to safe error envelopes (docs/API_SPEC.md#error-mapping). */
import { TaskNotFoundError, ValidationError } from '../utils/errors.js';

/**
 * Log fixed operation metadata and a numeric database error code when available.
 * @param {string} operation Caller-supplied operation label without request data.
 * @param {Error | undefined} error Internal failure that may wrap a database error.
 * @returns {void} Writes a diagnostic to stderr without serializing the failure.
 */
export function logRequestFailure(operation, error) {
  const code = error?.cause?.code ?? error?.code;
  console.error(operation, Number.isInteger(code) ? { databaseCode: code } : {});
}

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

  if (error instanceof ValidationError) {
    response.status(400).json({
      ok: false,
      error: { code: 'INVALID_REQUEST', message: error.publicMessage },
    });
    return;
  }

  if (error instanceof TaskNotFoundError) {
    response.status(404).json({
      ok: false,
      error: { code: 'TASK_NOT_FOUND', message: error.publicMessage },
    });
    return;
  }

  if (error.status >= 400 && error.status < 500) {
    response.status(400).json({
      ok: false,
      error: { code: 'INVALID_REQUEST', message: 'Invalid request body' },
    });
    return;
  }

  logRequestFailure('HTTP request failed', error);
  response.status(500).json({
    ok: false,
    error: { code: 'INTERNAL_ERROR', message: 'An internal error occurred' },
  });
}
