/** Drive verification pages with a temporary Chromium profile and native DevTools. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

/**
 * @param {Function} check Poll until this callback returns a truthy result.
 * @param {string} label Assertion context on timeout.
 * @param {AbortSignal} [signal] Cancel polling if the owned resource fails to start.
 * @returns {Promise<unknown>} First truthy result.
 */
export async function waitFor(check, label, signal) {
  for (let attempts = 0; attempts < 250; attempts++) {
    signal?.throwIfAborted();
    const result = await check();
    if (result) return result;
    await delay(30, undefined, { signal });
  }
  throw Error('Timed out: ' + label);
}

/**
 * Start Chrome with an owned profile and register shutdown before connecting.
 * @param {{defer: Function}} fixture Scope that owns the process and profile.
 * @param {{binary: string, artifacts: string, onProfile?: Function}} options Launch and evidence settings.
 * @returns {Promise<object>} Page DevTools controls and captured traffic.
 */
export async function browser(fixture, { binary, artifacts, onProfile }) {
  const tempRoot = resolve(tmpdir());
  const profile = await mkdtemp(join(tempRoot, 'todopp-browser-'));
  const child = spawn(binary, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile, 'about:blank'],
  { windowsHide: true, stdio: 'ignore' });
  const exited = once(child, 'close');
  const launchFailed = once(child, 'error').then(([error]) => {
    throw new Error('Could not launch TODOPP_CHROME.', { cause: error });
  });
  void exited.catch(() => {});
  let socket;
  let port;
  let browserTarget;
  fixture.defer(async () => {
    if (browserTarget && child.exitCode === null && child.signalCode === null) {
      try {
        // Use the owned profile's browser target even if the page target has closed.
        const control = new WebSocket(browserTarget);
        try {
          await once(control, 'open', { signal: AbortSignal.timeout(2000) });
          control.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
          await Promise.race([exited, delay(2000, undefined, { ref: false })]);
        } finally {
          control.close();
        }
      } catch {
        // If DevTools is unreachable, terminate only the child started by this fixture.
      }
    }
    socket?.close();
    if (child.pid && child.exitCode === null && child.signalCode === null) child.kill();
    if (child.pid) {
      const status = await Promise.race([exited, delay(5000, undefined, { ref: false })]);
      assert.ok(status, 'Chrome process shutdown could not be confirmed for ' + profile);
    }
    if (port) {
      await assert.rejects(fetch('http://127.0.0.1:' + port + '/json/version', {
        signal: AbortSignal.timeout(2000),
      }), error => error.cause?.code === 'ECONNREFUSED');
    }
    assert.equal(dirname(resolve(profile)), tempRoot);
    assert.match(basename(profile), /^todopp-browser-[a-zA-Z0-9]+$/);
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    await assert.rejects(access(profile), { code: 'ENOENT' });
  });
  onProfile?.(profile);
  const startup = new AbortController();
  try {
    const endpoint = await Promise.race([launchFailed, waitFor(async () => {
      try {
        const contents = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
        const [port, target] = contents.split(/\r?\n/);
        if (/^\d+$/.test(port) && /^\/devtools\/browser\/[a-f0-9-]+$/.test(target)) return { port, target };
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }, 'DevTools port', startup.signal)]);
    port = endpoint.port;
    browserTarget = 'ws://127.0.0.1:' + port + endpoint.target;
  } finally {
    startup.abort();
  }
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list', {
    signal: AbortSignal.timeout(2000),
  })).json();
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await once(socket, 'open', { signal: AbortSignal.timeout(2000) });
  const waiting = new Map();
  const requests = [];
  const exceptions = [];
  let nextId = 0;
  socket.addEventListener('message', ({ data }) => {
    const event = JSON.parse(data);
    if (event.method === 'Network.requestWillBeSent') requests.push(event.params.request);
    if (event.method === 'Runtime.exceptionThrown') exceptions.push(event.params.exceptionDetails);
    const pending = waiting.get(event.id);
    if (event.error) pending?.reject(Error(JSON.stringify(event.error)));
    else pending?.resolve(event.result);
  });

  /** Exchange one command with Chrome. */
  async function send(method, params = {}) {
    const id = ++nextId;
    const pending = Promise.withResolvers();
    waiting.set(id, pending);
    const timer = setTimeout(() => pending.reject(Error('CDP timeout: ' + method)), 8000);
    try {
      socket.send(JSON.stringify({ id, method, params }));
      return await pending.promise;
    } finally { clearTimeout(timer); waiting.delete(id); }
  }

  /** Evaluate a check inside the rendered browser. */
  async function js(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description || reply.exceptionDetails.text);
    return reply.result.value;
  }

  /** Send a genuine keyboard press. */
  async function key(value, code, windowsVirtualKeyCode) {
    const input = { key: value, code, windowsVirtualKeyCode };
    const text = value === 'Enter' ? '\r' : value === ' ' ? ' ' : undefined;
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...input, text, unmodifiedText: text, nativeVirtualKeyCode: windowsVirtualKeyCode });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...input });
  }

  /** Save a PNG of the current viewport. */
  async function screenshot(name) {
    await js('document.fonts.ready.then(() => true)');
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(artifacts, name + '.png'), Buffer.from(data, 'base64'));
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  return { send, js, key, screenshot, requests, exceptions };
}
