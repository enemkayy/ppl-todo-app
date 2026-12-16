/** Start the Todo++ HTTP process after persistence readiness (docs/ARCHITECTURE.md). */
import { once } from 'node:events';
import { createServer } from 'node:http';
import process from 'node:process';
import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { readEnv } from './config/env.js';
import { createCounterRepository } from './repositories/counterRepository.js';
import { createTaskRepository } from './repositories/taskRepository.js';
import { createTaskService } from './services/taskService.js';

/** Load local settings when present, allowing process environment overrides. */
function loadLocalEnv() {
  try {
    process.loadEnvFile(new URL('../.env', import.meta.url));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

/** Stop accepting traffic and let active responses finish before closing MongoDB. */
async function closeListener(server) {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
}

/** Own the listener and the ready database connection for this process's lifetime. */
async function runServer() {
  const shutdown = new AbortController();
  const stopped = once(shutdown.signal, 'abort');

  /** Latch shutdown, including a request received before MongoDB is ready. */
  function requestShutdown() {
    shutdown.abort();
  }

  process.on('SIGINT', requestShutdown);
  process.on('SIGTERM', requestShutdown);
  // A supervising parent can request graceful shutdown by closing its IPC channel.
  process.on('disconnect', requestShutdown);

  let phase = 'environment configuration';
  let connection;
  let server;
  try {
    loadLocalEnv();
    const env = readEnv();
    phase = 'MongoDB readiness';
    connection = await connectDatabase(env.mongodbUri);
    if (shutdown.signal.aborted) return;

    phase = 'HTTP startup';
    // Readiness already registered both models on this exact connection.
    const taskService = createTaskService({
      taskRepository: createTaskRepository(connection.models.Task),
      counterRepository: createCounterRepository(connection.models.Counter),
    });
    server = createServer(createApp({ ...env, taskService }));
    await once(server.listen(env.port, 'localhost'), 'listening');
    console.log('Todo++ API listening at http://localhost:' + env.port);

    phase = 'HTTP serving';
    await Promise.race([stopped, once(server, 'close')]);
  } catch (error) {
    process.exitCode = 1;
    const bindDetail = error.code === 'EADDRINUSE' ? ' (port already in use)' : '';
    console.error('Todo++ API failed during ' + phase + bindDetail);
  } finally {
    try {
      await closeListener(server);
    } finally {
      try {
        await connection?.destroy();
      } finally {
        process.off('SIGINT', requestShutdown);
        process.off('SIGTERM', requestShutdown);
        process.off('disconnect', requestShutdown);
      }
    }
  }
}

try {
  await runServer();
} catch {
  process.exitCode = 1;
  console.error('Todo++ API failed during resource cleanup');
}
