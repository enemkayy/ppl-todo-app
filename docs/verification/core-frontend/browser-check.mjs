/** Exercise the built frontend in Chromium with a guarded MongoDB fixture (DESIGN.md). */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { access, mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createApp } from '../../../backend/src/app.js';
import { mongoTest } from '../../../backend/tests/fixtures/mongoHttp.js';
import { formatDate, getToday } from '../../../frontend/src/utils/formatDate.js';
import { browser, waitFor } from './browser.mjs';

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

/** Serve Vite output and the real app with explicit one-shot HTTP gates. */
async function fixtureServer(fixture, taskService) {
  const app = createApp({ frontendOrigin: 'http://127.0.0.1', appTimezone: 'Asia/Ho_Chi_Minh', taskService });
  const gates = new Set();
  const traffic = [];
  let closing = false;
  const types = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
    '.woff2': 'font/woff2', '.webp': 'image/webp',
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

mongoTest('TaskLang console polish', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Prepare project presentation', priority: 'high', tags: ['school', 'demo'] });
  await service.createTask({ title: 'Review demo examples', priority: 'medium', dueDate: '2027-01-20' });
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const input = 'document.querySelector("#tasklang-command")';
  const overlay = 'document.querySelector(".command-highlight")';
  const feedback = 'document.querySelector("#command-feedback")';
  const guidance = 'Press Enter to execute.';
  const guide = 'document.querySelector("dialog.guide-dialog")';
  const guideTrigger = 'document.querySelector(".guide-trigger")';
  const logo = 'document.querySelector(".wordmark img")';

  /** Verify that the header and the favicon resolve to the same decodable transparent logo. */
  async function assertLogo() {
    const image = await js('(async () => {'
      + ' const image = ' + logo + ', icon = document.querySelector(\'link[rel="icon"]\');'
      + ' await image.decode();'
      + ' const canvas = document.createElement("canvas");'
      + ' canvas.width = canvas.height = 1;'
      + ' const pixel = canvas.getContext("2d");'
      + ' pixel.drawImage(image, 0, 0, 1, 1, 0, 0, 1, 1);'
      + ' const { width, height } = image.getBoundingClientRect();'
      + ' return { width, height, sameAsset: icon?.href === image.currentSrc, type: icon?.type,'
      + ' source: new URL(image.currentSrc).pathname, alpha: pixel.getImageData(0, 0, 1, 1).data[3] };'
      + '})()');
    assert.deepEqual(image, {
      width: 28, height: 28, sameAsset: true, type: 'image/webp', source: '/branding/logo.webp', alpha: 0,
    });
  }

  /** Change the viewport while keeping native text controls. */
  async function resize(width, height) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }

  /** Replace the draft through Chromium's input path with the native selection active. */
  async function typeDraft(text) {
    await js(input + '.select()');
    await send('Input.insertText', { text });
    assert.equal(await js(input + '.value'), text);
    assert.equal(await js(overlay + '.textContent'), text);
  }

  /** Read the colors the browser applies to the displayed fragments. */
  async function colors() {
    return js('[...document.querySelectorAll(".command-highlight > span > span")].map('
      + 'span => [span.textContent, getComputedStyle(span).color])');
  }

  /** Check whether composition or a media preference has restored readable native text. */
  async function assertNativeText() {
    assert.equal(await js('getComputedStyle(' + overlay + ').display'), 'none');
    assert.notEqual(await js('getComputedStyle(' + input + ').color'), 'rgba(0, 0, 0, 0)');
  }

  /** Read the exact JSON payload captured for the most recent matching console request. */
  function commandSent(endpoint) {
    return JSON.parse(chrome.requests.findLast(request => request.url === host.url + endpoint).postData);
  }

  await resize(1200, 760);
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body.textContent.includes("Review demo examples")'), 'seeded task collection');
  assert.equal(await js('document.title'), 'Todo++ - Command-Driven Task Management');
  assert.equal(await js('document.querySelector(".wordmark").textContent.trim()'), 'Todo++');
  assert.equal(await js(logo + '.alt'), '');
  await assertLogo();
  assert.equal(await js('document.querySelector("h1").textContent'), 'Plan smarter. Do more');
  assert.equal(await js(input + '.placeholder'), 'Enter a command...');
  assert.equal(await js(input + '.value'), '');
  assert.equal(await js(input + '.type'), 'text');
  assert.equal(await js('document.querySelector("#tasklang-guidance").textContent.trim()'), guidance);
  const tree = await send('Accessibility.getFullAXTree');
  const textboxes = tree.nodes.filter(node => !node.ignored && node.role?.value === 'textbox');
  assert.equal(textboxes.length, 1);
  assert.equal(textboxes[0].name.value, 'TaskLang command');
  assert.equal(textboxes[0].description.value, guidance);
  await assertNativeText();
  await screenshot('desktop-empty-command');

  assert.equal(await js('!!' + guide), false);
  const trafficBeforeHelp = host.traffic.slice();
  await key('Tab', 'Tab', 9);
  assert.equal(await js('document.activeElement.textContent.trim()'), 'DSL Guide');
  assert.equal(await js('document.activeElement.matches(":focus-visible")'), true);
  await key('Enter', 'Enter', 13);
  await waitFor(() => js(guide + '.open'), 'open guide');
  const helpTree = await send('Accessibility.getFullAXTree');
  assert.ok(helpTree.nodes.some(node => !node.ignored && node.role?.value === 'dialog' && node.name?.value === 'DSL Guide'));
  await key('Escape', 'Escape', 27);
  await waitFor(() => js('!' + guide + ' && document.activeElement === ' + guideTrigger), 'closed guide');
  // The dialog's close event arrives a frame after it closes, so let it run before the next key.
  await js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
  assert.deepEqual(host.traffic, trafficBeforeHelp);
  await key('Tab', 'Tab', 9);
  assert.equal(await js('document.activeElement.id'), 'tasklang-command');
  assert.equal(await js(input + '.matches(":focus-visible")'), true);
  assert.ok(await js('parseFloat(getComputedStyle(' + input + ').outlineWidth) > 0'));

  const requestsBeforeTyping = host.traffic.slice();
  const before = await fixture.snapshot();
  const sample = 'add "Study PPL" @high in 3d #school';
  await typeDraft(sample);
  assert.equal(await js('getComputedStyle(' + overlay + ').display'), 'grid');
  assert.equal(await js('getComputedStyle(' + overlay + ').pointerEvents'), 'none');
  assert.equal(await js(overlay + '.getAttribute("aria-hidden")'), 'true');
  assert.deepEqual(await colors(), [
    ['add', 'rgb(81, 66, 166)'], ['"Study PPL"', 'rgb(31, 41, 55)'], ['@high', 'rgb(178, 74, 69)'],
    ['in', 'rgb(25, 123, 104)'], ['3d', 'rgb(25, 123, 104)'], ['#school', 'rgb(135, 82, 163)'],
  ]);
  await js('window.scrollTo(0, 0)');
  await screenshot('desktop-highlighted-command');
  await typeDraft('edit 12 no due no tags');
  assert.deepEqual(await colors(), [
    ['edit', 'rgb(81, 66, 166)'], ['12', 'rgb(100, 116, 139)'], ['no', 'rgb(25, 123, 104)'],
    ['due', 'rgb(25, 123, 104)'], ['no', 'rgb(135, 82, 163)'], ['tags', 'rgb(135, 82, 163)'],
  ]);

  // Place the caret through a pointer click aligned to the displayed priority, including a literal tab.
  await typeDraft('add\t"Café ☕" @high');
  const point = await js('(() => { const rect = document.querySelector(".command-color-priority").getBoundingClientRect();'
    + ' return {x: rect.left + 1, y: (rect.top + rect.bottom) / 2}; })()');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  assert.equal(await js(input + '.selectionStart'), 'add\t"Café ☕" '.length);
  assert.equal(await js(input + '.selectionEnd'), await js(input + '.selectionStart'));
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35, modifiers: 8 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35, modifiers: 8 });
  assert.equal(await js(input + '.value.slice(' + input + '.selectionStart, ' + input + '.selectionEnd)'), '@high');
  await send('Input.insertText', { text: '@low' });
  assert.equal(await js(input + '.value'), 'add\t"Café ☕" @low');
  assert.deepEqual((await colors()).at(-1), ['@low', 'rgb(178, 74, 69)']);

  const long = 'add "' + 'Long command '.repeat(12) + '最後" @high #school';
  await resize(360, 720);
  await assertLogo();
  await typeDraft(long);
  await key('End', 'End', 35);
  await waitFor(() => js('(() => { const x = ' + input + '.scrollLeft;'
    + ' return x > 0 && new DOMMatrix(getComputedStyle(' + overlay + '.firstElementChild).transform).m41 === -x; })()'),
  'highlight follows the caret to the right edge');
  assert.equal(await js(input + '.selectionStart'), long.length);
  await key('Home', 'Home', 36);
  await waitFor(() => js(input + '.scrollLeft === 0 && new DOMMatrix(getComputedStyle('
    + overlay + '.firstElementChild).transform).m41 === 0'), 'highlight returns to the left edge');
  assert.equal(await js(input + '.selectionStart'), 0);
  assert.ok(await js('document.documentElement.scrollWidth <= window.innerWidth'));

  await typeDraft('add ""');
  await js(input + '.setSelectionRange(5, 5)');
  await send('Input.imeSetComposition', { text: 'ni', selectionStart: 2, selectionEnd: 2 });
  assert.equal(await js(input + '.value'), 'add "ni"');
  await assertNativeText();
  await send('Input.insertText', { text: '你' });
  assert.equal(await js(input + '.value'), 'add "你"');
  assert.equal(await js(overlay + '.textContent'), 'add "你"');
  assert.deepEqual((await colors()).at(-1), ['"你"', 'rgb(31, 41, 55)']);

  for (const media of [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-contrast', value: 'more' }]) {
    await send('Emulation.setEmulatedMedia', { features: [media] });
    await assertNativeText();
    assert.equal(await js(input + '.value'), 'add "你"');
  }
  await send('Emulation.setEmulatedMedia', { features: [] });
  await typeDraft('filter pending @high');
  assert.deepEqual((await colors())[1], ['pending', 'rgb(37, 99, 166)']);
  await screenshot('narrow-highlighted-command');
  await resize(320, 720);
  await assertLogo();
  await js(guideTrigger + '.click()');
  await waitFor(() => js(guide + '.open'), 'open narrow guide');
  assert.ok(await js('(() => { const rect = ' + guide + '.getBoundingClientRect();'
    + ' return rect.left >= 0 && rect.right <= document.documentElement.clientWidth; })()'));
  await js(guide + '.querySelector(".guide-close").click()');
  await waitFor(() => js('!' + guide), 'closed narrow guide');
  await js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
  assert.ok(await js('document.documentElement.scrollWidth <= window.innerWidth'));

  await typeDraft('list @high');
  assert.equal(await js(feedback + '.textContent'), '');
  assert.deepEqual(host.traffic, requestsBeforeTyping);
  await key('Tab', 'Tab', 9);
  assert.equal(await js('document.activeElement.textContent.trim()'), 'Analyze');
  await key('Enter', 'Enter', 13);
  await waitFor(() => js(feedback + '.textContent.includes("syntax stage")'), 'server syntax rejection');
  assert.deepEqual(commandSent(analyze), { command: 'list @high' });

  await typeDraft('add "" due 2027-02-31');
  await key('Enter', 'Enter', 13);
  await waitFor(() => js(feedback + '.textContent.includes("semantic stage")'), 'server semantic rejection');
  assert.deepEqual(commandSent(execute), { command: 'add "" due 2027-02-31' });
  assert.deepEqual(await fixture.snapshot(), before);

  await resize(1200, 760);
  const raw = ' \tadd "你好 Café" #ppl  ';
  await typeDraft(raw);
  await key('Tab', 'Tab', 9);
  await key('Enter', 'Enter', 13);
  await waitFor(() => js(feedback + '.textContent.includes("Analysis passed.")'), 'raw Analyze');
  assert.deepEqual(commandSent(analyze), { command: raw });
  assert.deepEqual(await fixture.snapshot(), before);
  await js(input + '.focus()');
  await key('Enter', 'Enter', 13);
  await waitFor(() => js(feedback + '.textContent.includes("Added task #3.")'), 'raw Enter-to-Execute');
  assert.deepEqual(commandSent(execute), { command: raw });
  const after = await fixture.snapshot();
  assert.equal(after.tasks.at(-1).title, '你好 Café');
  assert.equal(after.counters[0].sequence, before.counters[0].sequence + 1);
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified the seven rendered colors, native input, Chromium IME, contrast fallbacks, and raw commands against Express and MongoDB.');
}, { timeout: 45_000 });

