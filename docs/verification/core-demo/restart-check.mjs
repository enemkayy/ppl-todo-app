/** Verify browser persistence across real Todo++ server restarts (docs/ARCHITECTURE.md). */
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { finished } from 'node:stream/promises';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { expectSuccess } from '../../../backend/tests/fixtures/http.js';
import { mongoTest } from '../../../backend/tests/fixtures/mongoHttp.js';
import { browser, waitFor } from '../core-frontend/browser.mjs';

const entry = fileURLToPath(new URL('../../../backend/src/server.js', import.meta.url));
const stalledEntry = fileURLToPath(new URL('./stalled-backend.mjs', import.meta.url));
const frontend = fileURLToPath(new URL('../../../frontend/', import.meta.url));
const frontendRequire = createRequire(new URL('../../../frontend/package.json', import.meta.url));
const { createServer: createVite } = await import(pathToFileURL(frontendRequire.resolve('vite')));
const backendExample = parseEnv(await readFile(new URL('../../../backend/.env.example', import.meta.url), 'utf8'));
const frontendExample = parseEnv(await readFile(join(frontend, '.env.example'), 'utf8'));
const artifacts = resolve(process.env.TODOPP_BROWSER_ARTIFACTS || join(frontend, 'dist', 'core-demo-evidence'));
const binary = process.env.TODOPP_CHROME;

assert.equal(process.env.MONGODB_URI, 'mongodb://127.0.0.1:27017/todopp_test');
assert.ok(binary, 'Set TODOPP_CHROME to a Chrome or Chromium executable.');
assert.equal(frontendExample.VITE_API_URL, '/api');
process.env.VITE_API_URL = frontendExample.VITE_API_URL;
await mkdir(artifacts, { recursive: true });

/** Ask the OS for an available port on the same host the app binds to. */
async function availablePort() {
  const listener = createServer().listen(0, 'localhost');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((done, fail) => listener.close(error => error ? fail(error) : done()));
  return port;
}

/** Bound an owned process wait so uncertain shutdown is reported to the MongoDB fixture. */
async function deadline(promise, label) {
  const timer = new AbortController();
  try {
    return await Promise.race([promise,
      delay(8000, undefined, { signal: timer.signal }).then(() => assert.fail('Timed out: ' + label)),
    ]);
  } finally {
    timer.abort();
  }
}

/** Confirm that the listener can no longer accept loopback connections. */
async function assertClosed(url) {
  await assert.rejects(fetch(url, { signal: AbortSignal.timeout(2000) }),
    error => error.cause?.code === 'ECONNREFUSED');
}

