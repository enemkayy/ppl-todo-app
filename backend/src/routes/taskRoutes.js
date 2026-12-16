/** Register the task REST routes (docs/API_SPEC.md#routes). */
import { Router } from 'express';

/**
 * Bind the five approved methods and paths to the task controller.
 * @param {ReturnType<typeof import('../controllers/taskController.js').createTaskController>} controller Task REST handlers.
 * @returns {import('express').Router} Router mountable under /api.
 */
export function taskRoutes(controller) {
  const router = Router();
  router.get('/tasks', controller.list);
  router.get('/tasks/:id', controller.get);
  router.post('/tasks', controller.create);
  router.patch('/tasks/:id', controller.patch);
  router.delete('/tasks/:id', controller.remove);
  return router;
}
