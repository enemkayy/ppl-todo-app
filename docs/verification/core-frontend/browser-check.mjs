/** Exercise the built frontend in Chromium with a guarded MongoDB fixture (DESIGN.md). */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createApp } from '../../../backend/src/app.js';
import { mongoTest } from '../../../backend/tests/fixtures/mongoHttp.js';
import { formatDate, getToday } from '../../../frontend/src/utils/formatDate.js';

const dist = fileURLToPath(new URL('../../../frontend/dist', import.meta.url));
const artifacts = resolve(process.env.TODOPP_BROWSER_ARTIFACTS || join(dist, 'browser-evidence'));
const binary = process.env.TODOPP_CHROME;
const list = '/api/tasks';
const execute = '/api/dsl/execute';
const analyze = '/api/dsl/analyze';
const failRead = { status: 500, body: { ok: false, error: { code: 'INTERNAL_ERROR', message: 'Fixture list failure.' } } };

assert.equal(process.env.MONGODB_URI, 'mongodb://127.0.0.1:27017/todopp_test');
assert.ok(binary, 'Set TODOPP_CHROME to a Chrome or Chromium executable.');
await access(join(dist, 'index.html'));
await mkdir(artifacts, { recursive: true });

/** Wait for browser state or fixture traffic. */
async function waitFor(check, label) {
  for (let attempts = 0; attempts < 250; attempts++) {
    const result = await check();
    if (result) return result;
    await delay(30);
  }
  throw Error('Timed out: ' + label);
}

