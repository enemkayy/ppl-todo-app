/** Exercise GUI task actions (ACT-01–ACT-06) in Chromium with the real Express app and a guarded MongoDB fixture. */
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
const tasksPath = '/api/tasks';
const execute = '/api/dsl/execute';
const failRead = { status: 500, body: { ok: false, error: { code: 'INTERNAL_ERROR', message: 'Fixture list failure.' } } };
const failWrite = { status: 500, body: { ok: false, error: { code: 'INTERNAL_ERROR', message: 'An internal error occurred' } } };
const q = JSON.stringify;

assert.equal(process.env.MONGODB_URI, 'mongodb://127.0.0.1:27017/todopp_test');
assert.ok(binary, 'Set TODOPP_CHROME to a Chrome or Chromium executable.');
await access(join(dist, 'index.html'));
await mkdir(artifacts, { recursive: true });

/** Return the application calendar date, shifted by whole days, in the approved timezone. */
function appDate(offsetDays = 0) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const date = new Date(today + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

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

// Read the shared task-view bindings from React props to check resets without adding test hooks to production code.
const bindings = '(function(){const root=document.querySelector("#root");const key=Object.keys(root).find(k=>k.startsWith("__reactContainer$"));'
  + 'function find(f){for(;f;f=f.sibling){const v=f.memoizedProps?.taskView;if(v?.groups&&v?.executeWithTasks)return v;'
  + 'if(f.child){const match=find(f.child);if(match)return match;}}}return find(root[key].stateNode.current)})()';
const deleteDialog = 'document.querySelector("dialog.delete-task-dialog")';
const formDialog = 'document.querySelector("dialog.task-form-dialog")';
const completedToggle = 'document.getElementById("completed-toggle")';
const fallback = 'document.querySelector(".task-status-fallback")';
const success = 'document.querySelector(".task-action-success")';
const internalError = 'An internal error occurred';

/** Find a task row by its visible numeric ID. */
const row = id => '[...document.querySelectorAll(".task-card")].find(row => row.querySelector(".task-id").textContent === '
  + q('#' + id) + ')';
/** Find a task's status toggle. */
const toggle = id => 'document.getElementById(' + q('task-status-' + id) + ')';
/** Find a task's action menu button. */
const trigger = id => 'document.getElementById(' + q('task-actions-' + id) + ')';
/** Find a task's open action menu. */
const menu = id => 'document.getElementById(' + q('task-actions-' + id + '-menu') + ')';
/** Find one item of a task's open action menu by its text. */
const menuItem = (id, name) => '[...(' + menu(id) + '?.querySelectorAll("[role=menuitem]") ?? [])].find(item => '
  + 'item.textContent.trim() === ' + q(name) + ')';
/** Find a button in the delete dialog by its text. */
const deleteButton = name => '[...' + deleteDialog + '.querySelectorAll("button")].find(b => b.textContent.trim() === '
  + q(name) + ')';
/** Find a page button by its visible text. */
const pageButton = text => '[...document.querySelectorAll("button")].find(b => b.textContent.trim() === ' + q(text) + ')';

/** Bind page helpers to one browser and fixture server. */
function actionDriver(chrome, host, fixture) {
  const { js, key, send } = chrome;
  const helpers = {
    /** Wait for the list to finish loading and for no shared operation to be pending. */
    idle: () => waitFor(() => js('!' + bindings + '.isLoading && ' + bindings + '.pendingOperation === null'), 'idle list'),
    /** Read one value from the shared task-view bindings. */
    view: expression => js(bindings + '.' + expression),
    /** Capture the current view, both pages, and the disclosure for transition checks. */
    presentationState: () => js('(() => { const v = ' + bindings + '; return { kind: v.viewKind, criteria: v.criteria,'
      + ' pending: v.groups.pending.page, completed: v.groups.completed.page, expanded: v.completedExpanded }; })()'),
    /** Name the focused element by its ID or accessible label. */
    focused: () => js('document.activeElement?.id || document.activeElement?.getAttribute("aria-label") || null'),
    /** Click an element found by a page expression. */
    click: expression => js(expression + '.click()'),
    /** Send a pointer click through Chromium so native focus and activation are exercised. */
    async pointerClick(expression) {
      // Pointer events use viewport coordinates, so bring an offscreen target into view first.
      const center = await js('(() => { const target = ' + expression + '; target.scrollIntoView({ block: "nearest" });'
        + ' const { x, y, width, height } = target.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; })()');
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...center });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...center });
    },
    /** Press a key that has no text. */
    async press(value, code, windowsVirtualKeyCode, modifiers = 0) {
      const input = { key: value, code, windowsVirtualKeyCode, modifiers };
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...input });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...input });
    },
    /** Read a task's status feedback text. */
    feedbackText: id => js('document.getElementById(' + q('task-status-' + id + '-feedback') + ')?.textContent ?? null'),

    /** Read every task write the browser sent, in order. */
    writes() {
      return chrome.requests.filter(request => ['POST', 'PATCH', 'DELETE'].includes(request.method)
        && request.url.startsWith(host.url + tasksPath)).map(request => ({
        method: request.method, path: new URL(request.url).pathname,
        ...(request.postData && { body: JSON.parse(request.postData) }),
      }));
    },

    /** Change the console draft through its native input event. */
    changeCommand: command => js('(() => { const input = document.querySelector("#tasklang-command");'
      + ' Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, ' + q(command) + ');'
      + ' input.dispatchEvent(new Event("input", { bubbles: true })); })()'),

    /** Start a TaskLang command through the console without waiting for its result. */
    async execute(command) {
      await helpers.changeCommand(command);
      await js('document.querySelector(".command-actions .button-primary").click()');
    },

    /** Wait for console feedback and any refresh that follows it. */
    async feedback(text) {
      await waitFor(() => js('document.querySelector("#command-feedback").textContent.includes(' + q(text) + ')'), text);
      await helpers.idle();
    },

    /** Run a TaskLang command through the console and wait for its feedback and any refresh. */
    async run(command, feedback) {
      await helpers.execute(command);
      await helpers.feedback(feedback);
    },

    /** Open one task's action menu with a pointer click and wait for it. */
    async openMenu(id) {
      await helpers.pointerClick(trigger(id));
      await waitFor(() => js('Boolean(' + menu(id) + ')'), 'action menu for task #' + id);
    },

    /** Open delete confirmation for one task through its action menu. */
    async openDelete(id) {
      await helpers.openMenu(id);
      await js(menuItem(id, 'Delete') + '.click()');
      await waitFor(() => js(deleteDialog + '?.open === true'), 'open delete dialog');
    },

    /** Check that the shared view returned to All with both pages at 1 and Completed collapsed. */
    async assertAllAtStart() {
      await helpers.idle();
      assert.equal(await helpers.view('viewKind'), 'all');
      assert.deepEqual(await helpers.view('criteria'), {});
      assert.equal(await helpers.view('groups.pending.page'), 1);
      assert.equal(await helpers.view('groups.completed.page'), 1);
      assert.equal(await helpers.view('completedExpanded'), false);
    },

    /** Read a row's status presentation, its single status control, and its deadline. */
    presentation: id => js('(() => { const card = ' + row(id) + '; if (!card) return null;'
      + ' const control = card.querySelectorAll("[role=checkbox]"); const icon = control[0]?.querySelector("svg");'
      + ' const deadline = card.querySelector(".task-deadline");'
      + ' return { status: card.dataset.status, controls: control.length, decorative: card.querySelectorAll(":scope > svg").length,'
      + ' checked: control[0]?.getAttribute("aria-checked"), name: control[0]?.getAttribute("aria-label"),'
      + ' badge: card.querySelector(".task-status").textContent,'
      + ' indicator: [getComputedStyle(icon).color, getComputedStyle(icon).backgroundColor], iconHidden: icon.getAttribute("aria-hidden"),'
      + ' title: getComputedStyle(card.querySelector(".task-name span:last-child")).textDecorationLine,'
      + ' background: getComputedStyle(card).backgroundColor,'
      + ' tone: deadline?.dataset.tone ?? null, deadline: deadline?.textContent ?? null,'
      + ' deadlineColor: deadline ? getComputedStyle(deadline).color : null,'
      + ' menus: card.querySelectorAll("[aria-haspopup=menu]").length }; })()'),

    /** Measure the indicator, description, priority column and pill, and menu button of one row. */
    layout: id => js('(() => { const card = ' + row(id) + '; const box = el => el.getBoundingClientRect();'
      + ' const [r, t, d, c, p, m] = [card, card.querySelector(".task-status-toggle"), card.querySelector(".task-description"),'
      + ' card.querySelector(".task-priority"), card.querySelector(".priority"), card.querySelector(".task-actions-trigger")].map(box);'
      + ' const padding = parseFloat(getComputedStyle(card).paddingLeft);'
      + ' return { padding, row: [r.left, r.right, r.top, r.bottom], toggle: [t.left, t.right, t.width, t.height, t.top],'
      + ' description: [d.left, d.right, d.width], column: [c.left, c.right, c.top, c.bottom],'
      + ' pill: [p.left, p.right, p.top, p.bottom, p.width], menu: [m.left, m.right, m.top, m.bottom] }; })()'),

    /** Let queued events and requests settle before asserting that nothing was sent. */
    settle: () => js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50))))'),
    /** Capture tasks and counters for persistence and no-write assertions. */
    snapshot: () => fixture.snapshot(),
    key,
  };
  return helpers;
}