mongoTest('Todo++ completed task presentation', async (_t, fixture) => {
  const { service } = await fixture.open();
  const task = await service.createTask({
    title: 'Prepare project presentation', priority: 'high', dueDate: '2027-01-20', tags: ['school', 'demo'],
  });
  const finished = await service.createTask({
    title: 'Review TaskLang examples', priority: 'low', dueDate: '2027-01-18', tags: ['ppl'],
  });
  await service.updateTaskStatus(finished.id, 'completed');
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const input = 'document.querySelector("#tasklang-command")';
  const disclosure = 'document.querySelector("#completed-toggle")';

  /** Read the actual rendered colors and status of one visible task card. */
  async function appearance(id) {
    return js('(() => { const row = [...document.querySelectorAll(".task-card")].find('
      + 'row => row.querySelector(".task-id").textContent === ' + JSON.stringify('#' + id) + ');'
      + ' const style = selector => getComputedStyle(row.querySelector(selector));'
      + ' const colors = selector => [style(selector).color, style(selector).backgroundColor];'
      + ' return { status: row.dataset.status, background: getComputedStyle(row).backgroundColor,'
      + ' opacity: getComputedStyle(row).opacity, title: style(".task-name span:last-child").color,'
      + ' decoration: style(".task-name span:last-child").textDecorationLine,'
      + ' id: style(".task-id").color, metadata: style(".task-metadata").color,'
      + ' statusText: row.querySelector(".task-status").textContent, badge: colors(".task-status"),'
      + ' indicator: colors(".task-status-toggle > svg"),'
      + ' decorativeIndicator: row.querySelector(".task-status-toggle > svg").getAttribute("aria-hidden"),'
      + ' tag: colors(".task-tag"), priority: colors(".priority") }; })()');
  }

  /** Check that completed rows mute only their own presentation and keep all three priority badges distinct. */
  async function assertCompleted(id, priority) {
    const colors = {
      low: ['rgb(58, 98, 83)', 'rgb(231, 239, 234)'],
      medium: ['rgb(103, 84, 47)', 'rgb(243, 237, 223)'],
      high: ['rgb(120, 71, 73)', 'rgb(244, 233, 232)'],
    };
    assert.deepEqual(await appearance(id), {
      status: 'completed', background: 'rgb(247, 247, 249)', opacity: '1',
      title: 'rgb(107, 114, 128)', decoration: 'line-through',
      id: 'rgb(104, 114, 131)', metadata: 'rgb(104, 114, 131)', statusText: 'Completed',
      badge: ['rgb(22, 101, 52)', 'rgb(231, 243, 236)'],
      indicator: ['rgb(255, 255, 255)', 'rgb(21, 128, 91)'], decorativeIndicator: 'true',
      tag: ['rgb(98, 85, 116)', 'rgb(238, 235, 243)'],
      priority: colors[priority],
    });
  }

  /** Type the draft through the native input without submitting it. */
  async function enter(command) {
    await js(input + '.focus(); ' + input + '.select()');
    await send('Input.insertText', { text: command });
  }

  /** Run a real TaskLang command and wait for both its result and any list refresh. */
  async function executeCommand(command, feedback) {
    await enter(command);
    await key('Enter', 'Enter', 13);
    await waitFor(() => js('document.querySelector("#command-feedback").textContent.includes(' + JSON.stringify(feedback)
      + ') && !' + bindings + '.isLoading'), feedback);
  }

  /** Resize the capture without emulating a touch-only input. */
  async function resize(width, height) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }

  await resize(1200, 950);
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js(disclosure + '?.textContent.includes("(1)")'), 'initial task collection');
  assert.equal(await js(disclosure + '.getAttribute("aria-expanded")'), 'false');
  const pending = await appearance(task.id);
  assert.deepEqual(pending, {
    status: 'pending', background: 'rgba(0, 0, 0, 0)', opacity: '1', title: 'rgb(25, 27, 43)', decoration: 'none',
    id: 'rgb(85, 87, 104)', metadata: 'rgb(85, 87, 104)', statusText: 'Pending',
    badge: ['rgb(37, 99, 166)', 'rgb(232, 240, 252)'],
    indicator: ['rgb(119, 118, 135)', 'rgba(0, 0, 0, 0)'], decorativeIndicator: 'true',
    tag: ['rgb(84, 68, 133)', 'rgb(238, 235, 250)'],
    priority: ['rgb(136, 47, 48)', 'rgb(252, 232, 231)'],
  });
  await js(disclosure + '.click()');
  await assertCompleted(finished.id, 'low');
  await enter('filter pending @high');
  await screenshot('branding-task-states-desktop');
  await resize(360, 900);
  assert.ok(await js('document.documentElement.scrollWidth <= window.innerWidth'));
  await js('document.querySelector(".guide-trigger").click()');
  await screenshot('branding-task-states-narrow');
  await js('document.querySelector(".guide-close").click()');
  await js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
  await resize(1200, 950);

  await executeCommand('done 1', 'Completed task #1.');
  assert.equal(await js(disclosure + '.getAttribute("aria-expanded")'), 'false');
  await js(disclosure + '.click()');
  await assertCompleted(task.id, 'high');
  await executeCommand('filter @high', 'Found 1 task.');
  await js(disclosure + '.click()');
  await assertCompleted(task.id, 'high');
  await executeCommand('filter completed', 'Found 2 tasks.');
  assert.equal(await js(disclosure), null);
  await assertCompleted(task.id, 'high');
  await assertCompleted(finished.id, 'low');
  await executeCommand('show 1', 'Found task #1.');
  assert.equal(await js('Boolean(document.querySelector(".task-pagination"))'), false);
  await assertCompleted(task.id, 'high');
  await executeCommand('reopen 1', 'Reopened task #1.');
  assert.deepEqual(await appearance(task.id), pending);
  await executeCommand('filter pending', 'Found 1 task.');
  assert.equal(await js(disclosure), null);
  assert.deepEqual(await appearance(task.id), pending);

  let lastCompleted;
  for (let number = 0; number < 10; number++) {
    lastCompleted = await service.createTask({ title: 'Completed practice ' + number, priority: 'medium', tags: ['ppl'] });
    await service.updateTaskStatus(lastCompleted.id, 'completed');
  }
  await executeCommand('list', 'Found 12 tasks.');
  await js(disclosure + '.click()');
  const next = 'document.querySelector(\'button[aria-label="Next completed page"]\')';
  await js(next + '.click()');
  await assertCompleted(lastCompleted.id, 'medium');
  await js(disclosure + '.click()');
  assert.equal(await js(disclosure + '.getAttribute("aria-expanded")'), 'false');
  await js(disclosure + '.click()');
  await assertCompleted(lastCompleted.id, 'medium');
  await executeCommand('filter completed', 'Found 11 tasks.');
  await js(next + '.click()');
  await assertCompleted(lastCompleted.id, 'medium');
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified completed and pending presentation in grouped, filtered, selected, and paginated views.');
}, { timeout: 35_000 });

