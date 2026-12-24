/** Exercise the overview, toolbar, and DSL Guide (DASH-01–DASH-06) with the real Express app and a guarded MongoDB fixture. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { access, mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../../backend/src/app.js';
import { mongoTest } from '../../../backend/tests/fixtures/mongoHttp.js';
import { browser, waitFor } from '../core-frontend/browser.mjs';

const dist = fileURLToPath(new URL('../../../frontend/dist', import.meta.url));
const artifacts = resolve(process.env.TODOPP_BROWSER_ARTIFACTS || join(dist, 'browser-evidence'));
const binary = process.env.TODOPP_CHROME;
const list = '/api/tasks';
const execute = '/api/dsl/execute';
const analyze = '/api/dsl/analyze';
const failRead = { status: 500, body: { ok: false, error: { code: 'INTERNAL_ERROR', message: 'Fixture list failure.' } } };
const q = JSON.stringify;

assert.equal(process.env.MONGODB_URI, 'mongodb://127.0.0.1:27017/todopp_test');
assert.ok(binary, 'Set TODOPP_CHROME to a Chrome or Chromium executable.');
await access(join(dist, 'index.html'));
await mkdir(artifacts, { recursive: true });

/** Serve the Vite build and the real app, with one-shot gates that hold or replace API responses. */
async function fixtureServer(fixture, taskService) {
  const app = createApp({ frontendOrigin: 'http://127.0.0.1', appTimezone: 'Asia/Ho_Chi_Minh', taskService });
  const gates = new Set();
  const traffic = [];
  let closing = false;
  const types = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp',
  };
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

  /** Hold the next matching request until the check releases it or replaces its response. */
  function hold(method, path) {
    const gate = { method, path, seen: false, resume: Promise.withResolvers() };
    gates.add(gate);
    return {
      /** Wait until the browser has sent the held request. */
      get started() { return waitFor(() => gate.seen, method + ' ' + path); },
      release: gate.resume.resolve,
    };
  }
  return { url: 'http://127.0.0.1:' + server.address().port, hold, traffic };
}

// Read the shared task-view bindings from React props without adding test hooks to production code.
const bindings = '(function(){const root=document.querySelector("#root");const key=Object.keys(root).find(k=>k.startsWith("__reactContainer$"));'
  + 'function find(f){for(;f;f=f.sibling){const v=f.memoizedProps?.taskView;if(v?.groups&&v?.executeWithTasks)return v;'
  + 'if(f.child){const match=find(f.child);if(match)return match;}}}return find(root[key].stateNode.current)})()';