/** Reduce a stored snapshot to public task fields. */
function storedTasks(snapshot) {
  return snapshot.tasks.map(({ id, title, status, priority, dueDate, tags }) => ({ id, title, status, priority, dueDate, tags }));
}

/** Check that a row's priority pill is centered in its column and the menu button follows that column. */
function assertRowLayout(layout, label) {
  const center = ([start, end]) => (start + end) / 2;
  const [rowLeft, rowRight] = layout.row;
  const [toggleLeft, toggleRight, toggleWidth, toggleHeight] = layout.toggle;
  const [columnLeft, columnRight, columnTop, columnBottom] = layout.column;
  const [pillLeft, pillRight, pillTop, pillBottom, pillWidth] = layout.pill;
  const [menuLeft, menuRight, menuTop, menuBottom] = layout.menu;
  assert.ok(Math.abs(toggleLeft - rowLeft - layout.padding) <= 1, label + ': toggle at the row start');
  assert.deepEqual([toggleWidth, toggleHeight], [19, 19], label + ': indicator footprint');
  assert.ok(toggleRight <= layout.description[0], label + ': toggle before the description');
  assert.ok(layout.description[2] > 0, label + ': description has room');
  assert.ok(layout.description[1] <= columnLeft, label + ': priority column after the description');
  assert.ok(Math.abs(center([pillLeft, pillRight]) - center([columnLeft, columnRight])) <= 1, label + ': pill centered horizontally');
  assert.ok(Math.abs(center([pillTop, pillBottom]) - center([columnTop, columnBottom])) <= 1, label + ': pill centered vertically');
  assert.ok(pillWidth < columnRight - columnLeft, label + ': pill keeps its intrinsic width');
  assert.ok(menuLeft >= columnRight && menuLeft - columnRight <= 12, label + ': menu immediately after the priority column');
  assert.ok(Math.abs(center([menuTop, menuBottom]) - center([pillTop, pillBottom])) <= 1, label + ': menu aligned with the pill');
  assert.ok(menuRight <= rowRight - layout.padding + 1, label + ': menu inside the row');
}

mongoTest('GUI task actions: complete, reopen, presentation, and layout', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Submit lab report', priority: 'high', dueDate: appDate(0), tags: ['school'] });
  await service.createTask({ title: 'Review TaskLang notes', priority: 'medium', dueDate: appDate(1), tags: ['ppl'] });
  await service.createTask({ title: 'Archive old slides', priority: 'low', dueDate: appDate(-2), tags: ['demo', 'cleanup'] });
  const done = await service.createTask({ title: 'Read chapter 4', priority: 'low', dueDate: appDate(10) });
  await service.updateTaskStatus(done.id, 'completed');
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, send, screenshot } = chrome;
  const act = actionDriver(chrome, host, fixture);

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 950, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('Boolean(' + toggle(3) + ')'), 'seeded tasks');
  await act.idle();

  // ACT-01: one accessible status control per task at the indicator position, and one menu after the priority pill.
  const pending = await act.presentation(3);
  assert.deepEqual(pending, {
    status: 'pending', controls: 1, decorative: 0, checked: 'false', name: 'Complete task #3', badge: 'Pending',
    indicator: ['rgb(119, 118, 135)', 'rgba(0, 0, 0, 0)'], iconHidden: 'true', title: 'none',
    background: 'rgba(0, 0, 0, 0)', tone: 'overdue', deadline: pending.deadline, deadlineColor: 'rgb(153, 27, 27)', menus: 1,
  });
  assert.match(pending.deadline, /· Overdue$/);
  assert.match((await act.presentation(1)).deadline, /· Today$/);
  assert.match((await act.presentation(2)).deadline, /· Tomorrow$/);
  assert.equal(await js('document.querySelectorAll(".task-card").length'), 3);
  assert.equal(await js('document.querySelectorAll(".task-card [role=checkbox]").length'), 3);
  assert.equal(await js('document.querySelectorAll(".task-card > svg, .task-edit-trigger, [aria-label^=\'Edit task\']").length'), 0);
  const tree = await send('Accessibility.getFullAXTree');
  const named = role => tree.nodes.filter(node => !node.ignored && node.role?.value === role).map(node => node.name?.value);
  assert.deepEqual(named('checkbox').filter(name => /^Complete task #\d+$/.test(name)).sort(),
    ['Complete task #1', 'Complete task #2', 'Complete task #3']);
  for (const id of [1, 2, 3]) assert.ok(named('button').includes('Actions for task #' + id), 'menu button ' + id);
  for (const id of [1, 2, 3]) assertRowLayout(await act.layout(id), 'desktop row ' + id);
  await js('document.querySelector(".task-list").scrollIntoView()');
  await screenshot('task-actions-desktop');
  console.log('Verified one named status control and one menu button per row, centered priority pills, and deadline urgency.');

  // ACT-01 and ACT-05: completion shows pending feedback, holds the shared lock, and sends one PATCH.
  const before = await act.snapshot();
  const patch = host.hold('PATCH', tasksPath + '/3');
  await act.pointerClick(toggle(3));
  await patch.started;
  await waitFor(async () => await act.feedbackText(3) === 'Completing task…', 'completion feedback');
  assert.equal(await js(toggle(3) + '.getAttribute("aria-busy")'), 'true');
  assert.equal(await js(toggle(3) + '.getAttribute("aria-checked")'), 'false');
  assert.equal(await js('[...document.querySelectorAll(".task-status-toggle, .task-actions-trigger")]'
    + '.every(control => control.getAttribute("aria-disabled") === "true")'), true);
  assert.equal(await js(pageButton('New Task') + '.disabled'), true);
  assert.equal(await act.focused(), 'task-status-3');
  await screenshot('task-actions-completing');
  await act.pointerClick(toggle(3));
  await act.click(toggle(1));
  await act.click(trigger(2));
  await act.settle();
  assert.equal(await js('Boolean(' + menu(2) + ')'), false);
  assert.equal(act.writes().length, 1);
  patch.release();
  await act.assertAllAtStart();
  assert.deepEqual(act.writes(), [{ method: 'PATCH', path: tasksPath + '/3', body: { status: 'completed' } }]);
  const afterComplete = storedTasks(await act.snapshot());
  assert.deepEqual(afterComplete, storedTasks(before).map(task => (task.id === 3 ? { ...task, status: 'completed' } : task)));
  assert.equal(await js('Boolean(' + row(3) + ')'), false);
  assert.match(await js('document.querySelector("#completed-toggle").textContent'), /Completed tasks \(2\)/);
  assert.equal(await act.focused(), 'completed-toggle');
  console.log('Verified pending feedback, the shared lock, one status PATCH, the All reset, and focus on the Completed header.');

  // The completed row uses the approved completed presentation and suppresses urgency.
  await act.click('document.querySelector("#completed-toggle")');
  await waitFor(() => js('Boolean(' + toggle(3) + ')'), 'expanded Completed');
  const completed = await act.presentation(3);
  assert.deepEqual(completed, {
    status: 'completed', controls: 1, decorative: 0, checked: 'true', name: 'Complete task #3', badge: 'Completed',
    indicator: ['rgb(255, 255, 255)', 'rgb(21, 128, 91)'], iconHidden: 'true', title: 'line-through',
    background: 'rgb(247, 247, 249)', tone: 'completed', deadline: completed.deadline, deadlineColor: 'rgb(104, 114, 131)', menus: 1,
  });
  assert.doesNotMatch(completed.deadline, /Overdue|Today|Tomorrow/);
  assertRowLayout(await act.layout(3), 'completed row');
  await screenshot('task-actions-completed-expanded');

  // ACT-02: reopen with the keyboard. The pending presentation and current urgency return.
  await js(toggle(3) + '.focus()');
  await act.key(' ', 'Space', 32);
  await act.assertAllAtStart();
  assert.deepEqual(act.writes().at(-1), { method: 'PATCH', path: tasksPath + '/3', body: { status: 'pending' } });
  assert.equal(act.writes().length, 2);
  assert.deepEqual(storedTasks(await act.snapshot()), storedTasks(before));
  const reopened = await act.presentation(3);
  assert.deepEqual([reopened.status, reopened.checked, reopened.tone, reopened.badge, reopened.title, reopened.background],
    ['pending', 'false', 'overdue', 'Pending', 'none', 'rgba(0, 0, 0, 0)']);
  assert.deepEqual(reopened.indicator, ['rgb(119, 118, 135)', 'rgba(0, 0, 0, 0)']);
  assert.match(reopened.deadline, /· Overdue$/);
  assert.equal(await act.focused(), 'task-status-3');

  // Enter also activates the toggle, and Today and Tomorrow urgency return after a round trip.
  await act.key('Enter', 'Enter', 13);
  await act.idle();
  assert.deepEqual(act.writes().at(-1), { method: 'PATCH', path: tasksPath + '/3', body: { status: 'completed' } });
  await act.run('reopen 3', 'Reopened task #3.');
  for (const id of [1, 2]) {
    await act.click(toggle(id));
    await act.idle();
    await act.click('document.querySelector("#completed-toggle[aria-expanded=false]")');
    await waitFor(() => js('Boolean(' + toggle(id) + ')'), 'completed task #' + id);
    assert.equal((await act.presentation(id)).tone, 'completed');
    await act.click(toggle(id));
    await act.idle();
    assert.match((await act.presentation(id)).deadline, id === 1 ? /· Today$/ : /· Tomorrow$/);
    assert.equal((await act.presentation(id)).tone, 'urgent');
  }
  assert.deepEqual(storedTasks(await act.snapshot()), storedTasks(before));
  console.log('Verified completed presentation, keyboard reopening, restored urgency, and status-only PATCH bodies.');
}, { timeout: 60_000 });

