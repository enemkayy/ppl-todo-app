/** Assemble the HTTP app independently of process startup (docs/ARCHITECTURE.md). */
import cors from 'cors';
import express from 'express';
import { createDslController } from './controllers/dslController.js';
import { createTaskController } from './controllers/taskController.js';
import { analyzeCommand, executeCommand } from './dsl/pipeline.js';
import { errorHandler } from './middleware/errorHandler.js';
import { dslRoutes } from './routes/dslRoutes.js';
import { healthRoutes } from './routes/healthRoutes.js';
import { taskRoutes } from './routes/taskRoutes.js';

/**
 * @typedef {object} AppOptions
 * @property {string} frontendOrigin Allowed CORS origin.
 * @property {string} appTimezone Timezone for TaskLang deadline resolution.
 * @property {ReturnType<typeof import('./services/taskService.js').createTaskService>} taskService Task operations shared by REST and the interpreter.
 * @property {() => Date} [clock] Clock sampled by the pipeline once per valid HTTP submission.
 */

/**
 * Build an Express app from explicit settings and an already-composed Task Service.
 * @param {AppOptions} options HTTP and TaskLang dependencies.
 * @returns {import('express').Express} App with no bound port or database connection.
 */
export function createApp({ frontendOrigin, appTimezone, taskService, clock = () => new Date() }) {
  const app = express();
  const analysisContext = {
    findTaskById: id => taskService.getTaskById(id),
    clock,
    timezone: appTimezone,
  };
  const executionContext = { taskService, clock, timezone: appTimezone };
  const dslController = createDslController({
    analyze: command => analyzeCommand(command, analysisContext),
    execute: command => executeCommand(command, executionContext),
  });

  app.disable('x-powered-by');
  app.use(cors({ origin: frontendOrigin }));
  app.use(express.json());
  app.use('/api', healthRoutes());
  app.use('/api', taskRoutes(createTaskController(taskService)));
  app.use('/api', dslRoutes(dslController));
  app.use(errorHandler);
  return app;
}
