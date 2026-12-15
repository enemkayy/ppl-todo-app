/** Assemble the HTTP app independently of process startup (docs/ARCHITECTURE.md). */
import cors from 'cors';
import express from 'express';
import { readEnv } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRoutes } from './routes/healthRoutes.js';

/**
 * Build an Express app with CORS, JSON parsing, and the liveness route.
 * @param {{frontendOrigin: string}} [config] HTTP configuration.
 * @returns {import('express').Express} App with no bound port or database connection.
 */
export function createApp({ frontendOrigin } = readEnv()) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: frontendOrigin }));
  app.use(express.json());
  app.use('/api', healthRoutes());
  app.use(errorHandler);
  return app;
}
