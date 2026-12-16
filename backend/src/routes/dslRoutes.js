/** Register the Analyze and Execute routes (docs/API_SPEC.md#routes). */
import { Router } from 'express';

/**
 * Bind the two approved POST paths to the DSL controller.
 * @param {ReturnType<typeof import('../controllers/dslController.js').createDslController>} controller DSL REST handlers.
 * @returns {import('express').Router} Router mountable under /api.
 */
export function dslRoutes(controller) {
  const router = Router();
  router.post('/dsl/analyze', controller.analyze);
  router.post('/dsl/execute', controller.execute);
  return router;
}
