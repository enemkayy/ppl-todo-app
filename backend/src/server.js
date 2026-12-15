/** Load the optional local environment and start the initialization HTTP process. */
import { loadEnvFile } from 'node:process';
import { createApp } from './app.js';
import { readEnv } from './config/env.js';

try {
  loadEnvFile(new URL('../.env', import.meta.url));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const env = readEnv();
// Gate 3 will verify storage before binding the application port.
createApp(env).listen(env.port, 'localhost', () => {
  console.log('Todo++ API listening at http://localhost:' + env.port);
});
