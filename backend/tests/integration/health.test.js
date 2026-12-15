/** Executable initialization HTTP checks. See docs/API_SPEC.md. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createApp } from '../../src/app.js';

const frontendOrigin = 'http://localhost:5173';
let server;
let baseUrl;

before(async () => {
  server = createApp({ frontendOrigin }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test('GET /api/health reports process liveness and the configured CORS origin', async () => {
  const response = await fetch(baseUrl + '/api/health', { headers: { Origin: frontendOrigin } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json\b/);
  assert.equal(response.headers.get('access-control-allow-origin'), frontendOrigin);
  assert.deepEqual(await response.json(), { ok: true, data: { status: 'ok' } });
});

test('pending task and DSL routes are unmounted', async () => {
  const pendingRoutes = [
    ['GET', '/tasks'],
    ['GET', '/tasks/1'],
    ['POST', '/tasks'],
    ['PATCH', '/tasks/1'],
    ['DELETE', '/tasks/1'],
    ['POST', '/dsl/analyze'],
    ['POST', '/dsl/execute'],
  ];
  for (const [method, path] of pendingRoutes) {
    const response = await fetch(baseUrl + '/api' + path, { method });
    assert.equal(response.status, 404, method + ' ' + path);
    await response.text();
  }
});

test('malformed JSON receives the shared INVALID_REQUEST envelope', async () => {
  const response = await fetch(baseUrl + '/api/tasks', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    ok: false,
    error: { code: 'INVALID_REQUEST', message: 'Invalid request body' },
  });
});