mongoTest('GUI task actions: menu keyboard, dismissal, and Edit delegation', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Prepare slides', priority: 'low', dueDate: '2027-03-01', tags: ['school', 'demo'] });
  await service.createTask({ title: 'Practice demo', priority: 'high' });
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, send, screenshot } = chrome;
  const act = actionDriver(chrome, host, fixture);
  const focusedItem = () => js('document.activeElement.getAttribute("role") === "menuitem" ? document.activeElement.textContent.trim() : null');

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('Boolean(' + trigger(2) + ')'), 'seeded tasks');
  await act.idle();
  const initial = await act.snapshot();
  const trafficBefore = host.traffic.length;

  // ACT-03: the menu button pattern with arrow keys, Home and End, wrapping, Escape, and focus restoration.
  assert.equal(await js(trigger(1) + '.getAttribute("aria-haspopup")'), 'menu');
  assert.equal(await js(trigger(1) + '.getAttribute("aria-expanded")'), 'false');
  await js(trigger(1) + '.focus()');
  await act.press('ArrowDown', 'ArrowDown', 40);
  await waitFor(focusedItem, 'menu focus');
  assert.equal(await js(trigger(1) + '.getAttribute("aria-expanded")'), 'true');
  assert.equal(await js(trigger(1) + '.getAttribute("aria-controls")'), 'task-actions-1-menu');
  assert.equal(await js(menu(1) + '.getAttribute("role")'), 'menu');
  assert.deepEqual(await js('[...' + menu(1) + '.querySelectorAll("[role=menuitem]")].map(item => item.textContent.trim())'),
    ['Edit', 'Delete']);
  const tree = await send('Accessibility.getFullAXTree');
  const named = role => tree.nodes.filter(node => !node.ignored && node.role?.value === role).map(node => node.name?.value);
  assert.deepEqual(named('menuitem'), ['Edit', 'Delete']);
  assert.ok(named('menu').includes('Actions for task #1'));
  const sequence = [];
  sequence.push(await focusedItem());
  for (const [name, code, keyCode] of [['ArrowDown', 'ArrowDown', 40], ['ArrowDown', 'ArrowDown', 40], ['End', 'End', 35],
    ['Home', 'Home', 36], ['ArrowUp', 'ArrowUp', 38]]) {
    await act.press(name, code, keyCode);
    sequence.push(await focusedItem());
  }
  assert.deepEqual(sequence, ['Edit', 'Delete', 'Edit', 'Delete', 'Edit', 'Delete']);
  await act.press('Escape', 'Escape', 27);
  await waitFor(async () => !(await js('Boolean(' + menu(1) + ')')), 'menu closed by Escape');
  assert.equal(await act.focused(), 'task-actions-1');
  assert.equal(await js(trigger(1) + '.getAttribute("aria-expanded")'), 'false');

  // ArrowUp opens on the last item. Tab closes the menu and moves on.
  await act.press('ArrowUp', 'ArrowUp', 38);
  await waitFor(async () => await focusedItem() === 'Delete', 'last item focus');
  await act.press('Tab', 'Tab', 9);
  await waitFor(async () => !(await js('Boolean(' + menu(1) + ')')), 'menu closed by Tab');
  const tabFocus = await act.focused();
  await js(trigger(1) + '.focus()');
  await act.press('ArrowDown', 'ArrowDown', 40);
  await waitFor(async () => await focusedItem() === 'Edit', 'first item focus');
  await act.press('Tab', 'Tab', 9, 8);
  await waitFor(async () => !(await js('Boolean(' + menu(1) + ')')), 'menu closed by Shift+Tab');
  const shiftTabFocus = await act.focused();

  // A pointer opens the menu. Clicking the button again or anywhere outside closes it.
  await act.openMenu(2);
  await js('document.querySelector(".task-list").scrollIntoView()');
  await screenshot('task-actions-menu-open');
  await act.pointerClick(trigger(2));
  await waitFor(async () => !(await js('Boolean(' + menu(2) + ')')), 'menu closed by its button');
  await act.openMenu(2);
  await act.pointerClick('document.querySelector(".dashboard-hero")');
  await waitFor(async () => !(await js('Boolean(' + menu(2) + ')')), 'menu closed by an outside click');
  // Focus moving to another row's control also closes the menu. The open popup covers the next row's button.
  await act.openMenu(1);
  await js(trigger(2) + '.focus()');
  await waitFor(async () => !(await js('Boolean(' + menu(1) + ')')), 'menu closed by focus leaving');
  await act.openMenu(1);
  await js(toggle(1) + '.focus()');
  const sameRowFocus = { open: await js('Boolean(' + menu(1) + ')'), focused: await act.focused() };
  await js(trigger(2) + '.focus()');
  await act.openMenu(1);
  // Press the status toggle and release outside it to test pointer dismissal without activating a PATCH.
  const position = await js('(() => { const box = ' + toggle(1) + '.getBoundingClientRect();'
    + ' return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; })()');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...position });
  const sameRowPointer = { open: await js('Boolean(' + menu(1) + ')'), focused: await act.focused() };
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x: 2, y: 2 });
  await js(trigger(2) + '.focus()');

  // Delete activation by keyboard focuses Cancel, then Escape returns to the menu button.
  await js(trigger(1) + '.focus()');
  await act.press('ArrowUp', 'ArrowUp', 38);
  await waitFor(async () => await focusedItem() === 'Delete', 'Delete focus');
  await act.key('Enter', 'Enter', 13);
  await waitFor(() => js(deleteDialog + '?.open === true'), 'keyboard delete confirmation');
  assert.equal(await js('document.activeElement === ' + deleteButton('Cancel')), true);
  await act.press('Escape', 'Escape', 27);
  await waitFor(async () => !(await js('Boolean(' + deleteDialog + ')')), 'closed delete confirmation');
  assert.equal(await act.focused(), 'task-actions-1');
  await act.settle();
  assert.equal(host.traffic.length, trafficBefore);
  assert.deepEqual(await act.snapshot(), initial);
  console.log('Verified menu opening, arrow, Home, End, Escape, Tab, and outside dismissal without requests.');

  // ACT-03: Edit opens the existing form with the selected task, then Cancel writes nothing and restores focus.
  await js(trigger(1) + '.focus()');
  await act.key('Enter', 'Enter', 13);
  await waitFor(async () => await focusedItem() === 'Edit', 'Edit focus');
  await act.key('Enter', 'Enter', 13);
  await waitFor(() => js(formDialog + '?.open === true'), 'edit form');
  assert.equal(await js('document.activeElement === ' + formDialog + '.querySelector("textarea")'), true);
  assert.equal(await js('document.querySelectorAll("dialog").length'), 1);
  assert.equal(await js(formDialog + '.querySelector("h2").textContent.trim()'), 'Edit Task #1');
  const fields = await js('[...' + formDialog + '.querySelectorAll(".task-form-input")].map(input => input.value)');
  assert.deepEqual(fields, ['Prepare slides', 'low', '2027-03-01', 'school demo']);
  await act.click('[...' + formDialog + '.querySelectorAll("button")].find(b => b.textContent.trim() === "Cancel")');
  await waitFor(async () => !(await js('Boolean(' + formDialog + ')')), 'closed form');
  assert.equal(await act.focused(), 'task-actions-1');
  assert.deepEqual(await act.snapshot(), initial);

  // A pointer Edit saves only the changed field through the existing form.
  await act.openMenu(2);
  await js(menuItem(2, 'Edit') + '.click()');
  await waitFor(() => js(formDialog + '?.open === true'), 'edit form');
  assert.equal(await js(formDialog + '.querySelector("h2").textContent.trim()'), 'Edit Task #2');
  await js('(() => { const select = ' + formDialog + '.querySelector("select"); select.value = "medium";'
    + ' select.dispatchEvent(new Event("change", { bubbles: true })); })()');
  await act.click('[...' + formDialog + '.querySelectorAll("button")].find(b => b.textContent.trim() === "Save Changes")');
  await waitFor(async () => !(await js('Boolean(' + formDialog + ')')), 'saved form');
  await act.assertAllAtStart();
  assert.deepEqual(act.writes(), [{ method: 'PATCH', path: tasksPath + '/2', body: { priority: 'medium' } }]);

  // The New Task control still creates through the same form.
  await act.click(pageButton('New Task'));
  await waitFor(() => js(formDialog + '?.open === true'), 'create form');
  await js(formDialog + '.querySelector("textarea").focus()');
  await send('Input.insertText', { text: 'Created after actions' });
  await act.click('[...' + formDialog + '.querySelectorAll("button")].find(b => b.textContent.trim() === "Create Task")');
  await waitFor(async () => !(await js('Boolean(' + formDialog + ')')), 'created');
  await act.idle();
  assert.deepEqual(act.writes().at(-1), { method: 'POST', path: tasksPath, body: { title: 'Created after actions', priority: 'medium' } });
  assert.equal(await js('document.querySelectorAll(".task-card").length'), 3);
  for (const id of [1, 2, 3]) {
    await act.openMenu(id);
    assert.equal(await js('[...' + menu(id) + '.querySelectorAll("[role=menuitem]")].filter(item => item.textContent.trim() === "Edit").length'), 1);
    await act.press('Escape', 'Escape', 27);
  }
  console.log('Verified Edit delegation to the existing form by keyboard and pointer, and unchanged create behavior.');
  assert.deepEqual({ tabFocus, shiftTabFocus, sameRowFocus, sameRowPointer }, {
    tabFocus: 'task-status-2', shiftTabFocus: 'task-status-1',
    sameRowFocus: { open: false, focused: 'task-status-1' },
    sameRowPointer: { open: false, focused: 'task-status-1' },
  });
}, { timeout: 60_000 });

