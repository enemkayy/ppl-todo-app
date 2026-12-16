/** Accept raw TaskLang commands and serialize pipeline outcomes (docs/API_SPEC.md). */
import { logRequestFailure } from '../middleware/errorHandler.js';
import { ValidationError } from '../utils/errors.js';

const failureStatus = {
  LEXICAL_ERROR: 400,
  SYNTAX_ERROR: 400,
  SEMANTIC_ERROR: 422,
  EXECUTION_ERROR: 500,
};

/** @typedef {(command: string) => Promise<import('../dsl/pipeline.js').PipelineOutcome>} ProcessCommand */
/** @typedef {import('express').RequestHandler} RequestHandler */

/** Accept only the command field and preserve its exact string value. */
function readCommand(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !Object.hasOwn(body, 'command') || typeof body.command !== 'string') {
    throw new ValidationError('command', 'Request body must contain only a command string');
  }
  return body.command;
}

/** Validate transport input and map a bound pipeline operation to the HTTP contract. */
function commandHandler(processCommand) {
  return async (request, response) => {
    const outcome = await processCommand(readCommand(request.body));
    const data = { analysis: outcome.analysis, result: outcome.result };
    if ('error' in outcome) {
      const { error, cause } = outcome;
      const status = failureStatus[error.code];
      if (status === 500) logRequestFailure('TaskLang ' + error.stage + ' failed', cause);
      // The pipeline supplies public diagnostics and keeps its infrastructure cause separate.
      response.status(status).json({ ok: false, error, data });
      return;
    }
    response.json({ ok: true, data });
  };
}

/**
 * Create Analyze and Execute handlers that forward request validation errors to Express.
 * @param {{analyze: ProcessCommand, execute: ProcessCommand}} pipeline Bound TaskLang operations.
 * @returns {{analyze: RequestHandler, execute: RequestHandler}} Handlers with safe response mapping.
 */
export function createDslController({ analyze, execute }) {
  return { analyze: commandHandler(analyze), execute: commandHandler(execute) };
}