mongoTest('Todo++ deadline and priority presentation', async (_t, fixture) => {
  const { service } = await fixture.open();
  const examples = [
    ['Finish PPL assignment', 'high', '2026-12-17', ['school']],
    ['Submit task interpreter notes', 'medium', '2026-12-18', ['school']],
    ['Prepare project presentation and review the TaskLang examples with the entire team', 'high',
      '2026-12-19', ['presentation', 'tasklang', 'school', 'demo']],
    ['Review ANTLR documentation', 'low', '2026-12-20', ['ppl']],
    ['Rehearse the demo', 'medium', '2026-12-21', ['demo']],
    ['Archive the project', 'low', '2026-12-22', ['ppl']],
    ['Outline the next assignment', 'medium', null, ['school']],
    ['Set up the grammar parser', 'high', '2026-12-16', ['tasklang']],
    ['Draft the project specification', 'low', '2026-12-18', ['ppl']],
  ];
  for (const [title, priority, dueDate, tags] of examples) {
    const task = await service.createTask({ title, priority, dueDate, tags });
    if (task.id > 7) await service.updateTaskStatus(task.id, 'completed');
  }
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const disclosure = 'document.querySelector("#completed-toggle")';

  /** Read the exact deadline text, color, and semantic date in a visible card. */
  async function assertDeadline(id, dateTime, text, color) {
    const actual = await js('(() => {'
      + ' const row = [...document.querySelectorAll(".task-card")].find(row => row.querySelector(".task-id").textContent === "#' + id + '");'
      + ' const deadline = row.querySelector(".task-deadline");'
      + ' return deadline && { dateTime: deadline.querySelector("time").dateTime, text: deadline.textContent,'
      + ' color: getComputedStyle(deadline).color, icon: getComputedStyle(deadline.querySelector("svg")).color }; })()');
    assert.deepEqual(actual, dateTime ? { dateTime, text, color, icon: color } : null);
  }

  /** Verify aligned pill centers, intrinsic widths, and room for wrapped content in the current viewport. */
  async function assertAlignment(expectWrapping) {
    const positions = await js(`[...document.querySelectorAll('.task-card')].map(row => {
      const rowRect = row.getBoundingClientRect();
      const pill = row.querySelector('.priority');
      const rect = pill.getBoundingClientRect();
      const title = row.querySelector('.task-name > :last-child');
      return {
        priority: pill.textContent, width: rect.width, x: rect.left + rect.width / 2,
        yOffset: rect.top + rect.height / 2 - (rowRect.top + rowRect.height / 2),
        titleLines: title.getClientRects().length,
        tags: [...row.querySelectorAll('.task-tag')].map(tag => tag.getBoundingClientRect().top),
        fits: rect.right <= rowRect.right && row.scrollWidth <= row.clientWidth,
      };
    })`);
    assert.equal(new Set(positions.map(({ priority }) => priority)).size, 3);
    assert.ok(positions.every(({ x, yOffset, fits }) => Math.abs(x - positions[0].x) < 1 && Math.abs(yOffset) < 1 && fits));
    const medium = positions.find(row => row.priority === 'medium');
    assert.ok(positions.filter(row => row.priority !== 'medium').every(row => row.width < medium.width));
    if (expectWrapping) {
      assert.ok(positions.some(({ titleLines, tags }) => titleLines > 1 && new Set(tags).size > 1));
    }
    assert.ok(await js('document.documentElement.scrollWidth <= window.innerWidth'));
  }

  /** Resize the page while retaining desktop-style input and readable screenshots. */
  async function resize(width, height) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }

  /** Complete or reopen a real task and wait for its shared refresh. */
  async function executeCommand(command, feedback) {
    await js('document.querySelector("#tasklang-command").focus(); document.querySelector("#tasklang-command").select()');
    await send('Input.insertText', { text: command });
    await key('Enter', 'Enter', 13);
    await waitFor(() => js('document.querySelector("#command-feedback").textContent.includes(' + JSON.stringify(feedback)
      + ') && !' + bindings + '.isLoading'), feedback);
  }

  // Freeze only the page clock and retain the app's scheduled midnight callback for the rollover check.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const NativeDate = Date;
    let now = NativeDate.parse('2026-12-18T16:59:30.000Z');
    globalThis.Date = class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return now; }
    };
    const schedule = window.setTimeout;
    window.setTimeout = (handler, delay, ...args) => {
      if (delay === 30_000) {
        window.advanceAppMidnight = () => { now += delay; handler(...args); };
      }
      return schedule(handler, delay, ...args);
    };
  })()` });
  await resize(1200, 1100);
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js(disclosure + '?.textContent.includes("(2)")'), 'pending and completed counts');
  const urgent = 'rgb(185, 28, 28)';
  const soon = 'rgb(161, 98, 7)';
  const overdue = 'rgb(153, 27, 27)';
  const muted = 'rgb(104, 114, 131)';
  await assertDeadline(1, '2026-12-17', 'Due Dec 17, 2026 · Overdue', overdue);
  await assertDeadline(2, '2026-12-18', 'Due Dec 18, 2026 · Today', urgent);
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026 · Tomorrow', urgent);
  await assertDeadline(4, '2026-12-20', 'Due Dec 20, 2026', soon);
  await assertDeadline(5, '2026-12-21', 'Due Dec 21, 2026', soon);
  await assertDeadline(6, '2026-12-22', 'Due Dec 22, 2026', 'rgb(100, 116, 139)');
  await assertDeadline(7, null);
  await assertAlignment(false);
  await screenshot('deadline-priority-desktop');
  await resize(1200, 760);
  await js(disclosure + '.click()');
  await assertDeadline(8, '2026-12-16', 'Due Dec 16, 2026', muted);
  await assertDeadline(9, '2026-12-18', 'Due Dec 18, 2026', muted);
  await assertAlignment(false);
  await js('window.scrollTo(0, document.documentElement.scrollHeight)');
  await screenshot('deadline-completed-expanded');
  await js('window.scrollTo(0, 0)');
  await resize(360, 1360);
  await assertAlignment(true);
  await screenshot('deadline-priority-narrow');
  await resize(320, 1360);
  await assertAlignment(true);

  await executeCommand('done 3', 'Completed task #3.');
  await js(disclosure + '.click()');
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026', muted);
  await executeCommand('filter completed', 'Found 3 tasks.');
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026', muted);
  await executeCommand('show 3', 'Found task #3.');
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026', muted);
  await executeCommand('reopen 3', 'Reopened task #3.');
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026 · Tomorrow', urgent);
  await executeCommand('filter pending @high', 'Found 2 tasks.');
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026 · Tomorrow', urgent);
  await executeCommand('show 3', 'Found task #3.');
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026 · Tomorrow', urgent);
  await executeCommand('list', 'Found 9 tasks.');

  const requests = host.traffic.slice();
  const beforeMidnight = await fixture.snapshot();
  assert.equal(await js('typeof window.advanceAppMidnight'), 'function');
  await js('window.advanceAppMidnight()');
  await waitFor(() => js(bindings + '.today === "2026-12-19"'), 'application midnight');
  await assertDeadline(2, '2026-12-18', 'Due Dec 18, 2026 · Overdue', overdue);
  await assertDeadline(3, '2026-12-19', 'Due Dec 19, 2026 · Today', urgent);
  await assertDeadline(4, '2026-12-20', 'Due Dec 20, 2026 · Tomorrow', urgent);
  assert.deepEqual(host.traffic, requests);
  assert.deepEqual(await fixture.snapshot(), beforeMidnight);
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified deadline colors, labels, status transitions, priority alignment, and an application midnight with no requests or writes.');
}, { timeout: 35_000 });

mongoTest('TaskLang console polish review regressions', async (t, fixture) => {
  const { service } = await fixture.open();
  const host = await fixtureServer(fixture, service);
  const { js, key, send, exceptions } = await browser(fixture, { binary, artifacts });
  const input = 'document.querySelector("#tasklang-command")';
  const mirror = 'document.querySelector(".command-highlight")';

  /** Enter the exact draft using Chromium's native text insertion. */
  async function enter(draft) {
    await js(input + '.focus(); ' + input + '.select()');
    await send('Input.insertText', { text: draft });
    assert.equal(await js(input + '.value'), draft);
    assert.equal(await js(mirror + '.textContent'), draft);
  }

  /** Click the overlay's visual position for a logical character offset. */
  async function clickDraftOffset(offset) {
    const point = await js('(() => {'
      + ' const text = document.createTreeWalker(' + mirror + ', NodeFilter.SHOW_TEXT);'
      + ' let node = text.nextNode(), remaining = ' + offset + ';'
      + ' while (remaining >= node.length) { remaining -= node.length; node = text.nextNode(); }'
      + ' const range = document.createRange();'
      + ' range.setStart(node, remaining);'
      + ' range.collapse(true);'
      + ' const rect = range.getBoundingClientRect();'
      + ' return {x: rect.left + 1, y: (rect.top + rect.bottom) / 2}; })()');
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 760, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body.textContent.includes("No tasks yet")'), 'initial task collection');
  await js('document.fonts.ready.then(() => true)');

  await t.test('pointer caret follows visible text in bidirectional drafts', async () => {
    for (const draft of [
      'مرحبا @high',
      '\tשלום @high',
      '"مرحبا" @high',
      '"مرحبا Todo @high',
      'add "مرحبا Todo שלום" @high',
      'add "שלום Todo مرحبا" @high',
    ]) {
      await enter(draft);
      assert.equal(await js('getComputedStyle(' + mirror + ').display'), 'grid');
      const offsets = [draft.indexOf('@high') + 2];
      if (draft.includes('Todo')) offsets.push(draft.indexOf('Todo') + 2);
      for (const offset of offsets) {
        await clickDraftOffset(offset);
        assert.deepEqual(await js('[' + input + '.selectionStart, ' + input + '.selectionEnd]'), [offset, offset], draft);
      }
      if (draft.startsWith('add ')) {
        assert.equal(await js('getComputedStyle(' + mirror + '.querySelector(".command-color-string")).color'), 'rgb(31, 41, 55)');
        assert.equal(await js('getComputedStyle(' + mirror + '.querySelector(".command-color-priority")).color'), 'rgb(178, 74, 69)');
      }
    }
  });

  await t.test('native selected text paints above the token colors', async () => {
    const draft = 'edit 12 "Study PPL" @high due 2027-01-20 #school';
    await enter(draft);
    await key('Home', 'Home', 36);
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35, modifiers: 8 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35, modifiers: 8 });
    assert.deepEqual(await js('[' + input + '.selectionStart, ' + input + '.selectionEnd]'), [0, draft.length]);
    assert.equal(await js('getComputedStyle(' + input + ', "::selection").color'), 'rgb(25, 27, 43)');
    const clip = await js('(() => { const rect = ' + input + '.getBoundingClientRect();'
      + ' return {x: Math.ceil(rect.left), y: Math.ceil(rect.top),'
      + ' width: Math.floor(rect.width) - 1, height: Math.floor(rect.height) - 1, scale: 1}; })()');
    const selected = await send('Page.captureScreenshot', { format: 'png', clip });
    await js(mirror + '.style.visibility = "hidden"');
    const native = await send('Page.captureScreenshot', { format: 'png', clip });
    await js(mirror + '.style.removeProperty("visibility")');
    assert.ok(selected.data === native.data, 'Selected text should look identical with the overlay hidden');

    const offset = draft.indexOf('@high') + 2;
    await clickDraftOffset(offset);
    assert.deepEqual(await js('[' + input + '.selectionStart, ' + input + '.selectionEnd]'), [offset, offset]);
    assert.equal(await js('getComputedStyle(document.querySelector(".command-color-priority")).color'), 'rgb(178, 74, 69)');
    await js(input + '.setSelectionRange(' + draft.indexOf('@high') + ', ' + (draft.indexOf('@high') + 5) + ')');
    await send('Input.insertText', { text: '@low' });
    assert.equal(await js(input + '.value'), draft.replace('@high', '@low'));
  });

  assert.deepEqual(host.traffic, ['GET /api/tasks']);
  assert.equal(exceptions.length, 0);
}, { timeout: 30_000 });

mongoTest('TaskLang IME Enter regression', async (_t, fixture) => {
  const { service } = await fixture.open();
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send } = chrome;
  const input = 'document.querySelector("#tasklang-command")';

  /** Type an empty title and start native composition inside its quotes. */
  async function composeTitle(title) {
    await js(input + '.focus(); ' + input + '.select()');
    await send('Input.insertText', { text: 'add ""' });
    await js(input + '.setSelectionRange(5, 5)');
    await send('Input.imeSetComposition', { text: title, selectionStart: title.length, selectionEnd: title.length });
    assert.equal(await js(input + '.value'), 'add "' + title + '"');
  }

  /** Read every Analyze or Execute request observed by the browser. */
  function commandRequests() {
    return chrome.requests.filter(request => [analyze, execute].some(path => request.url === host.url + path))
      .map(request => ({ path: new URL(request.url).pathname, body: JSON.parse(request.postData) }));
  }

  /** Let the key event and any queued request finish before verifying no side effects. */
  async function assertNoSubmission(traffic, tasks, commands = []) {
    await js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
    assert.deepEqual(host.traffic, traffic);
    assert.deepEqual(commandRequests(), commands);
    assert.deepEqual(await fixture.snapshot(), tasks);
  }

  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body.textContent.includes("No tasks yet")'), 'initial task collection');
  const before = await fixture.snapshot();
  const initialTraffic = host.traffic.slice();
  await js(`(() => {
    const input = document.querySelector('#tasklang-command');
    window.imeEvents = [];
    for (const type of ['compositionstart', 'compositionend', 'keydown']) {
      input.addEventListener(type, event => {
        if (type !== 'keydown' || event.key === 'Enter') window.imeEvents.push(event);
      });
    }
  })()`);

  const title = '日本語';
  const command = 'add "' + title + '"';
  await composeTitle(title);
  await key('Enter', 'Enter', 13);
  assert.deepEqual(await js('window.imeEvents.map(event => [event.type, event.isComposing ?? null, event.defaultPrevented])'), [
    ['compositionstart', null, false], ['keydown', true, false],
  ]);
  await assertNoSubmission(initialTraffic, before);
  await js(input + '.form.requestSubmit()');
  await assertNoSubmission(initialTraffic, before);

  await send('Input.insertText', { text: title });
  assert.equal(await js('window.imeEvents.at(-1).type'), 'compositionend');
  assert.equal(await js(input + '.value'), command);
  await assertNoSubmission(initialTraffic, before);

  await key('Enter', 'Enter', 13);
  await waitFor(async () => host.traffic.length === initialTraffic.length + 2
    && await js('document.querySelector("#command-feedback").textContent.includes("Added task #1.")'),
  'intentional Execute and its task refresh');
  assert.equal(await js('window.imeEvents.at(-1).isComposing'), false);
  const created = await fixture.snapshot();
  assert.deepEqual(created.tasks.map(task => task.title), [title]);
  assert.equal(created.counters[0].sequence, before.counters[0].sequence + 1);
  const committedRequests = [{ path: execute, body: { command } }];
  assert.deepEqual(commandRequests(), committedRequests);

  const trafficBeforeCancel = host.traffic.slice();
  await composeTitle('取消');
  // Model an early compositionend notification while Chromium still flags the native Enter as composing.
  await js(input + '.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }))');
  await key('Enter', 'Enter', 13);
  assert.deepEqual(await js('window.imeEvents.slice(-2).map(event => [event.type, event.isTrusted, event.isComposing ?? null])'),
    [['compositionend', false, null], ['keydown', true, true]]);
  await assertNoSubmission(trafficBeforeCancel, created, committedRequests);
  const eventsBeforeCancel = await js('window.imeEvents.length');
  await send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
  assert.deepEqual(await js('window.imeEvents.slice(' + eventsBeforeCancel + ').map(event => event.type)'), ['compositionend']);
  assert.equal(await js(input + '.value'), 'add ""');
  await assertNoSubmission(trafficBeforeCancel, created, committedRequests);

  await js(input + '.select()');
  await send('Input.insertText', { text: 'list' });
  await key('Enter', 'Enter', 13);
  await waitFor(() => js('document.querySelector("#command-feedback").textContent.includes("Found 1 task.")'),
    'ordinary Enter-to-Execute');
  assert.deepEqual(commandRequests(), [
    { path: execute, body: { command } },
    { path: execute, body: { command: 'list' } },
  ]);
  assert.deepEqual(await fixture.snapshot(), created);
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified composing Enter, guarded form submission, commit and cancellation without writes, and exact intentional Execute.');
}, { timeout: 35_000 });

mongoTest('TaskLang paste regression', async (_t, fixture) => {
  const { service } = await fixture.open();
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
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
  const chrome = await browser(fixture, { binary, artifacts });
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

  /** Check the shared reset after a successful command and its list refresh. */
  async function allAtStart() {
    await idle();
    assert.equal(await view('viewKind'), 'all');
    assert.deepEqual(await view('criteria'), {});
    assert.equal(await view('groups.pending.page'), 1);
    assert.equal(await view('groups.completed.page'), 1);
    assert.equal(await view('completedExpanded'), false);
  }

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
  assert.equal(await read('h1'), 'Plan smarter. Do more');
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
  await allAtStart();
  assert.equal(await js('Boolean(document.querySelector(".task-card time"))'), false);
  await run('filter pending @high', 'Execute', 'Found 1 task.');
  await run('done 1', 'Execute', 'Completed task #1.');
  await allAtStart();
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
  await allAtStart();
  await run('filter completed', 'Execute', 'Found 1 task.');
  await run('reopen 1', 'Execute', 'Reopened task #1.');
  await allAtStart();
  await run('show 1', 'Execute', 'Found task #1.');
  await run('remove 1', 'Execute', 'Removed task #1.');
  await allAtStart();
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
  assert.equal(await js('document.activeElement.getAttribute("aria-expanded")'), 'true');
  assert.equal(await js('document.activeElement.getAttribute("aria-controls")'), 'completed-tasks');
  assert.equal(await js('document.activeElement.id'), 'completed-toggle');
  assert.equal(await js('document.activeElement.matches(":focus-visible")'), true);
  assert.equal(await js('getComputedStyle(document.activeElement).outlineStyle'), 'solid');
  await key(' ', 'Space', 32);
  assert.equal(await view('completedExpanded'), false);
  assert.equal(await js('document.activeElement.getAttribute("aria-expanded")'), 'false');
  assert.equal(await js('document.querySelector("#completed-tasks").hidden'), true);
  assert.equal(await js('document.querySelector("#completed-tasks").childElementCount'), 0);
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
  const beforeAnalyze = await fixture.snapshot();
  const requestsBeforeAnalyze = host.traffic.length;
  const visibleTasks = [await ids(pending), await ids(completed)];
  await run('filter completed @low', 'Analyze', 'Analysis passed.');
  assert.deepEqual(await view('criteria'), { priority: 'high' });
  assert.equal(await view('groups.pending.page'), 2);
  assert.equal(await view('groups.completed.page'), 2);
  assert.equal(await view('completedExpanded'), true);
  assert.deepEqual([await ids(pending), await ids(completed)], visibleTasks);
  assert.deepEqual(host.traffic.slice(requestsBeforeAnalyze), ['POST ' + analyze]);
  assert.deepEqual(await fixture.snapshot(), beforeAnalyze);
  await js('window.scrollTo(0,0)'); await screenshot('desktop-tasklang-details');
  const target = completedIds.at(-1);
  await run('show ' + target, 'Execute', 'Found task #' + target + '.');
  assert.deepEqual(await ids(selected), [target]);
  assert.deepEqual(await view('counts'), { total: 242, pending: 121, completed: 121 });
  await run('filter pending @low', 'Execute', 'Found 40 tasks.');
  assert.deepEqual(await view('criteria'), { status: 'pending', priority: 'low' });
  assert.equal(await view('groups.pending.count'), 40);
  await page(pending, 'Pending', 1, 40);
  assert.deepEqual(await ids(pending), pendingIds.filter((_id, index) => (index + 1) % 3 === 0).slice(0, 10));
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
  await allAtStart();
  assert.equal(await read('.command-feedback'), '');
  assert.deepEqual(host.traffic.slice(writeStart), ['GET ' + list]);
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