mongoTest('GUI task actions: delete confirmation, failures, and refresh', async (_t, fixture) => {
  const { service } = await fixture.open();
  for (const title of ['Plan sprint', 'Draft report', 'Email lecturer', 'Book room']) {
    await service.createTask({ title, priority: 'medium', tags: ['team'] });
  }
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, send, screenshot } = chrome;
  const act = actionDriver(chrome, host, fixture);

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('Boolean(' + trigger(4) + ')'), 'seeded tasks');
  await act.idle();
  const initial = await act.snapshot();

  // ACT-04: the dialog names the target, starts on Cancel, and closing paths write nothing.
  await act.openDelete(2);
  assert.equal(await js(deleteDialog + '.matches(":modal")'), true);
  assert.equal(await js(deleteDialog + '.querySelector("h2").textContent'), 'Delete task #2?');
  assert.match(await js(deleteDialog + '.textContent'), /Draft report will be permanently deleted/);
  const tree = await send('Accessibility.getFullAXTree');
  const dialogNode = tree.nodes.find(node => !node.ignored && node.role?.value === 'alertdialog');
  assert.equal(dialogNode?.name?.value, 'Delete task #2?');
  assert.match(dialogNode?.description?.value ?? '', /Draft report/);
  assert.equal(await js('document.activeElement.textContent.trim()'), 'Cancel');
  await act.press('Tab', 'Tab', 9);
  assert.equal(await js('document.activeElement.textContent.trim()'), 'Delete Task');
  await act.press('Tab', 'Tab', 9, 8);
  assert.equal(await js('document.activeElement.textContent.trim()'), 'Cancel');
  await screenshot('task-actions-delete-dialog');
  await act.key('Enter', 'Enter', 13);
  await waitFor(async () => !(await js('Boolean(' + deleteDialog + ')')), 'cancelled');
  assert.equal(await act.focused(), 'task-actions-2');
  await act.openDelete(2);
  await act.press('Escape', 'Escape', 27);
  await waitFor(async () => !(await js('Boolean(' + deleteDialog + ')')), 'escaped');
  assert.equal(await act.focused(), 'task-actions-2');
  await act.settle();
  assert.deepEqual(act.writes(), []);
  assert.deepEqual(await act.snapshot(), initial);
  console.log('Verified dialog naming, initial focus, Cancel and Escape without writes, and focus restoration.');

  // A failed deletion keeps the dialog and the active view, blocks duplicates and closing while pending.
  await act.run('filter @medium', 'Found 4 tasks.');
  assert.equal(await act.view('viewKind'), 'filtered');
  const failing = host.hold('DELETE', tasksPath + '/2');
  await act.openDelete(2);
  await act.click(deleteButton('Delete Task'));
  await failing.started;
  await waitFor(() => js(deleteButton('Deleting…') + '?.getAttribute("aria-disabled") === "true"'), 'pending deletion');
  assert.equal(await js(deleteButton('Cancel') + '.getAttribute("aria-disabled")'), 'true');
  assert.equal(await js(deleteDialog + '.querySelector("[role=status]").textContent'), 'Deleting task…');
  await screenshot('task-actions-deleting');
  await act.click(deleteButton('Deleting…'));
  await act.click(deleteButton('Cancel'));
  await act.press('Escape', 'Escape', 27);
  await act.press('Escape', 'Escape', 27);
  await act.settle();
  assert.equal(await js(deleteDialog + '?.open'), true);
  assert.equal(act.writes().length, 1);
  failing.release(failWrite);
  await waitFor(() => js(deleteDialog + '.querySelector("[role=alert]")?.textContent === "An internal error occurred"'), 'failure');
  await act.idle();
  assert.equal(await js(deleteDialog + '?.open'), true);
  assert.equal(await js(deleteButton('Delete Task') + '.getAttribute("aria-disabled")'), null);
  assert.equal(await act.view('viewKind'), 'filtered');
  assert.deepEqual(await act.view('criteria'), { priority: 'medium' });
  assert.deepEqual(await act.snapshot(), initial);
  await screenshot('task-actions-delete-failed');

  // Retrying from the same dialog deletes only the intended numeric ID and resets the view.
  await act.click(deleteButton('Delete Task'));
  await waitFor(async () => !(await js('Boolean(' + deleteDialog + ')')), 'deleted');
  await act.assertAllAtStart();
  assert.deepEqual(act.writes(), [{ method: 'DELETE', path: tasksPath + '/2' }, { method: 'DELETE', path: tasksPath + '/2' }]);
  const afterDelete = await act.snapshot();
  assert.deepEqual(storedTasks(afterDelete), storedTasks(initial).filter(task => task.id !== 2));
  assert.deepEqual(afterDelete.counters, initial.counters);
  assert.equal(await js('Boolean(' + row(2) + ')'), false);
  assert.equal(await act.focused(), 'tasks-title');
  console.log('Verified a preserved dialog and view after failure, blocked duplicates and closing, and one targeted deletion.');

  // A successful deletion followed by a failed refresh closes the dialog and leaves core's stale-list retry.
  const beforeStaleDelete = await act.snapshot();
  const beforeStaleDeleteTraffic = host.traffic.length;
  const read = host.hold('GET', tasksPath);
  await act.openDelete(3);
  await act.click(deleteButton('Delete Task'));
  await read.started;
  await waitFor(async () => !(await js('Boolean(' + deleteDialog + ')')), 'closed on success');
  const deletionWhileRefreshing = await js(success + '?.textContent ?? null');
  read.release(failRead);
  await waitFor(() => js('document.querySelector(".list-error")?.textContent.includes("The task list may be out of date.") ?? false'),
    'stale list');
  await act.idle();
  assert.equal(await js('document.querySelector(".list-error").textContent.includes("delete")'), false);
  assert.deepEqual(host.traffic.slice(beforeStaleDeleteTraffic), ['DELETE ' + tasksPath + '/3', 'GET ' + tasksPath]);
  assert.deepEqual(act.writes().at(-1), { method: 'DELETE', path: tasksPath + '/3' });
  const staleDelete = await act.snapshot();
  assert.deepEqual(staleDelete, { ...beforeStaleDelete, tasks: beforeStaleDelete.tasks.filter(task => task.id !== 3) });
  assert.equal(await js('Boolean(' + row(3) + ')'), true);
  assert.equal(await act.focused(), 'task-actions-3');
  const deletionAfterFailure = await js(success + '?.textContent ?? null');
  await act.assertAllAtStart();
  const writesBeforeRetry = act.writes().length;
  const trafficBeforeRetry = host.traffic.length;
  await act.click(pageButton('Retry task list'));
  await waitFor(async () => !(await js('Boolean(' + row(3) + ')')), 'retried list');
  await act.idle();
  assert.deepEqual(host.traffic.slice(trafficBeforeRetry), ['GET ' + tasksPath]);
  assert.equal(act.writes().length, writesBeforeRetry);
  assert.equal(await js('Boolean(document.querySelector(".list-error"))'), false);
  assert.deepEqual(await act.snapshot(), staleDelete);
  await act.assertAllAtStart();
  assert.deepEqual([deletionWhileRefreshing, deletionAfterFailure, await js(success + '?.textContent ?? null')],
    Array(3).fill('Deleted task #3.'));
  console.log('Verified close-on-success with a failed refresh, the stale-list message, and the read-only retry.');
}, { timeout: 60_000 });