/** Bind the page helpers shared by every case to one browser and fixture server. */
function driver(chrome) {
  const { js, key, send } = chrome;
  const view = expression => js(bindings + '.' + expression);
  const text = selector => js('document.querySelector(' + q(selector) + ')?.textContent ?? null');
  const idle = () => waitFor(() => js('!' + bindings + '.isLoading && ' + bindings + '.pendingOperation === null'), 'idle list');
  const tab = label => '[...document.querySelectorAll(".status-tabs button")].find(b => b.textContent.startsWith(' + q(label) + '))';
  const button = label => '[...document.querySelectorAll("button")].find(b => b.textContent.trim() === ' + q(label) + ')';
  const buttons = label => js('[...document.querySelectorAll("button")].filter(b => b.textContent.trim() === ' + q(label) + ').length');
  const priority = 'document.querySelector("select.priority-filter")';
  return {
    view, text, idle, tab, button, buttons, priority,
    /** Read the tab labels, the pressed tab, and the selected priority together. */
    toolbar: () => js('({ tabs: [...document.querySelectorAll(".status-tabs button")].map(b => b.textContent),'
      + ' pressed: [...document.querySelectorAll(".status-tabs button[aria-pressed=true]")].map(b => b.textContent.split(" ")[0]),'
      + ' priority: ' + priority + '.value })'),
    /** Choose a priority the way the native select reports it. */
    choose: value => js('(() => { const select = ' + priority + ';'
      + ' Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, ' + q(value) + ');'
      + ' select.dispatchEvent(new Event("change", { bubbles: true })); })()'),
    /** Type a TaskLang command, submit it with the named button, and wait for its feedback. */
    async command(value, action, feedback) {
      await js('document.querySelector("#tasklang-command").focus(); document.querySelector("#tasklang-command").select()');
      await send('Input.insertText', { text: value });
      await js(button(action) + '.click()');
      await waitFor(async () => (await text('#command-feedback')).includes(feedback), value);
      await idle();
    },
    /** Read the visible task IDs of one region in order. */
    ids: region => js('[...document.querySelectorAll(' + q(region + ' .task-id') + ')].map(n => Number(n.textContent.slice(1)))'),
    /** Resize the viewport while keeping desktop-style input. */
    resize: (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
    /** Fail when the page scrolls sideways. */
    async assertNoOverflow(label) {
      assert.ok(await js('document.documentElement.scrollWidth <= window.innerWidth'), 'horizontal overflow: ' + label);
    },
    /** Read the overview date, summary, and progress value together. */
    overview: () => js('({ date: document.querySelector(".overview-date").textContent,'
      + ' dateTime: document.querySelector(".overview-date").dateTime,'
      + ' heading: document.querySelector("h1").textContent,'
      + ' summary: document.querySelector(".overview-summary").textContent,'
      + ' progress: document.querySelector(".overview-progress")?.value ?? null })'),
    /** Activate the focused control from the keyboard. */
    press: () => key('Enter', 'Enter', 13),
  };
}

mongoTest('Dashboard overview: date, unavailable counts, and empty collection', async (_t, fixture) => {
  const { service } = await fixture.open();
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, send } = chrome;
  const page = driver(chrome);
  const date = { date: 'Monday, December 14', dateTime: '2026-12-14', heading: 'Plan smarter. Do more' };

  // Freeze the page clock 30 seconds before application midnight and keep core's scheduled rollover callback.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const NativeDate = Date;
    let now = NativeDate.parse('2026-12-14T16:59:30.000Z');
    globalThis.Date = class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return now; }
    };
    const schedule = window.setTimeout;
    window.setTimeout = (handler, delay, ...args) => {
      if (delay === 30_000) window.advanceAppMidnight = () => { now += delay; handler(...args); };
      return schedule(handler, delay, ...args);
    };
  })()` });
  // A browser zone far from the application zone must not change the displayed day.
  await send('Emulation.setTimezoneOverride', { timezoneId: 'America/Los_Angeles' });
  await page.resize(1200, 800);
  const first = host.hold('GET', list);
  await send('Page.navigate', { url: host.url });
  await first.started;
  await waitFor(() => js('Boolean(document.querySelector(".overview-summary"))'), 'overview');
  assert.deepEqual(await page.overview(), { ...date, summary: 'Loading progress…', progress: null });
  assert.deepEqual((await page.toolbar()).tabs, ['All', 'Pending', 'Completed']);

  first.release(failRead);
  await waitFor(async () => (await page.text('.overview-summary')) === 'Progress unavailable', 'failed first read');
  assert.equal((await page.overview()).progress, null);

  await js(page.button('Retry task list') + '.click()');
  await page.idle();
  assert.deepEqual(await page.overview(), { ...date, summary: '0 tasks remaining · 0/0 completed (0%)', progress: 0 });
  assert.deepEqual((await page.toolbar()).tabs, ['All (0)', 'Pending (0)', 'Completed (0)']);

  const traffic = host.traffic.slice();
  await js('window.advanceAppMidnight()');
  await waitFor(async () => (await page.overview()).date === 'Tuesday, December 15', 'application midnight');
  assert.deepEqual(host.traffic, traffic);
  assert.ok(traffic.every(request => request === 'GET ' + list), 'the overview adds no API request');
  assert.equal(chrome.exceptions.length, 0);
}, { timeout: 45_000 });

mongoTest('Dashboard toolbar: filters, pagination, TaskLang sync, and New Task', async (_t, fixture) => {
  const { service } = await fixture.open();
  const tasks = [];
  // 24 pending then 13 completed tasks, with priorities cycling so each combination is distinct.
  for (let number = 1; number <= 37; number++) {
    const task = await service.createTask({ title: 'Task ' + number, priority: ['high', 'medium', 'low'][number % 3] });
    if (number > 24) await service.updateTaskStatus(task.id, 'completed');
    tasks.push({ id: task.id, priority: task.priority, status: number > 24 ? 'completed' : 'pending' });
  }
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const page = driver(chrome);
  const counts = ['All (37)', 'Pending (24)', 'Completed (13)'];
  const summary = '24 tasks remaining · 13/37 completed (35%)';
  const pending = 'section[aria-label="Pending tasks"]';
  const matching = (status, priority) => tasks
    .filter(task => (!status || task.status === status) && (!priority || task.priority === priority)).map(task => task.id);

  /** Check the shared criteria and view, their toolbar reflection, and the unaffected full-collection figures. */
  async function assertView(viewKind, criteria) {
    assert.equal(await page.view('viewKind'), viewKind);
    assert.deepEqual(await page.view('criteria'), criteria);
    const pressed = viewKind === 'selected' ? [] : [{ pending: 'Pending', completed: 'Completed' }[criteria.status] ?? 'All'];
    assert.deepEqual(await page.toolbar(), { tabs: counts, pressed, priority: criteria.priority ?? '' });
    assert.equal(await page.text('.overview-summary'), summary);
    assert.equal(await page.buttons('New Task'), 1);
    assert.equal(await page.buttons('Return to All'), viewKind === 'all' ? 0 : 1);
    assert.equal(await js('[...document.querySelectorAll("h2")].filter(h => h.textContent === "My Tasks").length'), 1);
  }

  await page.resize(1200, 1000);
  await send('Page.navigate', { url: host.url });
  await waitFor(async () => (await page.text('.overview-summary')) === summary, 'seeded overview');
  await assertView('all', {});
  assert.equal((await page.overview()).progress, 35);

  const loaded = host.traffic.slice();
  await js(page.tab('All') + '.focus()');
  await key('Tab', 'Tab', 9);
  assert.equal(await js('document.activeElement === ' + page.tab('Pending')), true);
  assert.equal(await js('document.activeElement.matches(":focus-visible")'), true);
  await page.press();
  await assertView('filtered', { status: 'pending' });
  assert.equal(await page.view('groups.pending.count'), 24);
  await js('document.querySelector(\'button[aria-label="Next pending page"]\').click()');
  // Reapplying the active tab keeps the page the user is on.
  await js(page.tab('Pending') + '.click()');
  assert.equal(await page.view('groups.pending.page'), 2);

  // Changing one criterion keeps the other, resets the page, and filters before paginating.
  await page.choose('high');
  await assertView('filtered', { status: 'pending', priority: 'high' });
  assert.equal(await page.view('groups.pending.page'), 1);
  assert.deepEqual(await page.ids(pending), matching('pending', 'high'));
  await js(page.tab('Completed') + '.click()');
  await assertView('filtered', { status: 'completed', priority: 'high' });
  assert.equal(await page.view('groups.completed.count'), matching('completed', 'high').length);
  await js(page.tab('All') + '.click()');
  await assertView('filtered', { priority: 'high' });
  assert.equal(await page.view('completedExpanded'), false);
  assert.equal(await js('document.querySelector("#completed-toggle").getAttribute("aria-expanded")'), 'false');
  await page.choose('');
  await assertView('all', {});
  assert.deepEqual(await page.ids(pending), matching('pending').slice(0, 10));
  await page.choose('low');
  await assertView('filtered', { priority: 'low' });
  await js(page.button('Return to All') + '.click()');
  await assertView('all', {});
  assert.deepEqual(host.traffic, loaded, 'toolbar filtering makes no request');

  await page.command('filter completed @low', 'Execute', 'Found');
  await assertView('filtered', { status: 'completed', priority: 'low' });
  await page.command('filter @high', 'Execute', 'Found');
  await assertView('filtered', { priority: 'high' });
  await page.command('filter pending', 'Execute', 'Found');
  await assertView('filtered', { status: 'pending' });
  await page.command('filter completed', 'Analyze', 'Analysis passed.');
  await assertView('filtered', { status: 'pending' });
  await page.command('list', 'Execute', 'Found 37 tasks.');
  await assertView('all', {});

  for (const [exit, expected] of [
    [() => js(page.tab('All') + '.click()'), ['all', {}]],
    [() => js(page.tab('Completed') + '.click()'), ['filtered', { status: 'completed' }]],
    [() => page.choose('medium'), ['filtered', { priority: 'medium' }]],
    [() => js(page.button('Return to All') + '.click()'), ['all', {}]],
  ]) {
    await page.command('show 30', 'Execute', 'Found task #30.');
    await assertView('selected', {});
    await exit();
    await assertView(...expected);
  }

  await js(page.tab('All') + '.click()');
  await page.choose('');
  await assertView('all', {});
  await js(page.button('Hide Details') + '.click()');
  await js('window.scrollTo(0, 0)');
  await screenshot('dashboard-desktop');

  // The toolbar's New Task opens the accepted form, returns focus on cancel, and creates through it.
  const formOpen = () => waitFor(() => js('document.querySelector("dialog.task-form-dialog")?.open === true'), 'form');
  const formClosed = () => waitFor(() => js('!document.querySelector("dialog.task-form-dialog")'), 'closed form');
  await js(page.button('New Task') + '.focus()');
  await page.press();
  await formOpen();
  await key('Escape', 'Escape', 27);
  await formClosed();
  assert.equal(await js('document.activeElement.textContent.trim()'), 'New Task');
  await js(page.tab('Completed') + '.click()');
  await js(page.button('New Task') + '.focus()');
  await page.press();
  await formOpen();
  await send('Input.insertText', { text: 'Created from the toolbar' });
  await js('document.querySelector("dialog.task-form-dialog form").requestSubmit()');
  await formClosed();
  await waitFor(async () => (await page.text('.overview-summary')) === '25 tasks remaining · 13/38 completed (34%)', 'counts');
  await page.idle();
  assert.equal(await page.view('viewKind'), 'all');
  assert.equal(await js('document.activeElement.textContent.trim()'), 'New Task');
  assert.deepEqual((await page.toolbar()).tabs, ['All (38)', 'Pending (25)', 'Completed (13)']);

  const delayed = host.hold('POST', execute);
  await js('document.querySelector("#tasklang-command").focus(); document.querySelector("#tasklang-command").select()');
  await send('Input.insertText', { text: 'list' });
  await page.press();
  await delayed.started;
  assert.equal(await js(page.button('New Task') + '.disabled'), true);
  delayed.release();
  await page.idle();
  assert.equal(await js(page.button('New Task') + '.disabled'), false);

  // An older TaskLang view response can report its result while the toolbar and page keep newer user choices.
  const beforeRace = await fixture.snapshot();
  const raceStart = host.traffic.length;
  const olderFilter = host.hold('POST', execute);
  const result = page.command('filter completed @low', 'Execute', 'Found');
  await olderFilter.started;
  await js(page.tab('Pending') + '.click()');
  await js('document.querySelector(\'button[aria-label="Next pending page"]\').click()');
  olderFilter.release();
  await result;
  assert.deepEqual(await page.toolbar(), { tabs: ['All (38)', 'Pending (25)', 'Completed (13)'], pressed: ['Pending'], priority: '' });
  assert.deepEqual(await page.ids(pending), matching('pending').slice(10, 20));
  assert.equal(await js('document.querySelector(\'button[aria-current="page"]\').getAttribute("aria-label")'), 'Pending page 2');
  assert.equal(await page.text('.overview-summary'), '25 tasks remaining · 13/38 completed (34%)');
  assert.deepEqual(host.traffic.slice(raceStart), ['POST ' + execute]);
  assert.deepEqual(await fixture.snapshot(), beforeRace);
  await js(page.button('Return to All') + '.click()');

  for (const width of [360, 320]) {
    await page.resize(width, 1100);
    await page.assertNoOverflow('toolbar at ' + width);
    await page.command('show 1', 'Execute', 'Found task #1.');
    await page.assertNoOverflow('selected view at ' + width);
    await js(page.button('Return to All') + '.click()');
    await js(page.button('Hide Details') + '?.click()');
    await js('window.scrollTo(0, 0)');
    await screenshot('dashboard-' + width);
  }
  assert.equal(chrome.exceptions.length, 0);
}, { timeout: 90_000 });

mongoTest('DSL Guide: content against the real language, keyboard, and narrow layout', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Guide example target' });
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const page = driver(chrome);
  const guide = 'document.querySelector("dialog.guide-dialog")';
  const trigger = 'document.querySelector(".guide-trigger")';
  const settle = () => js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
  /** Wait for the dialog to open and be painted, so keyboard scrolling has a laid-out target. */
  async function opened() {
    await waitFor(() => js(guide + '?.open'), 'open guide');
    await settle();
  }
  /** Wait for the dialog to close, then for its later close event, so the next input cannot race it. */
  async function closed() {
    await waitFor(() => js('!' + guide + ' && document.activeElement === ' + trigger), 'closed guide');
    await settle();
  }

  /** Check that a keyboard press leaves visible focus inside the open guide and document. */
  async function assertGuideFocus(label) {
    const { tag, ...focus } = await js('(() => { const active = document.activeElement; return { tag: active.tagName,'
      + ' hasFocus: document.hasFocus(), inside: ' + guide + '.contains(active),'
      + ' visible: active.matches(":focus-visible") && getComputedStyle(active).outlineStyle !== "none" }; })()');
    assert.deepEqual(focus, { hasFocus: true, inside: true, visible: true }, label + ' focused ' + tag);
  }

  /** Send a native Tab key event with Shift held. */
  async function shiftTab() {
    const input = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 };
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...input });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...input });
  }

  await page.resize(320, 720);
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body?.textContent.includes("Guide example target")'), 'seeded task');
  const traffic = host.traffic.slice();
  const before = await fixture.snapshot();

  await key('Tab', 'Tab', 9);
  assert.equal(await js('document.activeElement === ' + trigger), true);
  assert.equal(await js('document.activeElement.matches(":focus-visible")'), true);
  for (const width of [320, 360, 1200]) {
    await page.resize(width, 720);
    await page.press();
    await opened();
    assert.equal(await js(guide + '.matches(":modal")'), true);
    assert.equal(await js('document.activeElement.getAttribute("aria-label")'), 'Close guide');
    await assertGuideFocus('Opening at ' + width + 'px');
    assert.ok(await js('(() => { const d = ' + guide + ', r = d.getBoundingClientRect();'
      + ' return r.left >= 0 && r.right <= document.documentElement.clientWidth && d.scrollWidth <= d.clientWidth; })()'),
    'guide fits at ' + width);
    await page.assertNoOverflow('guide at ' + width);
    await screenshot('dsl-guide-' + width);

    for (const [label, pressKey] of [['Tab', () => key('Tab', 'Tab', 9)], ['Shift+Tab', shiftTab]]) {
      for (let press = 1; press <= 3; press++) {
        await pressKey();
        await assertGuideFocus(label + ' press ' + press + ' at ' + width + 'px');
      }
    }
    await js('document.querySelector("#tasklang-command").focus()');
    await assertGuideFocus('The background is inert at ' + width + 'px');

    await key('ArrowDown', 'ArrowDown', 40);
    await waitFor(() => js(guide + '.scrollTop > 0'), 'ArrowDown scrolls the guide');
    const scrollTop = await js(guide + '.scrollTop');
    await key('PageDown', 'PageDown', 34);
    await waitFor(() => js(guide + '.scrollTop > ' + (scrollTop + 60)), 'PageDown scrolls the guide');
    await key('Tab', 'Tab', 9);
    await assertGuideFocus('Tab after scrolling at ' + width + 'px');
    assert.ok(await js(guide + '.scrollTop > 0'), 'Tab preserves the scrolled position');
    await key('Escape', 'Escape', 27);
    await closed();

    await page.press();
    await opened();
    assert.equal(await js('document.activeElement.getAttribute("aria-label")'), 'Close guide');
    await page.press();
    await closed();
  }
  assert.deepEqual(host.traffic, traffic, 'opening, navigating, and closing the guide make no request');
  assert.deepEqual(await fixture.snapshot(), before);

  await page.press();
  await opened();
  const tree = await send('Accessibility.getFullAXTree');
  assert.ok(tree.nodes.some(node => !node.ignored && node.role?.value === 'dialog' && node.name?.value === 'DSL Guide'));
  const content = await js(guide + '.textContent');
  for (const phrase of ['Lexical analysis', 'Syntax analysis', 'parse tree', 'AST generation', 'Semantic analysis',
    'Analyze runs the four stages and never changes your tasks.', 'Execute (or Enter) runs the four stages again']) {
    assert.ok(content.includes(phrase), phrase);
  }
  const examples = await js('[...' + guide + '.querySelectorAll(".guide-commands code")].map(n => n.textContent)');
  assert.deepEqual(examples.map(example => example.split(' ')[0]),
    ['add', 'list', 'show', 'edit', 'done', 'reopen', 'remove', 'filter']);
  assert.equal(examples[3], 'edit 1 "New title" @low in 1w #school');

  await js(guide + '.querySelector(".guide-close").click()');
  await closed();
  assert.deepEqual(host.traffic, traffic, 'reading and closing the guide make no request');

  /** Run the real TaskLang analysis pipeline through the application's endpoint. */
  async function analyzeCommand(command) {
    const reply = await fetch(host.url + analyze, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: q({ command }),
    });
    return reply.json();
  }
  const valid = [...examples, 'add "a" in 1w', 'add "a" due 2027-01-20', 'edit 1 no due no tags', 'filter @low completed',
    'add "say \\"hi\\" \\\\ ; bye"', 'add "a" in 36500d', 'add "' + '😀'.repeat(200) + '"',
    'edit 1 @high "New title"', 'edit 1 "New title" @high'];
  for (const command of valid) assert.equal((await analyzeCommand(command)).ok, true, command);

  for (const command of ['edit @high 1', 'edit "New title" 1']) {
    const { ok, error } = await analyzeCommand(command);
    assert.equal(ok, false, command);
    assert.equal(error.code, 'SYNTAX_ERROR', command);
    assert.equal(error.stage, 'syntax', command);
  }
  const invalid = ['LIST', 'list;', 'add "a"\nlist', 'add "a" @high @low', 'add "a" in 1d due 2027-01-20',
    'edit 1 "b" "c"', 'edit 1 due 2027-01-20 no due', 'edit 1 #a no tags', 'edit 1 no due no due', 'edit 1',
    'filter pending completed', 'filter @low @high', 'add "a" #1', 'add "a" in 0d', 'add "a" in 36501d', 'show 999',
    'add "' + '😀'.repeat(201) + '"'];
  for (const command of invalid) assert.equal((await analyzeCommand(command)).ok, false, command);
  assert.deepEqual(await fixture.snapshot(), before);

  assert.equal(chrome.exceptions.length, 0);
}, { timeout: 60_000 });
