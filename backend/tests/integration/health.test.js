/** Executable initialization HTTP checks. See docs/API_SPEC.md. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createApp } from '../../src/app.js';
import { commandRequest, expectSuccess, frontendOrigin, httpTimeoutMs, request } from '../fixtures/http.js';
import { taskLangFixture, timezone } from '../fixtures/tasklang.js';

let server;
let baseUrl;

before(async () => {
  const { taskService } = taskLangFixture();
  server = createApp({ frontendOrigin, appTimezone: timezone, taskService }).listen(0, '127.0.0.1');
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
  const response = await fetch(baseUrl + '/api/health', {
    headers: { Origin: frontendOrigin },
    signal: AbortSignal.timeout(httpTimeoutMs),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json\b/);
  assert.equal(response.headers.get('access-control-allow-origin'), frontendOrigin);
  assert.deepEqual(await response.json(), { ok: true, data: { status: 'ok' } });
});

test('the composed app mounts all seven task and DSL routes and leaves unknown routes unmatched', async () => {
  assert.equal(expectSuccess(await request(baseUrl, '/tasks')).length, 2);
  assert.equal(expectSuccess(await request(baseUrl, '/tasks/1')).id, 1);
  assert.equal(expectSuccess(await request(baseUrl, '/tasks', { method: 'POST', json: { title: 'New' } }), 201).id, 3);
  assert.equal(expectSuccess(await request(baseUrl, '/tasks/3', {
    method: 'PATCH', json: { title: 'Updated' },
  })).title, 'Updated');
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks/3', { method: 'DELETE' })), { id: 3 });
  assert.equal(expectSuccess(await commandRequest(baseUrl, 'analyze', 'list')).result, null);
  assert.equal(expectSuccess(await commandRequest(baseUrl, 'execute', 'list')).result.command, 'list');
  const unmatched = await fetch(baseUrl + '/api/unknown', { signal: AbortSignal.timeout(httpTimeoutMs) });
  assert.equal(unmatched.status, 404);
  await unmatched.text();
});

test('malformed JSON receives the shared INVALID_REQUEST envelope', async () => {
  const response = await fetch(baseUrl + '/api/tasks', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
    signal: AbortSignal.timeout(httpTimeoutMs),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    ok: false,
    error: { code: 'INVALID_REQUEST', message: 'Invalid request body' },
  });
});