for (const navigation of ['pagination', 'Completed disclosure']) {
  mongoTest('GUI task actions: status failure across ' + navigation, async (_t, fixture) => {
    const { service } = await fixture.open();
    for (let id = 1; id <= 12; id++) {
      const task = await service.createTask({ title: 'Task ' + id, priority: 'medium' });
      if (navigation === 'Completed disclosure') await service.updateTaskStatus(task.id, 'completed');
    }
    const host = await fixtureServer(fixture, service);
    const chrome = await browser(fixture, { binary, artifacts });
    const { js, send } = chrome;
    const act = actionDriver(chrome, host, fixture);
    const id = 12;
    const other = 11;
    const pagingPending = navigation === 'pagination';
    const nextStatus = pagingPending ? 'completed' : 'pending';
    const pendingText = pagingPending ? 'Completing task' : 'Reopening task';
    const errorPrefix = pagingPending ? 'Could not complete task' : 'Could not reopen task';
    const group = pagingPending ? 'Pending' : 'Completed';
    const pageOne = 'document.querySelector("[aria-label=\'' + group + ' page 1\']")';
    const pageTwo = 'document.querySelector("[aria-label=\'' + group + ' page 2\']")';
    const stateOnPageTwo = { kind: 'filtered', criteria: pagingPending
      ? { status: 'pending', priority: 'medium' } : { priority: 'medium' },
    pending: pagingPending ? 2 : 1, completed: pagingPending ? 1 : 2, expanded: !pagingPending };

    await send('Page.navigate', { url: host.url });
    await waitFor(() => js('Boolean(document.querySelector("#tasks-title"))'), 'dashboard mounted');
    await act.idle();
    await act.run(pagingPending ? 'filter pending @medium' : 'filter @medium', 'Found 12 tasks.');
    if (!pagingPending) await act.click(completedToggle);
    await act.click(pageTwo);
    await waitFor(() => js('Boolean(' + toggle(id) + ')'), 'task on page two');
    assert.deepEqual(await act.presentationState(), stateOnPageTwo);
    const before = await act.snapshot();
    const trafficBefore = host.traffic.length;
    const patch = host.hold('PATCH', tasksPath + '/' + id);
    await act.click(toggle(id));
    await patch.started;
    assert.equal(await act.feedbackText(id), pendingText + '…');

    const hideRow = pagingPending ? pageOne : completedToggle;
    const revealRow = pagingPending ? pageTwo : completedToggle;
    await act.click(hideRow);
    await waitFor(() => js(toggle(id) + ' === null'), 'task unmounted during PATCH');
    const viewWhileHidden = await act.presentationState();
    assert.deepEqual(viewWhileHidden, pagingPending ? { ...stateOnPageTwo, pending: 1 } : { ...stateOnPageTwo, expanded: false });
    const hiddenPending = await js(fallback + '?.textContent ?? null');

    await act.click(revealRow);
    await waitFor(() => js('Boolean(' + toggle(id) + ')'), 'task remounted during PATCH');
    const returnedPending = await act.feedbackText(id);
    const busyAfterRemount = await js(toggle(id) + '.getAttribute("aria-busy")');
    assert.equal(await act.feedbackText(other), '');
    assert.equal(await js(toggle(id) + '.getAttribute("aria-checked")'), String(!pagingPending));
    assert.equal(await js(fallback + '?.textContent ?? ""'), '');
    await act.click(toggle(id));
    await js(hideRow + '.focus()');
    await act.key('Enter', 'Enter', 13);
    await waitFor(() => js(toggle(id) + ' === null'), 'task unmounted before PATCH failure');
    const focusBeforeFailure = await act.focused();
    patch.release(failWrite);
    await act.idle();
    assert.deepEqual(await act.presentationState(), viewWhileHidden);
    assert.equal(await act.focused(), focusBeforeFailure);
    const hiddenFailure = await js(fallback + '?.querySelector("[role=alert]")?.textContent ?? null');

    await act.click(revealRow);
    await waitFor(() => js('Boolean(' + toggle(id) + ')'), 'task remounted after PATCH failure');
    const returnedFailure = await act.feedbackText(id);
    const describedBy = await js(toggle(id) + '.getAttribute("aria-describedby")');
    assert.deepEqual(await act.presentationState(), stateOnPageTwo);
    assert.equal(await js(toggle(id) + '.getAttribute("aria-checked")'), String(!pagingPending));
    assert.equal(await act.feedbackText(other), '');
    assert.equal(await js(fallback + '?.textContent ?? ""'), '');
    assert.deepEqual(host.traffic.slice(trafficBefore), ['PATCH ' + tasksPath + '/' + id]);
    assert.deepEqual(act.writes(), [{ method: 'PATCH', path: tasksPath + '/' + id, body: { status: nextStatus } }]);
    assert.deepEqual(await act.snapshot(), before);
    assert.deepEqual({ hiddenPending, returnedPending, busyAfterRemount, hiddenFailure, returnedFailure, describedBy }, {
      hiddenPending: pendingText + ' #' + id + '…', returnedPending: pendingText + '…', busyAfterRemount: 'true',
      hiddenFailure: errorPrefix + ' #' + id + '. ' + internalError, returnedFailure: internalError,
      describedBy: 'task-status-' + id + '-feedback',
    });
  }, { timeout: 60_000 });
}

