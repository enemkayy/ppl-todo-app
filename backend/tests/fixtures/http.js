/** Exercise real Express routes through native HTTP and assert approved wire envelopes. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { timezone } from './tasklang.js';

export const frontendOrigin = 'http://localhost:5173';
export const httpTimeoutMs = 5000;
const taskKeys = ['createdAt', 'dueDate', 'id', 'priority', 'status', 'tags', 'title', 'updatedAt'];

/**
 * @typedef {object} HttpRequestOptions
 * @property {string} [method] HTTP method.
 * @property {unknown} [json] Body to serialize as JSON.
 * @property {string} [raw] Raw JSON request body.
 * @property {AbortSignal} [signal] Cancellation from the owning test fixture.
 * @property {number} [timeoutMs] HTTP deadline in milliseconds, including the response body.
 */

/**
 * Start the app on an ephemeral loopback port and register HTTP cleanup.
 * @param {import('node:test').TestContext} t Owning test.
 * @param {{taskService: Parameters<typeof createApp>[0]['taskService'], frontendOrigin?: string, appTimezone?: string, clock?: () => Date}} options Fixture app dependencies and overrides.
 * @param {(close: () => Promise<void>) => void} [defer] Scope that owns HTTP cleanup.
 * @returns {Promise<string>} HTTP base URL for the fixture.
 */
export async function openApp(t, options, defer = close => t.after(close)) {
  const server = createApp({ frontendOrigin, appTimezone: timezone, ...options }).listen(0, '127.0.0.1');
  defer(async () => {
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
      });
    }
  });
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

/**
 * Send a native HTTP request and read its JSON envelope within the request deadline.
 * @param {string} baseUrl Fixture HTTP base URL.
 * @param {string} path Path relative to /api.
 * @param {HttpRequestOptions} [options] Request inputs and cancellation settings.
 * @returns {Promise<{status: number, body: object}>} Parsed response.
 * @throws {DOMException} TimeoutError at the HTTP deadline or AbortError on fixture cancellation.
 */
export async function request(baseUrl, path, { method = 'GET', json, raw, signal, timeoutMs = httpTimeoutMs } = {}) {
  const body = raw ?? (json === undefined ? undefined : JSON.stringify(json));
  const deadline = AbortSignal.timeout(timeoutMs);
  const response = await fetch(baseUrl + '/api' + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body,
    signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
  });
  assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/, method + ' ' + path);
  return { status: response.status, body: await response.json() };
}

/** Send JSON to one TaskLang endpoint with the owning fixture's cancellation signal. */
export function commandRequest(baseUrl, action, command, signal) {
  return request(baseUrl, '/dsl/' + action, { method: 'POST', json: { command }, signal });
}

/** Verify the exact success envelope and return its data for route-specific assertions. */
export function expectSuccess(response, status = 200) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  const { data } = response.body;
  assert.notEqual(data, undefined);
  assert.deepEqual(response.body, { ok: true, data });
  return data;
}

/** Verify the exact transport or task error envelope. */
export function expectError(response, status, code, message) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  assert.equal(typeof response.body.error?.message, 'string');
  assert.ok(response.body.error.message.length > 0);
  assert.deepEqual(response.body, {
    ok: false, error: { code, message: message ?? response.body.error.message },
  });
}

/** Verify an eight-field task DTO and compare its business fields. */
export function expectTask(task, fields) {
  assert.deepEqual(Object.keys(task).sort(), taskKeys);
  const { createdAt, updatedAt, ...data } = task;
  assert.equal(new Date(createdAt).toISOString(), createdAt);
  assert.equal(new Date(updatedAt).toISOString(), updatedAt);
  assert.deepEqual(data, fields);
}