/** Fork the backend with a guarded URI and supervise its process, streams, and listener. */
function backend(fixture, port, frontendUrl, { entryPoint = entry, graceMs = 8000 } = {}) {
  const url = 'http://localhost:' + port;
  const child = fork(entryPoint, {
    execArgv: [],
    env: { ...process.env, ...backendExample, MONGODB_URI: fixture.uri, PORT: String(port),
      FRONTEND_ORIGIN: frontendUrl },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const listening = Promise.withResolvers();
  let output = '';
  child.stdout.setEncoding('utf8').on('data', chunk => {
    output += chunk;
    if (output.includes('Todo++ API listening at ' + url)) listening.resolve();
  });
  child.stderr.setEncoding('utf8').on('data', chunk => { output += chunk; });
  // Observe the process and both output streams independently of IPC closure.
  const closed = Promise.all([once(child, 'exit'), finished(child.stdout), finished(child.stderr)])
    .then(([status]) => status);
  void closed.catch(() => {});
  let shutdown;

  /** Bound both shutdown attempts and reject cleanup if the writer may still be live. */
  async function closeBackend() {
    const timer = new AbortController();
    try {
      const requestedGracefully = child.connected;
      if (requestedGracefully) child.disconnect();
      let status = await Promise.race([closed, delay(graceMs, null, { signal: timer.signal })]);
      const timedOut = status === null;
      if (timedOut) {
        if (child.pid && child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
        status = await deadline(closed, 'backend process and stdio closure after graceful timeout');
      }
      await assertClosed(url + '/api/health');
      return { status, timedOut, requestedGracefully };
    } catch (cause) {
      // Release local handles while leaving the fixture's namespace guarded by this failure.
      child.stdout.destroy();
      child.stderr.destroy();
      child.channel?.unref();
      child.unref();
      throw new Error('Could not confirm backend shutdown at ' + url + '\n' + output, { cause });
    } finally {
      timer.abort();
    }
  }

  /** Share one shutdown attempt between the walkthrough and the database fixture. */
  function cleanup() {
    shutdown ??= closeBackend();
    return shutdown;
  }

  /** Require an IPC-requested graceful exit for the actual restart check. */
  async function stop() {
    const { status, timedOut, requestedGracefully } = await cleanup();
    assert.ok(!timedOut, 'Backend exceeded the graceful shutdown deadline (exit '
      + status[0] + ', signal ' + status[1] + ')\n' + output);
    assert.ok(requestedGracefully, 'Backend exited before IPC shutdown was requested\n' + output);
    assert.deepEqual(status, [0, null], output);
  }

  fixture.defer(cleanup);
  return { url, pid: child.pid, stop,
    /** Wait for the startup banner before using the listener. */
    async ready() {
      await deadline(Promise.race([listening.promise, closed.then(() => assert.fail(output))]), 'backend readiness');
      assert.deepEqual(expectSuccess(await fixture.request(url, '/health')), { status: 'ok' });
    },
  };
}

/** Start Vite with the checked-in config and an isolated destination for its /api proxy. */
async function vite(fixture, port, backendPort) {
  const url = 'http://localhost:' + port;
  const server = await createVite({
    root: frontend,
    mode: 'development',
    server: { port, host: 'localhost', proxy: { '/api': 'http://localhost:' + backendPort } },
  });
  fixture.defer(async () => {
    await server.close();
    await assertClosed(url + '/');
  });
  await server.listen();
  assert.equal(server.httpServer.address().port, port);
  return url;
}

/** Read only the business fields from the MongoDB snapshot. */
function taskFields({ id, title, status, priority, dueDate, tags }) {
  return { id, title, status, priority, dueDate, tags };
}

mongoTest('real Vite and backend entry point preserve task data across browser reload and process restart', async (_t, fixture) => {
  const backendPort = await availablePort();
  const frontendPort = await availablePort();
  assert.notEqual(backendPort, frontendPort);
  const frontendUrl = await vite(fixture, frontendPort, backendPort);
  const first = backend(fixture, backendPort, frontendUrl);
  await first.ready();
  assert.deepEqual(expectSuccess(await fixture.request(frontendUrl, '/health')), { status: 'ok' });
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, send, screenshot } = chrome;

  /** Submit to the rendered console and wait for its feedback. */
  async function submit(command, action, message) {
    const input = 'document.querySelector("#tasklang-command")';
    if (await js(input + '.value') !== command) {
      await js(input + '.focus();' + input + '.select()');
      await send('Input.insertText', { text: command });
    }
    const button = '[...document.querySelectorAll(".command-actions button")].find(b => b.textContent.trim() === '
      + JSON.stringify(action) + ')';
    await waitFor(() => js(button + '?.disabled === false'), action + ' enabled');
    await js(button + '.click()');
    await waitFor(() => js('document.querySelector(".command-feedback")?.textContent.includes('
      + JSON.stringify(message) + ')'), message);
  }

  /** Match the cards in the rendered core list, including their displayed metadata. */
  async function cards(expected) {
    const expectedCards = expected.map(task => ({ ...task, status: task.status === 'completed' ? 'Completed' : 'Pending' }));
    await waitFor(async () => {
      const actual = await js(`[...document.querySelectorAll('.task-card')].map(card => ({
        id: Number(card.querySelector('.task-id').textContent.slice(1)),
        title: card.querySelector('.task-name > :last-child').textContent,
        status: card.querySelector('.task-status').textContent,
        priority: card.querySelector('.priority').textContent,
        dueDate: card.querySelector('time')?.dateTime ?? null,
        tags: [...card.querySelectorAll('.task-tag')].map(tag => tag.textContent.slice(1)),
      })).sort((a, b) => a.id - b.id)`);
      return JSON.stringify(actual) === JSON.stringify(expectedCards);
    }, 'rendered task cards: ' + JSON.stringify(expected));
  }

  /** Reload the real frontend, expand the Completed group, and match both cards. */
  async function reload(expected) {
    const previousPage = await js('performance.timeOrigin');
    await send('Page.reload');
    await waitFor(() => js('performance.timeOrigin !== ' + previousPage
      + ' && document.querySelector("#completed-toggle")?.getAttribute("aria-expanded") === "false"'),
      'fresh page with Completed collapsed');
    await js('document.querySelector("#completed-toggle").click()');
    await cards(expected);
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: frontendUrl });
  await waitFor(() => js('document.body.textContent.includes("No tasks yet")'), 'fresh core page');
  assert.equal(await js('document.title'), 'Todo++ - Command-Driven Task Management');
  assert.equal(await js('document.querySelector("h1").textContent'), 'Plan smarter. Do more');

  const expected = [
    { id: 1, title: 'Review Core Demo', status: 'completed', priority: 'high', dueDate: '2027-01-20', tags: ['school', 'demo'] },
    { id: 2, title: 'Prepare slides', status: 'pending', priority: 'low', dueDate: null, tags: ['slides'] },
  ];
  await submit('add "Review Core Demo" @high due 2027-01-20 #school #demo', 'Execute', 'Added task #1.');
  await cards([{ ...expected[0], status: 'pending' }]);
  const form = 'document.querySelector(".task-form-dialog form")';
  await js('document.querySelector(".task-form-trigger").click()');
  await waitFor(() => js(form + '?.contains(document.activeElement)'), 'GUI create form');
  await send('Input.insertText', { text: 'Prepare slides' });
  await js(form + '.querySelector("select").value = "low"; '
    + form + '.querySelector("select").dispatchEvent(new Event("change", { bubbles: true })); '
    + form + '.querySelector("input[type=text]").focus()');
  await send('Input.insertText', { text: 'slides' });
  await js(form + '.requestSubmit()');
  await cards([{ ...expected[0], status: 'pending' }, expected[1]]);
  await submit('done 1', 'Execute', 'Completed task #1.');
  await cards([expected[1]]);
  const saved = await fixture.snapshot();
  assert.deepEqual(saved.tasks.map(taskFields), expected);
  assert.deepEqual(saved.counters, [{ _id: 'taskId', sequence: 2 }]);

  await reload(expected);
  await first.stop();
  const restarted = backend(fixture, backendPort, frontendUrl);
  assert.notEqual(restarted.pid, first.pid);
  await restarted.ready();
  assert.deepEqual(expectSuccess(await fixture.request(frontendUrl, '/health')), { status: 'ok' });
  await reload(expected);
  assert.deepEqual(await fixture.snapshot(), saved);
  await screenshot('after-backend-restart');

  await submit('show 2', 'Execute', 'Found task #2.');
  await cards([expected[1]]);
  await submit('add "After restart"', 'Execute', 'Added task #3.');
  await submit('remove 2', 'Execute', 'Removed task #2.');
  await submit('add "After deletion"', 'Execute', 'Added task #4.');
  const continued = await fixture.snapshot();
  assert.deepEqual(continued.tasks.map(task => task.id), [1, 3, 4]);
  assert.deepEqual(continued.counters, [{ _id: 'taskId', sequence: 4 }]);

  await submit('done 3', 'Analyze', 'Analysis passed.');
  assert.deepEqual(await fixture.snapshot(), continued);
  // An independent writer changes current data while the console still displays its earlier analysis.
  assert.deepEqual(expectSuccess(await fixture.request(restarted.url, '/tasks/3', { method: 'DELETE' })), { id: 3 });
  const afterDelete = await fixture.snapshot();
  await submit('done 3', 'Execute', 'semantic stage');
  assert.deepEqual(await fixture.snapshot(), afterDelete);
  assert.equal(await js('document.querySelector("#tasklang-command").value'), 'done 3');
  assert.equal(chrome.exceptions.length, 0);
  await restarted.stop();
  console.log('Direct/proxied health and browser title passed. Both cards and stored fields survived reload and restart.');
  console.log('Graceful exits confirmed. IDs continued at 3 and 4, deletion did not reuse 2, and Execute rejected stale Analyze data.');
}, { timeout: 60_000 });

mongoTest('backend teardown terminates a child that stays alive after IPC disconnect', async (_t, fixture) => {
  const child = backend(fixture, await availablePort(), backendExample.FRONTEND_ORIGIN, {
    entryPoint: stalledEntry,
    graceMs: 750,
  });
  await child.ready();
  assert.deepEqual(await fixture.counters.find().toArray(), [{ _id: 'taskId', sequence: 0 }]);
  await assert.rejects(child.stop(), /exceeded the graceful shutdown deadline \(exit null, signal SIGKILL\)[\s\S]*Probe left its listener and writer open/);
  assert.throws(() => process.kill(child.pid, 0), { code: 'ESRCH' });
  await assertClosed(child.url + '/api/health');
});

test('Chrome startup failure removes the owned profile', async t => {
  let profile;
  let close;
  t.after(async () => {
    await close();
    assert.ok(profile);
    await assert.rejects(access(profile), { code: 'ENOENT' });
  });
  await assert.rejects(browser({ defer: cleanup => { close = cleanup; } }, {
    binary: join(artifacts, 'missing-chrome-executable'), artifacts,
    onProfile: path => { profile = path; },
  }), /Could not launch TODOPP_CHROME/);
});

test('an interrupted check and a closed page still allow browser cleanup', async t => {
  const chrome = await browser({ defer: close => t.after(close) }, { binary, artifacts });
  const { targetInfo } = await chrome.send('Target.getTargetInfo');
  await chrome.send('Target.createTarget', { url: 'about:blank' });
  await assert.rejects(waitFor(() => false, 'interrupted browser check', AbortSignal.timeout(25)), {
    name: 'AbortError',
  });
  // Leave the browser open with no usable connection to the original page target.
  const { success } = await chrome.send('Target.closeTarget', { targetId: targetInfo.targetId });
  assert.equal(success, true);
});