for (const nextStatus of ['completed', 'pending']) {
  mongoTest('GUI task actions: committed ' + nextStatus + ' status with a failed refresh', async (_t, fixture) => {
    const { service } = await fixture.open();
    const status = nextStatus === 'completed' ? 'pending' : 'completed';
    const task = await service.createTask({ title: 'Change status', priority: 'high', tags: ['team'], dueDate: '2027-03-01' });
    await service.createTask({ title: 'Keep status', priority: 'low' });
    if (status === 'completed') await service.updateTaskStatus(task.id, status);
    const host = await fixtureServer(fixture, service);
    const chrome = await browser(fixture, { binary, artifacts });
    const { js, send } = chrome;
    const act = actionDriver(chrome, host, fixture);
    const id = task.id;

    await send('Page.navigate', { url: host.url });
    await waitFor(() => js('Boolean(document.querySelector("#tasks-title"))'), 'dashboard mounted');
    await act.idle();
    await act.run('filter ' + status + ' @high', 'Found 1 task.');
    const before = await act.snapshot();
    const requestStart = host.traffic.length;
    const refresh = host.hold('GET', tasksPath);
    await act.click(toggle(id));
    await refresh.started;
    await waitFor(() => act.view('pendingOperation === null'), 'settled PATCH while GET is held');
    const whileRefreshing = await js(success + '?.textContent ?? null');
    refresh.release(failRead);
    await act.idle();
    await act.assertAllAtStart();
    assert.equal(await act.view('stale'), true);
    assert.match(await js('document.querySelector(".list-error").textContent'), /The task list may be out of date/);
    assert.equal(await act.feedbackText(id), status === 'pending' ? '' : null);
    assert.equal((await act.view('collection')).find(entry => entry.id === id).status, status);
    if (status === 'completed') await act.click(completedToggle);
    assert.equal(await js(toggle(id) + '.getAttribute("aria-checked")'), String(status === 'completed'));
    const afterFailure = await js(success + '?.textContent ?? null');
    const after = await act.snapshot();
    assert.deepEqual(storedTasks(after), storedTasks(before).map(entry => entry.id === id ? { ...entry, status: nextStatus } : entry));
    assert.deepEqual(after.tasks.filter(entry => entry.id !== id), before.tasks.filter(entry => entry.id !== id));
    assert.deepEqual(after.counters, before.counters);
    assert.deepEqual(host.traffic.slice(requestStart), ['PATCH ' + tasksPath + '/' + id, 'GET ' + tasksPath]);
    assert.deepEqual(act.writes(), [{ method: 'PATCH', path: tasksPath + '/' + id, body: { status: nextStatus } }]);

    const viewAtRetry = await act.presentationState();
    const retryStart = host.traffic.length;
    await act.click(pageButton('Retry task list'));
    await act.idle();
    assert.deepEqual(host.traffic.slice(retryStart), ['GET ' + tasksPath]);
    assert.equal(await act.view('stale'), false);
    assert.equal(await js('document.querySelector(".list-error")'), null);
    assert.deepEqual(await act.presentationState(), viewAtRetry);
    assert.deepEqual(await act.snapshot(), after);
    assert.equal((await act.view('collection')).find(entry => entry.id === id).status, nextStatus);
    if (nextStatus === 'completed') await act.click(completedToggle);
    assert.equal(await js(toggle(id) + '.getAttribute("aria-checked")'), String(nextStatus === 'completed'));
    assert.deepEqual([whileRefreshing, afterFailure, await js(success + '?.textContent ?? null')],
      Array(3).fill((nextStatus === 'completed' ? 'Completed' : 'Reopened') + ' task #' + id + '.'));
  }, { timeout: 60_000 });
}