/** Start a temporary Chrome profile and connect to DevTools. */
async function browser(fixture) {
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
  fixture.defer(async () => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ id: 999999, method: 'Browser.close' }));
      await Promise.race([exited, delay(2000)]);
      socket.close();
    }
    if (child.pid && child.exitCode === null && child.signalCode === null) child.kill();
    if (child.pid) await exited;
    assert.equal(dirname(resolve(profile)), tempRoot);
    assert.match(basename(profile), /^todopp-browser-[a-zA-Z0-9]+$/);
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });
  const port = await Promise.race([launchFailed, waitFor(async () => {
    try { return Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }, 'DevTools port')]);
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await once(socket, 'open');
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

/** Serve Vite output and the real app with explicit one-shot HTTP gates. */
async function fixtureServer(fixture, taskService) {
  const app = createApp({ frontendOrigin: 'http://127.0.0.1', appTimezone: 'Asia/Ho_Chi_Minh', taskService });
  const gates = new Set();
  const traffic = [];
  let closing = false;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
  const server = createServer(async (req, res) => {
    if (req.url.startsWith('/api/')) {
      traffic.push(req.method + ' ' + req.url);
      const gate = [...gates].find(gate => !gate.seen && gate.path === req.url && gate.method === req.method);
      if (!gate) return app(req, res);
      gate.seen = true;
      const override = await gate.resume.promise;
      gates.delete(gate);
      if (closing || res.destroyed) return;
      if (!override) return app(req, res);
      res.writeHead(override.status ?? 200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(override.body));
    }
    try {
      const path = resolve(dist, '.' + (req.url === '/' ? '/index.html' : req.url.split('?')[0]));
      assert.ok(path.startsWith(dist + sep));
      const contents = await readFile(path);
      res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' });
      res.end(contents);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  fixture.defer(async () => {
    closing = true;
    for (const gate of gates) gate.resume.resolve();
    // Drain Express responses before the MongoDB fixture closes its writers.
    await new Promise((done, fail) => server.close(error => error ? fail(error) : done()));
  });

  /** Hold a matching request until the test releases or replaces its response. */
  function hold(method, path) {
    const gate = { method, path, seen: false, resume: Promise.withResolvers() };
    gates.add(gate);
    return {
      /** Wait for the request so timing faults fail with a useful assertion. */
      get started() { return waitFor(() => gate.seen, method + ' ' + path); },
      release: gate.resume.resolve,
    };
  }
  return { url: 'http://127.0.0.1:' + server.address().port, hold, traffic };
}

// Find the page's hook bindings from current React props for supplementary contract checks.
const bindings = '(function(){const root=document.querySelector("#root");const key=Object.keys(root).find(k=>k.startsWith("__reactContainer$"));'
  + 'function find(f){for(;f;f=f.sibling){const v=f.memoizedProps?.taskView;if(v?.groups&&v?.executeWithTasks)return v;'
  + 'if(f.child){const match=find(f.child);if(match)return match;}}}return find(root[key].stateNode.current)})()';

mongoTest('TaskLang paste regression', async (_t, fixture) => {
  const { service } = await fixture.open();
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture);
  const { js, key, send } = chrome;
  const input = 'document.querySelector("#tasklang-command")';
  const feedback = 'document.querySelector("#command-feedback")';

  /** Dispatch clipboard data without accessing the system clipboard, then let Chromium insert allowed text. */
  async function paste(text, attemptSubmit = false) {
    const accepted = await js(`
      (() => {
        const input = ${input};
        input.focus();
        input.select();
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', ${JSON.stringify(text)});
        const accepted = input.dispatchEvent(new ClipboardEvent('paste', {
          clipboardData, bubbles: true, cancelable: true,
        }));
        if (${attemptSubmit}) input.form.requestSubmit();
        return accepted;
      })()
    `);
    if (accepted) await send('Input.insertText', { text });
    return accepted;
  }

  /** Read the actual request body captured by Chromium for one console action. */
  function submittedCommand(path) {
    const request = chrome.requests.findLast(entry => entry.url === host.url + path);
    return JSON.parse(request.postData).command;
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 680, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body.textContent.includes("No tasks yet")'), 'initial task collection');
  const before = await fixture.snapshot();
  const requestsBefore = host.traffic.length;
  const draft = 'add "Existing draft"';
  assert.equal(await paste(draft), true);

  for (const lineBreak of ['\n', '\r\n', '\r']) {
    assert.equal(await paste('add "A' + lineBreak + 'B"', true), false);
    assert.equal(await js(input + '.value'), draft);
    assert.equal(await js(input + '.getAttribute("aria-invalid")'), 'true');
    assert.match(await js(input + '.getAttribute("aria-describedby")'), /\bcommand-feedback\b/);
    assert.equal(await js(feedback + '.getAttribute("role")'), 'status');
    assert.match(await js(feedback + '.textContent'), /Multiline paste was rejected/);
    assert.equal(await js('[...document.querySelectorAll(".command-actions button")].every(button => button.disabled)'), true);
    await key('Enter', 'Enter', 13);
    await js('document.querySelectorAll(".command-actions button").forEach(button => button.click())');
  }
  // If the frontend accidentally submitted, the browser will have queued an HTTP request.
  assert.deepEqual(chrome.requests.filter(request => request.url.includes('/api/dsl/')), []);
  assert.equal(host.traffic.length, requestsBefore);
  assert.deepEqual(await fixture.snapshot(), before);
  await chrome.screenshot('multiline-paste-rejected');
  console.log('Verified LF, CRLF, and CR paste rejection, accessible feedback, and zero requests or writes from Enter, clicks, and immediate form submission.');

  const title = 'Café ☕ "quote" \\ path';
  const command = ' \tadd ' + JSON.stringify(title) + '\t@high  ';
  assert.equal(await paste(command), true);
  assert.equal(await js(input + '.value'), command);
  assert.equal(await js(input + '.hasAttribute("aria-invalid")'), false);
  await js('document.querySelector(".command-actions button").click()');
  await waitFor(() => js(feedback + '.textContent.includes("Analysis passed.")'), 'successful Analyze');
  assert.equal(submittedCommand(analyze), command);
  assert.deepEqual(await fixture.snapshot(), before);

  await key('Enter', 'Enter', 13);
  await waitFor(() => js(feedback + '.textContent.includes("Added task #1.")'), 'successful Execute');
  assert.equal(submittedCommand(execute), command);
  const committed = await fixture.snapshot();
  assert.deepEqual(committed.tasks.map(task => task.title), [title]);
  assert.equal(committed.counters[0].sequence, before.counters[0].sequence + 1);
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified exact valid paste text through Analyze and Execute, including spaces, tabs, Unicode, and TaskLang escapes.');
}, { timeout: 40_000 });

mongoTest('core frontend browser walkthrough', async (_t, fixture) => {
  const { service } = await fixture.open();
  let failLookup = false;
  const host = await fixtureServer(fixture, { ...service,
    /** Inject a semantic infrastructure failure when requested. */
    getTaskById(id) { if (failLookup) throw Error('Injected semantic lookup failure'); return service.getTaskById(id); },
  });
  const chrome = await browser(fixture);
  const { js, send, key, screenshot } = chrome;
  const q = JSON.stringify;
  const markup = selector => 'document.querySelector(' + q(selector) + ')';
  const read = selector => js(markup(selector) + '?.textContent ?? ""');
  const click = selector => js(markup(selector) + '.click()');
  const press = label => js('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()===' + q(label) + ').click()');
  const view = expression => js(bindings + '.' + expression);
  const idle = () => waitFor(() => js('!' + bindings + '.isLoading && !document.querySelector(".button-primary").disabled'), 'idle');
  const feedback = message => waitFor(async () => (await read('.command-feedback')).includes(message), message);
  const listMessage = message => waitFor(async () => (await read('.task-list')).includes(message), message);
  const ids = region => js('[...document.querySelectorAll(' + q(region + ' .task-id') + ')].map(n=>Number(n.textContent.slice(1)))');
  const stages = () => js('[...document.querySelectorAll(".stage-status")].map(n=>n.textContent)');
  const selected = '.task-list';
  const pending = 'section[aria-label="Pending tasks"]';
  const completed = '#completed-tasks';

  /** Edit the controlled input through the native DOM setter. */
  async function enter(command) {
    await js('(function(){const input=document.querySelector("#tasklang-command");'
      + 'Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,' + q(command) + ');'
      + 'input.dispatchEvent(new Event("input",{bubbles:true}));})()');
  }

  /** Run a command using controls in the built application. */
  async function run(command, action, message) { await enter(command); await press(action); await feedback(message); }

  /** Check range, page count, boundary controls, and current-page indication. */
  async function page(group, label, number, count) {
    const a = (number - 1) * 10 + 1, b = Math.min(number * 10, count);
    assert.equal(await read(group + ' .task-pagination p'), 'Showing ' + a + '–' + b + ' of ' + count + (count === 1 ? ' task' : ' tasks'));
    const nav = 'nav[aria-label="' + label + ' task pages"]';
    assert.equal(await js('Boolean(' + markup(nav) + ')'), count > 10);
    if (count <= 10) return;
    assert.equal(await read(nav + ' [aria-current="page"]'), String(number));
    assert.equal(await js(markup(nav + ' button:first-child') + '.disabled'), number === 1);
    assert.equal(await js(markup(nav + ' button:last-child') + '.disabled'), number === Math.ceil(count / 10));
    assert.ok(await js('document.querySelectorAll(' + q(nav + ' button') + ').length<=9'));
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1060, deviceScaleFactor: 1, mobile: false });
  const initial = host.hold('GET', list);
  await send('Page.navigate', { url: host.url });
  await initial.started;
  await listMessage('Loading tasks');
  assert.equal(await js('document.title'), 'Todo++ - Command-Driven Task Management');
  assert.match(await read('h1'), /Make today productive/);
  assert.equal(await js('document.querySelector(".details-toggle").getAttribute("aria-expanded")'), 'false');
  initial.release(failRead);
  await listMessage('Unable to load the task list');
  await press('Retry task list');
  await idle();
  assert.match(await read(selected), /No tasks yet/);
  assert.deepEqual(await view('counts'), { total: 0, pending: 0, completed: 0 });
  assert.equal(await view('completionPercent'), 0);
  assert.equal(getToday(new Date('2026-12-16T17:00:00Z')), '2026-12-17');
  assert.equal(getToday(new Date('2026-12-16T16:59:59Z')), '2026-12-16');
  assert.equal(formatDate('0001-01-02'), 'Jan 2, 1');
  console.log('Verified initial loading, list failure and retry, empty collection, and timezone boundary.');

  const noWrites = await fixture.snapshot();
  await run('  add "Study PPL" @high in 3d #school  ', 'Analyze', 'Analysis passed.');
  assert.deepEqual(await stages(), Array(4).fill('passed'));
  assert.match(await read('.token-table'), /EOF/);
  assert.match(await read('.analysis-stage:nth-child(2)'), /\(program/);
  assert.match(await read('.analysis-stage:nth-child(3)'), /CreateTask/);
  assert.deepEqual(JSON.parse(chrome.requests.find(req => req.url.endsWith(analyze)).postData),
    { command: '  add "Study PPL" @high in 3d #school  ' });
  await run('list;!', 'Execute', 'lexical stage');
  assert.equal(await js('document.querySelectorAll(".command-feedback li").length'), 2);
  assert.match(await read('.command-feedback li:first-child'), /column 4/);
  assert.match(await read('.command-feedback li:last-child'), /column 5/);
  assert.equal(await js('document.querySelector("#tasklang-command").value'), 'list;!');
  assert.deepEqual(await stages(), ['failed', 'skipped', 'skipped', 'skipped']);
  await run('', 'Analyze', 'syntax stage');
  assert.deepEqual(JSON.parse(chrome.requests.filter(req => req.url.endsWith(analyze)).at(-1).postData), { command: '' });
  assert.match(await read('.analysis-stage:nth-child(2)'), /Recovered parse tree/);
  assert.match(await read('.analysis-stage:nth-child(3)'), /AST unavailable/);
  await run('add "" @urgent', 'Execute', 'semantic stage');
  assert.deepEqual(await js('[...document.querySelectorAll(".semantic-errors code")].map(n=>n.textContent)'), ['SEM-01', 'SEM-02']);
  failLookup = true;
  await run('show 1', 'Analyze', 'semantic stage');
  assert.match(await read('.analysis-stage:nth-child(4)'), /failedSemantic result unavailable/);
  failLookup = false;
  assert.deepEqual(await fixture.snapshot(), noWrites);
  console.log('Verified raw input, EOF, real artifacts, ordered lexical and semantic errors, recovered syntax tree, and task/counter no-writes. Semantic infrastructure failure used an injected exception.');

  await enter('add "Study PPL" @high in 3d #school');
  await js('document.querySelector("#tasklang-command").focus()');
  await key('Enter', 'Enter', 13);
  try { await feedback('Added task #1.'); } catch (error) {
    console.log('Key state', await js('({focus:document.activeElement.id, input:document.querySelector("#tasklang-command").value, executeDisabled:document.querySelector(".button-primary").disabled})'), host.traffic, await read('.command-feedback'));
    throw error;
  }
  await idle();
  assert.match(await read(selected), /Study PPL/);
  assert.match(await read(selected), /#school/);
  assert.ok(await js('document.querySelector(".task-card time").dateTime'));
  assert.match(await read(selected), /Completed tasks \(0\)/);
  assert.equal(await js('Boolean(document.querySelector("#completed-toggle"))'), false);
  await run('list', 'Execute', 'Found 1 task.');
  await run('show 1', 'Execute', 'Found task #1.');
  assert.deepEqual(await ids(selected), [1]);
  await run('edit 1 "Prepare PPL" no due no tags', 'Execute', 'Updated task #1.');
  await idle();
  assert.equal(await view('viewKind'), 'all');
  assert.equal(await js('Boolean(document.querySelector(".task-card time"))'), false);
  await run('done 1', 'Execute', 'Completed task #1.');
  await idle();
  assert.equal(await view('completedExpanded'), false);
  await run('filter completed @high', 'Execute', 'Found 1 task.');
  assert.deepEqual(await view('criteria'), { status: 'completed', priority: 'high' });
  assert.equal(await js('getComputedStyle(document.querySelector(".completed-title")).textDecorationLine'), 'line-through');
  assert.equal(await js('Boolean(document.querySelector("#completed-toggle"))'), false);
  await run('filter pending', 'Execute', 'Found 0 tasks.');
  assert.deepEqual(await view('criteria'), { status: 'pending' });
  assert.match(await read(selected), /No tasks match this filter/);
  await run('show 1', 'Execute', 'Found task #1.');
  assert.equal(await view('viewKind'), 'selected');
  assert.equal(await js('Boolean(document.querySelector(".task-pagination"))'), false);
  await press('Return to All');
  assert.equal(await view('viewKind'), 'all');
  await run('reopen 1', 'Execute', 'Reopened task #1.');
  await idle();
  await run('remove 1', 'Execute', 'Removed task #1.');
  await idle();
  assert.equal((await fixture.snapshot()).tasks.length, 0);
  console.log('Verified all eight TaskLang commands, actual task metadata, Return to All, selected and Completed-only views, and live resets.');

  const pendingIds = [], completedIds = [];
  /** Seed both real groups with balanced priorities and ascending IDs. */
  async function grow(count) {
    while (pendingIds.length < count) {
      const number = pendingIds.length + 1, priority = number % 3 === 0 ? 'low' : 'high';
      const p = await service.createTask({ title: 'Review PPL notes ' + number, priority, tags: ['school'] });
      const c = await service.createTask({ title: 'TaskLang practice ' + number, priority, dueDate: '2026-12-26' });
      await service.updateTaskStatus(c.id, 'completed');
      pendingIds.push(p.id);
      completedIds.push(c.id);
    }
  }
  await press('Hide Details');
  for (const count of [1, 10, 11, 20, 21]) {
    await grow(count);
    await run('list', 'Execute', 'Found ' + count * 2 + ' tasks.');
    assert.equal(await view('completedExpanded'), false);
    await page(pending, 'Pending', 1, count);
    await click('#completed-toggle');
    await page(completed, 'Completed', 1, count);
    if (count > 10) {
      await click('button[aria-label="Next completed page"]');
      assert.equal(await view('groups.pending.page'), 1);
      await click('button[aria-label="Next pending page"]');
      await page(pending, 'Pending', 2, count);
      await page(completed, 'Completed', 2, count);
      const last = Math.ceil(count / 10);
      await click('button[aria-label="Pending page ' + last + '"]');
      await click('button[aria-label="Completed page ' + last + '"]');
      await page(pending, 'Pending', last, count);
      await page(completed, 'Completed', last, count);
    }
  }
  await grow(121);
  await run('list', 'Execute', 'Found 242 tasks.');
  const beforeNav = host.traffic.length, persistedBeforeNav = await fixture.snapshot();
  await js('document.querySelector("#completed-toggle").focus()');
  await key('Enter', 'Enter', 13);
  assert.equal(await view('completedExpanded'), true);
  assert.equal(await js('document.activeElement.id'), 'completed-toggle');
  assert.equal(await js('document.activeElement.matches(":focus-visible")'), true);
  assert.equal(await js('getComputedStyle(document.activeElement).outlineStyle'), 'solid');
  await key(' ', 'Space', 32);
  assert.equal(await view('completedExpanded'), false);
  assert.equal(await js('document.querySelector("#completed-tasks").hidden'), true);
  await key('Enter', 'Enter', 13);
  await js('document.querySelector(' + q('button[aria-label="Pending page 2"]') + ').focus()');
  await key('Enter', 'Enter', 13);
  await page(pending, 'Pending', 2, 121);
  assert.equal(await js('document.activeElement.getAttribute("aria-current")'), 'page');
  await click('button[aria-label="Previous pending page"]');
  for (const [name, region, expected] of [['Pending', pending, pendingIds], ['Completed', completed, completedIds]]) {
    const walked = [];
    for (let number = 1; number <= 13; number++) {
      await page(region, name, number, 121);
      if (number === 7) assert.match(await read('nav[aria-label="' + name + ' task pages"]'), /…/);
      walked.push(...await ids(region));
      if (number < 13) await click('button[aria-label="Next ' + name.toLowerCase() + ' page"]');
    }
    assert.deepEqual(walked, expected);
  }
  await click('button[aria-label="Previous completed page"]');
  await click('#completed-toggle');
  await click('#completed-toggle');
  assert.equal(await view('groups.pending.page'), 13);
  assert.equal(await view('groups.completed.page'), 12);
  assert.equal(host.traffic.length, beforeNav);
  assert.deepEqual(await fixture.snapshot(), persistedBeforeNav);
  console.log('Verified 0/1/10/11/20/21 and 121 per group, exact ID traversal, page controls, keyboard disclosure and focus, plus zero requests and writes.');

  await run('filter @high', 'Execute', 'Found 162 tasks.');
  assert.deepEqual(await view('criteria'), { priority: 'high' });
  assert.deepEqual(await view('counts'), { total: 242, pending: 121, completed: 121 });
  assert.equal(await view('completionPercent'), 50);
  assert.equal(await view('groups.pending.count'), 81);
  assert.equal(await view('groups.completed.count'), 81);
  assert.equal(await view('completedExpanded'), false);
  await click('#completed-toggle');
  await click('button[aria-label="Next completed page"]');
  await click('button[aria-label="Next pending page"]');
  await run('list', 'Analyze', 'Analysis passed.');
  assert.equal(await view('groups.pending.page'), 2);
  assert.equal(await view('groups.completed.page'), 2);
  assert.equal(await view('completedExpanded'), true);
  await js('window.scrollTo(0,0)'); await screenshot('desktop-tasklang-details');
  const target = completedIds.at(-1);
  await run('show ' + target, 'Execute', 'Found task #' + target + '.');
  assert.deepEqual(await ids(selected), [target]);
  assert.deepEqual(await view('counts'), { total: 242, pending: 121, completed: 121 });
  await view('onFiltersChange({status:"pending",priority:"low"})');
  assert.deepEqual(await view('criteria'), { status: 'pending', priority: 'low' });
  assert.equal(await view('groups.pending.count'), 40);
  assert.equal(await js('Boolean(document.querySelector("#completed-toggle"))'), false);
  await view('onFiltersChange({priority:"high"})');
  assert.deepEqual(await view('criteria'), { priority: 'high' });
  await click('#completed-toggle');
  await click('button[aria-label="Next completed page"]');
  await click('button[aria-label="Next pending page"]');
  const priorInvalid = await fixture.snapshot();
  await run('remove 9000', 'Execute', 'semantic stage');
  assert.equal(await view('groups.pending.page'), 2);
  assert.equal(await view('groups.completed.page'), 2);
  assert.equal(await view('completedExpanded'), true);
  assert.deepEqual(await fixture.snapshot(), priorInvalid);
  await fixture.db.command({ collMod: 'tasks', validator: { title: { $ne: 'Browser dispatch blocked' } } });
  await run('add "Browser dispatch blocked"', 'Execute', 'execution stage');
  assert.deepEqual(await stages(), Array(4).fill('passed'));
  assert.deepEqual(await view('criteria'), { priority: 'high' });
  assert.equal(await view('groups.completed.page'), 2);
  const dispatchFailure = await fixture.snapshot();
  assert.deepEqual(dispatchFailure.tasks, priorInvalid.tasks);
  assert.equal(dispatchFailure.counters[0].sequence, priorInvalid.counters[0].sequence + 1);
  await fixture.db.command({ collMod: 'tasks', validator: {} });
  console.log('Verified full-collection statistics, priority/status replacement, Analyze and mutation failure preserving pages, and an actual MongoDB execution rejection retaining all passed stages.');

  const delayedAnalyze = host.hold('POST', analyze), analyzeStart = host.traffic.length;
  await enter('  list  ');
  await press('Analyze');
  await delayedAnalyze.started;
  assert.equal(await js('[...document.querySelectorAll(".command-actions button")].every(b=>b.disabled)'), true);
  await press('Analyze');
  await press('Execute');
  assert.equal(host.traffic.length, analyzeStart + 1);
  await enter('show 1');
  await enter('  list  ');
  delayedAnalyze.release();
  await idle();
  assert.equal(await read('.command-feedback'), '');
  assert.match(await read('#analysis-details'), /Analysis is unavailable/);
  assert.deepEqual(await view('criteria'), { priority: 'high' });
  const delayedFilter = host.hold('POST', execute);
  await enter('filter pending');
  await press('Execute');
  await delayedFilter.started;
  await click('button[aria-label="Next pending page"]');
  delayedFilter.release();
  await idle();
  assert.deepEqual(await view('criteria'), { priority: 'high' });
  assert.equal(await view('groups.pending.page'), 3);
  assert.match(await read('.command-feedback'), /Found 121 tasks/);
  const delayedWrite = host.hold('POST', execute);
  await enter('add "Stale output still saved"');
  await press('Execute');
  await delayedWrite.started;
  const writeStart = host.traffic.length;
  await enter('show 1');
  await enter('add "Stale output still saved"');
  delayedWrite.release();
  await idle();
  assert.equal(await read('.command-feedback'), '');
  assert.deepEqual(host.traffic.slice(writeStart), ['GET ' + list]);
  assert.deepEqual(await view('criteria'), {});
  assert.equal(await view('viewKind'), 'all');
  assert.equal(await view('groups.pending.page'), 1);
  assert.equal(await view('groups.completed.page'), 1);
  assert.equal(await view('completedExpanded'), false);
  assert.equal((await fixture.snapshot()).tasks.at(-1).title, 'Stale output still saved');
  console.log('Verified duplicate submission prevention, restored input revisions, later task presentation, and refresh after a stale in-flight mutation.');

  const badRefresh = host.hold('GET', list);
  await run('add "Retain this success"', 'Execute', 'Added task #');
  await badRefresh.started;
  badRefresh.release(failRead);
  await listMessage('The task list may be out of date');
  assert.match(await read('.command-feedback'), /Added task #/);
  await click('button[aria-label="Pending page 13"]');
  await click('#completed-toggle');
  await click('button[aria-label="Completed page 13"]');
  for (const id of [...pendingIds.slice(20), ...completedIds.slice(20)]) await service.deleteTask(id);
  const retryStart = host.traffic.length, beforeRetry = await fixture.snapshot();
  await press('Retry task list');
  await idle();
  assert.deepEqual(host.traffic.slice(retryStart), ['GET ' + list]);
  assert.deepEqual(await fixture.snapshot(), beforeRetry);
  assert.equal(await view('groups.pending.page'), 3);
  assert.equal(await view('groups.completed.page'), 2);
  assert.equal(await view('completedExpanded'), true);
  assert.match(await read('.command-feedback'), /Added task #/);
  assert.doesNotMatch(await read(selected), /out of date/);
  console.log('Verified independent mutation success, failed-refresh feedback, read-only retry, and clamping of both group pages.');

  const superseded = host.hold('GET', list);
  await js('void (' + bindings + '.retry())');
  await superseded.started;
  const replacement = host.hold('GET', list);
  await js('void (' + bindings + '.retry())');
  await replacement.started;
  superseded.release(failRead);
  await delay(150);
  assert.equal(await view('isLoading'), true);
  assert.equal(await view('listError'), null);
  replacement.release();
  await idle();

  const older = host.hold('GET', list);
  await js('void (' + bindings + '.retry())');
  await older.started;
  await run('add "Newer list wins"', 'Execute', 'Added task #');
  await idle();
  const newerCounts = await view('counts');
  older.release({ body: { ok: true, data: [] } });
  await delay(150);
  assert.deepEqual(await view('counts'), newerCounts);
  assert.equal(await view('viewKind'), 'all');
  assert.equal(await view('listError'), null);
  console.log('Verified out-of-order collection responses cannot overwrite newer collection or clear newer loading.');

  await view('onFiltersChange({priority:"high"})');
  await click('#completed-toggle');
  await click('button[aria-label="Next pending page"]');
  const preservation = await fixture.snapshot();
  const invalidGui = await view('createTask({title:""})');
  assert.equal(invalidGui.error.code, 'INVALID_REQUEST');
  assert.deepEqual(await view('criteria'), { priority: 'high' });
  assert.equal(await view('groups.pending.page'), 2);
  assert.equal(await view('completedExpanded'), true);
  assert.deepEqual(await fixture.snapshot(), preservation);

  const guiFault = host.hold('GET', list);
  const created = await view('createTask({title:"Shared REST interface"})');
  assert.equal(created.ok, true);
  await guiFault.started;
  guiFault.release(failRead);
  await listMessage('The task list may be out of date');
  assert.equal(await view('viewKind'), 'all');
  assert.equal(await view('groups.pending.page'), 1);
  assert.equal(await view('completedExpanded'), false);
  await press('Retry task list');
  await idle();
  const id = created.data.id;
  const missing = await view('updateTask(9000,{title:"Missing"})');
  assert.deepEqual(Object.keys(missing).sort(), ['error', 'ok']);
  assert.equal(missing.error.code, 'TASK_NOT_FOUND');
  assert.equal((await view('updateTask(' + id + ',{title:"Shared saved"})')).data.title, 'Shared saved');
  assert.equal((await view('setTaskStatus(' + id + ',"completed")')).data.status, 'completed');
  assert.deepEqual(await view('deleteTask(' + id + ')'), { ok: true, data: { id } });
  await idle();
  console.log('Verified supplementary hook callbacks and outcomes against Task REST via browser inspection bindings.');

  await run('list', 'Execute', 'Found 43 tasks.');
  await press('Hide Details');
  await click('button[aria-label="Pending page 3"]');
  assert.equal(await js('document.fonts.check("16px Inter")'), true);
  await js('window.scrollTo(0,0)'); await screenshot('desktop-core-list');
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 920, deviceScaleFactor: 1, mobile: false });
  await run('add "" @urgent', 'Analyze', 'semantic stage');
  assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true);
  await js('window.scrollTo(0,0)'); await screenshot('narrow-core-analysis');
  await press('Hide Details');
  await click('#completed-toggle');
  await click('button[aria-label="Pending page 2"]');
  await js('document.querySelector(".task-pagination").scrollIntoView({block:"center"})');
  assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true);
  await screenshot('narrow-core-pagination');
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified desktop and 360px narrow views, and no Chrome runtime exceptions across ' + host.traffic.length + ' API requests.');
}, { timeout: 120_000 });
