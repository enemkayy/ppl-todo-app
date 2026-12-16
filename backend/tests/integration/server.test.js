/** Verify actual server startup, shutdown, persistence, and concurrent HTTP writes. */
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { finished } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { expectSuccess, frontendOrigin } from '../fixtures/http.js';
import { mongoTest } from '../fixtures/mongoHttp.js';
import { timezone } from '../fixtures/tasklang.js';

const entryPoint = fileURLToPath(new URL('../../src/server.js', import.meta.url));

/** Bind a temporary localhost listener to select a port or intentionally occupy it. */
async function reservePort() {
  const listener = createServer().listen(0, 'localhost');
  await once(listener, 'listening');
  return listener;
}

/** Release a port reservation and await socket closure. */
async function releasePort(listener) {
  await new Promise((resolve, reject) => {
    listener.close(error => error ? reject(error) : resolve());
  });
}

/** Select an ephemeral localhost port without changing the server's PORT contract. */
async function availablePort() {
  const listener = await reservePort();
  const { port } = listener.address();
  await releasePort(listener);
  return port;
}

/** Launch the actual entry point with the test namespace and capture its lifecycle. */
function launchServer(fixture, port) {
  const baseUrl = 'http://localhost:' + port;
  const child = fork(entryPoint, [], {
    env: {
      ...process.env,
      PORT: String(port),
      MONGODB_URI: fixture.uri,
      APP_TIMEZONE: timezone,
      FRONTEND_ORIGIN: frontendOrigin,
    },
    execArgv: [],
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const listening = Promise.withResolvers();
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', chunk => {
    stdout += chunk;
    if (stdout.includes('Todo++ API listening at ' + baseUrl)) listening.resolve(baseUrl);
  });
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  // Await the actual process exit and drain its output streams independently of IPC closure.
  const closed = Promise.all([once(child, 'exit'), finished(child.stdout), finished(child.stderr)])
    .then(([status]) => status);
  // Observe a spawn failure even when a test exits before explicitly waiting for the child.
  void closed.catch(() => {});

  /** Bound process waits and include captured diagnostics in timeout failures. */
  async function waitFor(promise) {
    const timer = new AbortController();
    try {
      return await Promise.race([
        promise,
        delay(8000, undefined, { signal: timer.signal, ref: false }).then(() => {
          assert.fail('Timed out waiting for the Todo++ process\n' + stdout + stderr);
        }),
      ]);
    } finally {
      timer.abort();
    }
  }

  /** Wait for the production listener and verify its liveness endpoint. */
  async function ready() {
    const url = await waitFor(Promise.race([listening.promise, closed.then(([code, signal]) => {
      assert.fail(`Todo++ exited before listening (${code}, ${signal})\n${stdout}${stderr}`);
    })]));
    assert.deepEqual(expectSuccess(await fixture.request(url, '/health')), { status: 'ok' });
    return url;
  }

  /** Wait for process and stream closure and return the captured startup evidence. */
  async function exit() {
    const [code, signal] = await waitFor(closed);
    return { code, signal, stdout, stderr };
  }

  /** Ask the actual process to drain HTTP and close MongoDB, including on Windows. */
  async function stop() {
    // Windows terminates a child forcibly for SIGTERM, so use the supervised IPC lifecycle.
    if (child.connected) child.disconnect();
    const result = await exit();
    assert.equal(result.signal, null);
    assert.equal(result.code, 0, result.stderr);
  }

  fixture.defer(async () => {
    if (child.connected) child.disconnect();
    try {
      await exit();
    } catch (error) {
      if (child.exitCode === null && child.signalCode === null && child.pid) {
        // Forced termination belongs to the test harness. Wait for exit before allowing a database drop.
        child.kill('SIGKILL');
        await waitFor(closed);
        return;
      }
      throw error;
    }
  });

  return { ready, exit, stop };
}