for (const [command, message] of [['done', 'Completed'], ['reopen', 'Reopened'], ['remove', 'Removed']]) {
  mongoTest('GUI task actions: TaskLang ' + command + ' supersedes earlier feedback', async (_t, fixture) => {
    const { service } = await fixture.open();
    for (let id = 1; id <= 12; id++) await service.createTask({ title: 'Task ' + id });
    const host = await fixtureServer(fixture, service);
    const chrome = await browser(fixture, { binary, artifacts });
    const { js, send } = chrome;
    const act = actionDriver(chrome, host, fixture);
    const id = 12;
    const guiSucceeded = command === 'reopen';
    const input = command + ' ' + id;
    /** Read the GUI mutation confirmation. */
    const actionSuccess = () => js(success + '.textContent');
    /** Read the status error for an offscreen row. */
    const offscreenError = () => js(fallback + '.textContent');
    const pageTwo = 'document.querySelector("[aria-label=\'Pending page 2\']")';
    const consoleFeedback = 'document.getElementById("command-feedback")';

    await send('Page.navigate', { url: host.url });
    await waitFor(() => js('Boolean(' + toggle(1) + ')'), 'seeded tasks');
    await act.idle();
    const initial = await act.snapshot();
    await act.click(pageTwo);
    const patch = host.hold('PATCH', tasksPath + '/' + id);
    await act.click(toggle(id));
    await patch.started;

    if (command === 'done') {
      // Analyze is allowed during the held PATCH and cannot settle its pending feedback.
      await act.changeCommand(input);
      await act.click(pageButton('Analyze'));
      await waitFor(() => js(consoleFeedback + '.textContent.includes("Analysis passed.")'), 'finished Analyze');
      assert.equal(await act.feedbackText(id), 'Completing task…');
      assert.equal(await js(toggle(id) + '.getAttribute("aria-busy")'), 'true');
      assert.deepEqual(await act.snapshot(), initial);
    }

    patch.release(guiSucceeded ? undefined : failWrite);
    await act.idle();
    if (guiSucceeded) {
      assert.equal(await actionSuccess(), 'Completed task #12.');
    } else {
      assert.equal(await act.feedbackText(id), internalError);
      assert.deepEqual(await act.snapshot(), initial);
    }

    if (command === 'done') {
      await act.run('list', 'Found 12 tasks.');
      assert.match(await offscreenError(), /Could not complete task #12/);
      await act.run('done 11', 'Completed task #11.');
      assert.match(await offscreenError(), /Could not complete task #12/);
    } else if (command === 'remove') {
      const failing = host.hold('POST', execute);
      await act.execute(input);
      await failing.started;
      failing.release(failWrite);
      await act.feedback('Execute failed');
      assert.equal(await act.feedbackText(id), internalError);
      assert.deepEqual(await act.snapshot(), initial);
    }

    await act.run('show 12', 'Found task #12.');
    assert.equal(await act.feedbackText(id), guiSucceeded ? '' : internalError);
    assert.equal(await actionSuccess(), guiSucceeded ? 'Completed task #12.' : '');
    const beforeExecute = await act.snapshot();
    const trafficStart = host.traffic.length;
    const mutation = host.hold('POST', execute);
    const refresh = guiSucceeded ? host.hold('GET', tasksPath) : null;
    await act.execute(input);
    await mutation.started;
    assert.equal(await act.feedbackText(id), guiSucceeded ? '' : internalError);
    assert.equal(await actionSuccess(), guiSucceeded ? 'Completed task #12.' : '');
    if (guiSucceeded) await act.changeCommand('list');
    mutation.release();

    let successWhileRefreshing = '';
    let successAfterFailedRefresh = '';
    if (refresh) {
      await refresh.started;
      await waitFor(() => js(consoleFeedback + '.textContent === ""'), 'stale Execute output discarded');
      successWhileRefreshing = await actionSuccess();
      refresh.release(failRead);
      await act.idle();
      assert.equal(await act.view('stale'), true);
      assert.equal((await act.view('collection')).find(task => task.id === id).status, 'completed');
      successAfterFailedRefresh = await actionSuccess();
      await act.click(pageButton('Retry task list'));
      await act.idle();
      assert.equal(await act.view('stale'), false);
    } else {
      await act.feedback(message + ' task #12.');
    }

    await act.assertAllAtStart();
    const afterExecute = await act.snapshot();
    const expected = storedTasks(beforeExecute).filter(task => command !== 'remove' || task.id !== id)
      .map(task => task.id === id ? { ...task, status: guiSucceeded ? 'pending' : 'completed' } : task);
    assert.deepEqual(storedTasks(afterExecute), expected);
    assert.deepEqual(afterExecute.counters, beforeExecute.counters);
    assert.deepEqual(host.traffic.slice(trafficStart), ['POST ' + execute, 'GET ' + tasksPath, ...(refresh ? ['GET ' + tasksPath] : [])]);
    assert.deepEqual(act.writes(), [{ method: 'PATCH', path: tasksPath + '/' + id, body: { status: 'completed' } }]);
    const fallbackAfterMutation = await offscreenError();
    if (command !== 'remove') {
      await act.run('show 12', 'Found task #12.');
      assert.equal(await js(toggle(id) + '.getAttribute("aria-checked")'), String(command === 'done'));
    }
    assert.deepEqual({ fallbackAfterMutation, inline: await act.feedbackText(id), success: await actionSuccess(),
      successWhileRefreshing, successAfterFailedRefresh }, {
      fallbackAfterMutation: '', inline: command === 'remove' ? null : '', success: '',
      successWhileRefreshing: '', successAfterFailedRefresh: '',
    });
  }, { timeout: 60_000 });
}

mongoTest('GUI task actions: shared state, TaskLang, and views', async (_t, fixture) => {
  const { service } = await fixture.open();
  const priorities = ['low', 'medium', 'high'];
  for (let index = 1; index <= 23; index++) {
    const task = await service.createTask({ title: 'Task ' + index, priority: priorities[index % 3] });
    if (index > 12) await service.updateTaskStatus(task.id, 'completed');
  }
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, send } = chrome;
  const act = actionDriver(chrome, host, fixture);

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('Boolean(' + toggle(1) + ')'), 'seeded tasks');
  await act.idle();

  // A failed status change on page 2 of a filtered view keeps the view and shows a safe error at the toggle.
  await act.run('filter pending', 'Found 12 tasks.');
  await act.click('document.querySelector(".task-pagination button[aria-label*=Next], .task-pagination button:last-child")');
  await waitFor(() => js('Boolean(' + toggle(12) + ')'), 'pending page 2');
  const beforeFailure = await act.snapshot();
  const failing = host.hold('PATCH', tasksPath + '/12');
  await act.click(toggle(12));
  await failing.started;
  failing.release(failWrite);
  await waitFor(() => js('document.getElementById("task-status-12-feedback").querySelector("[role=alert]")?.textContent'
    + ' === "An internal error occurred"'), 'status failure');
  await act.idle();
  assert.equal(await js(toggle(12) + '.getAttribute("aria-describedby")'), 'task-status-12-feedback');
  assert.equal(await js(toggle(12) + '.getAttribute("aria-checked")'), 'false');
  assert.equal(await act.view('viewKind'), 'filtered');
  assert.deepEqual(await act.view('criteria'), { status: 'pending' });
  assert.equal(await act.view('groups.pending.page'), 2);
  assert.deepEqual(await act.snapshot(), beforeFailure);
  await chrome.screenshot('task-actions-status-failed');

  // Retrying succeeds, resets the view, and TaskLang reads the GUI change.
  await act.click(toggle(12));
  await act.assertAllAtStart();
  assert.deepEqual(act.writes().at(-1), { method: 'PATCH', path: tasksPath + '/12', body: { status: 'completed' } });
  await act.run('show 12', 'Found task #12.');
  assert.equal(await act.view('viewKind'), 'selected');
  assert.equal(await js(toggle(12) + '.getAttribute("aria-checked")'), 'true');
  console.log('Verified failure preservation on a filtered page, the retry, and GUI-to-TaskLang consistency.');

  // Selected view: reopen directly, then TaskLang changes appear in the GUI.
  await act.click(toggle(12));
  await act.assertAllAtStart();
  assert.equal((await act.snapshot()).tasks.find(task => task.id === 12).status, 'pending');
  await act.run('done 5', 'Completed task #5.');
  await act.run('show 5', 'Found task #5.');
  assert.equal(await js(toggle(5) + '.getAttribute("aria-checked")'), 'true');
  await act.run('reopen 5', 'Reopened task #5.');
  assert.equal(await js(toggle(5) + '.getAttribute("aria-checked")'), 'false');

  // Completed-only view: reopen and delete from page 2 directly.
  await act.run('filter completed', 'Found 11 tasks.');
  assert.equal(await js('Boolean(document.querySelector("#completed-toggle"))'), false);
  await act.click('document.querySelector(".task-pagination button:last-child")');
  await waitFor(() => js('Boolean(' + toggle(23) + ')'), 'completed page 2');
  await act.click(toggle(23));
  await act.assertAllAtStart();
  assert.equal((await act.snapshot()).tasks.find(task => task.id === 23).status, 'pending');
  await act.run('filter completed', 'Found 10 tasks.');
  await act.openDelete(13);
  await act.click(deleteButton('Delete Task'));
  await waitFor(async () => !(await js('Boolean(' + deleteDialog + ')')), 'deleted from completed-only');
  await act.assertAllAtStart();
  assert.deepEqual(act.writes().at(-1), { method: 'DELETE', path: tasksPath + '/13' });
  assert.equal((await act.snapshot()).tasks.length, 22);
  await act.run('show 13', 'Task not found');

  // Priority-only grouped view: complete from Pending and reopen from the expanded Completed group.
  await act.run('filter @high', 'Found 8 tasks.');
  assert.equal(await act.view('viewKind'), 'filtered');
  await act.click(toggle(2));
  await act.assertAllAtStart();
  await act.run('filter @high', 'Found 8 tasks.');
  await act.click('document.querySelector("#completed-toggle")');
  await waitFor(() => js('Boolean(' + toggle(2) + ')'), 'expanded high Completed');
  await act.click(toggle(2));
  await act.assertAllAtStart();
  assert.equal((await act.snapshot()).tasks.find(task => task.id === 2).status, 'pending');
  console.log('Verified actions in selected, Completed-only, paginated, and priority-only views, and TaskLang-to-GUI consistency.');

  // A pending TaskLang command blocks every row action, and the actions recover afterwards.
  const command = host.hold('POST', execute);
  await act.execute('list');
  await command.started;
  await waitFor(() => js(toggle(1) + '.getAttribute("aria-disabled") === "true"'), 'blocked actions');
  assert.equal(await js('[...document.querySelectorAll(".task-status-toggle, .task-actions-trigger")]'
    + '.every(control => control.getAttribute("aria-disabled") === "true")'), true);
  const writesBefore = act.writes().length;
  await act.click(toggle(1));
  await act.click(trigger(1));
  await act.settle();
  assert.equal(await js('Boolean(' + menu(1) + ')'), false);
  assert.equal(act.writes().length, writesBefore);
  command.release();
  await act.feedback('Found 22 tasks.');
  assert.equal(await js(toggle(1) + '.getAttribute("aria-disabled")'), null);

  // A successful status change followed by a failed refresh keeps the change and leaves a read-only retry.
  const read = host.hold('GET', tasksPath);
  await act.click(toggle(1));
  await read.started;
  read.release(failRead);
  await waitFor(() => js('document.querySelector(".list-error")?.textContent.includes("The task list may be out of date.") ?? false'),
    'stale list');
  await act.idle();
  assert.equal(await act.feedbackText(1), '');
  assert.equal((await act.snapshot()).tasks.find(task => task.id === 1).status, 'completed');
  const trafficBeforeRetry = host.traffic.length;
  await act.click(pageButton('Retry task list'));
  await waitFor(async () => !(await js('Boolean(' + toggle(1) + ')')), 'refreshed list');
  await act.idle();
  assert.deepEqual(host.traffic.slice(trafficBeforeRetry), ['GET ' + tasksPath]);
  assert.match(await js('document.querySelector("#completed-toggle").textContent'), /Completed tasks \(10\)/);
  console.log('Verified the shared TaskLang lock and a successful status change with a failed refresh and read-only retry.');
}, { timeout: 90_000 });

mongoTest('GUI task actions: long content and narrow layouts', async (_t, fixture) => {
  const { service } = await fixture.open();
  const longTitle = 'Hoàn thiện báo cáo nguyên lý ngôn ngữ lập trình với phân tích cú pháp, cây cú pháp trừu tượng, '
    + 'kiểm tra ngữ nghĩa và minh họa giao diện quản lý công việc';
  await service.createTask({ title: longTitle, priority: 'high', dueDate: appDate(2),
    tags: ['school', 'ppl', 'report', 'antlr', 'frontend', 'verification'] });
  await service.createTask({ title: 'Short', priority: 'low' });
  const finished = await service.createTask({ title: longTitle + ' (done)', priority: 'medium', dueDate: appDate(-1),
    tags: ['archive', 'semester'] });
  await service.updateTaskStatus(finished.id, 'completed');
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, send, screenshot } = chrome;
  const act = actionDriver(chrome, host, fixture);

  /** Resize the viewport without emulating a touch-only input. */
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

  await resize(1200, 900);
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('Boolean(' + toggle(1) + ')'), 'seeded tasks');
  await act.idle();
  await act.click('document.querySelector("#completed-toggle")');
  await waitFor(() => js('Boolean(' + toggle(3) + ')'), 'expanded Completed');

  for (const width of [1200, 360, 320]) {
    await resize(width, 900);
    await act.settle();
    assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true, width + ' px page overflow');
    for (const id of [1, 2, 3]) assertRowLayout(await act.layout(id), width + ' px row ' + id);
    // Tags wrap inside the description instead of pushing the trailing controls out.
    assert.equal(await js('[...' + row(1) + '.querySelectorAll(".task-tag")].every(tag => tag.getBoundingClientRect().right'
      + ' <= ' + row(1) + '.querySelector(".task-description").getBoundingClientRect().right + 0.5)'), true);
    await act.openMenu(1);
    const popup = await js('(() => { const box = ' + menu(1) + '.getBoundingClientRect(); return [box.left, box.right]; })()');
    assert.ok(popup[0] >= 0 && popup[1] <= width, width + ' px menu inside the viewport');
    assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true, width + ' px overflow with the menu');
    if (width !== 1200) {
      await js('document.querySelector(".task-list").scrollIntoView()');
      await screenshot('task-actions-narrow-' + width);
    }
    await act.press('Escape', 'Escape', 27);
  }

  // At 320 px, the delete dialog and a status error fit without horizontal overflow.
  await act.openDelete(1);
  const fits = await js('(() => { const box = ' + deleteDialog + '.getBoundingClientRect();'
    + ' return box.left >= 0 && box.right <= innerWidth && ' + deleteDialog + '.scrollWidth <= ' + deleteDialog + '.clientWidth; })()');
  assert.equal(fits, true);
  await screenshot('task-actions-delete-dialog-narrow');
  await act.click(deleteButton('Cancel'));
  await waitFor(async () => !(await js('Boolean(' + deleteDialog + ')')), 'cancelled');
  const failing = host.hold('PATCH', tasksPath + '/1');
  await act.click(toggle(1));
  await failing.started;
  failing.release(failWrite);
  await waitFor(() => js('Boolean(document.getElementById("task-status-1-feedback").querySelector("[role=alert]"))'), 'error');
  await act.idle();
  assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true);
  const feedbackBox = await js('(() => { const f = document.getElementById("task-status-1-feedback").getBoundingClientRect();'
    + ' const d = ' + row(1) + '.querySelector(".task-description").getBoundingClientRect(); return [f.left, d.left, f.top, d.bottom]; })()');
  assert.ok(Math.abs(feedbackBox[0] - feedbackBox[1]) <= 1 && feedbackBox[2] >= feedbackBox[3], 'feedback below the description');
  await js(row(1) + '.scrollIntoView()');
  await screenshot('task-actions-status-error-narrow');
  console.log('Verified long titles, wrapped tags, menus, the delete dialog, and status errors at 1200, 360, and 320 px.');
}, { timeout: 60_000 });