mongoTest('E06 actual server shutdown and restart preserve tasks and continue public ID allocation', async (_t, fixture) => {
  const { request, commandRequest } = fixture;
  const port = await availablePort();
  const first = launchServer(fixture, port);
  const firstUrl = await first.ready();
  assert.deepEqual(await fixture.counters.find().toArray(), [{ _id: 'taskId', sequence: 0 }]);
  const firstTask = expectSuccess(await request(firstUrl, '/tasks', {
    method: 'POST', json: { title: 'Saved by REST', priority: 'high' },
  }), 201);
  const secondTask = expectSuccess(await commandRequest(firstUrl, 'execute', 'add "Saved by DSL"')).result.data;
  assert.deepEqual([firstTask.id, secondTask.id], [1, 2]);
  const before = await fixture.snapshot();
  await first.stop();

  const restarted = launchServer(fixture, port);
  const url = await restarted.ready();
  assert.deepEqual(await fixture.snapshot(), before);
  assert.deepEqual(expectSuccess(await request(url, '/tasks')), [firstTask, secondTask]);
  assert.deepEqual(expectSuccess(await commandRequest(url, 'execute', 'show 1')).result, {
    command: 'show', data: firstTask,
  });
  const next = expectSuccess(await commandRequest(url, 'execute', 'add "After restart"')).result.data;
  assert.equal(next.id, 3);
  assert.deepEqual((await fixture.snapshot()).tasks.map(task => task.id), [1, 2, 3]);
  assert.deepEqual(await fixture.counters.find().toArray(), [{ _id: 'taskId', sequence: 3 }]);
  await restarted.stop();
});

mongoTest('E07 concurrent task and DSL HTTP creates allocate unique IDs in the actual server', async (_t, fixture) => {
  const { request, commandRequest } = fixture;
  const server = launchServer(fixture, await availablePort());
  const baseUrl = await server.ready();
  const count = 24;
  const created = await Promise.all(Array.from({ length: count }, async (_, index) => {
    if (index % 2 === 0) {
      const response = await request(baseUrl, '/tasks', { method: 'POST', json: { title: 'REST ' + index } });
      return expectSuccess(response, 201);
    }
    const dsl = expectSuccess(await commandRequest(baseUrl, 'execute', 'add "DSL ' + index + '"'));
    assert.equal(dsl.result.command, 'add');
    return dsl.result.data;
  }));
  const ordered = [...created].sort((left, right) => left.id - right.id);
  const ids = Array.from({ length: count }, (_, index) => index + 1);
  assert.deepEqual(ordered.map(task => task.id), ids);
  assert.deepEqual(expectSuccess(await request(baseUrl, '/tasks')), ordered);
  const { tasks, counters } = await fixture.snapshot();
  assert.deepEqual(tasks.map(task => ({ id: task.id, title: task.title })), ordered.map(({ id, title }) => ({ id, title })));
  assert.deepEqual(counters, [{ _id: 'taskId', sequence: count }]);
  await server.stop();
});

mongoTest('actual startup rejects an inconsistent counter before binding and preserves stored data', async (_t, fixture) => {
  await fixture.tasks.createIndex({ id: 1 }, { unique: true });
  await fixture.tasks.insertOne({ id: 7, title: 'Preserve' });
  await fixture.counters.insertOne({ _id: 'taskId', sequence: 2 });
  const before = await fixture.snapshot();
  const server = launchServer(fixture, await availablePort());
  assert.deepEqual(await server.exit(), {
    code: 1, signal: null, stdout: '', stderr: 'Todo++ API failed during MongoDB readiness\n',
  });
  assert.deepEqual(await fixture.snapshot(), before);
});

mongoTest('actual startup releases its database connection when the localhost port is occupied', async (_t, fixture) => {
  const blocker = await reservePort();
  fixture.defer(() => releasePort(blocker));
  const server = launchServer(fixture, blocker.address().port);
  assert.deepEqual(await server.exit(), {
    code: 1, signal: null, stdout: '', stderr: 'Todo++ API failed during HTTP startup (port already in use)\n',
  });
  assert.deepEqual(await fixture.snapshot(), { tasks: [], counters: [{ _id: 'taskId', sequence: 0 }] });
});
