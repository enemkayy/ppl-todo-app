/** Exercise the GUI task form (FORM-01–FORM-05) in Chromium with the real Express app and a guarded MongoDB fixture. */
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
const emoji = '😀';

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

// Read the shared task-view bindings from React props to check resets without adding test hooks to production code.
const bindings = '(function(){const root=document.querySelector("#root");const key=Object.keys(root).find(k=>k.startsWith("__reactContainer$"));'
  + 'function find(f){for(;f;f=f.sibling){const v=f.memoizedProps?.taskView;if(v?.groups&&v?.executeWithTasks)return v;'
  + 'if(f.child){const match=find(f.child);if(match)return match;}}}return find(root[key].stateNode.current)})()';
const dialog = 'document.querySelector("dialog.task-form-dialog")';

/** Find a form control inside the open dialog by its visible label. */
function control(label) {
  return '[...' + dialog + '.querySelectorAll("label")].find(l => l.textContent.trim() === ' + q(label) + ').control';
}

/** Find a button inside the open dialog by its accessible label or text. */
function dialogButton(name) {
  return '[...' + dialog + '.querySelectorAll("button")].find(b => (b.getAttribute("aria-label") ?? b.textContent.trim()) === '
    + q(name) + ')';
}

/** Find a page button by its visible text. */
function pageButton(text) {
  return '[...document.querySelectorAll("button")].find(b => b.textContent.trim() === ' + q(text) + ')';
}

/** Find a task row's temporary Edit control by its accessible name. */
const editButton = id => 'document.querySelector(' + q('button[aria-label="Edit task #' + id + '"]') + ')';

/** Bind page helpers to one browser and fixture server. */
function formDriver(chrome, host, fixture) {
  const { js, key, send } = chrome;
  const helpers = {
    /** Wait for the list to finish loading and for no shared operation to be pending. */
    idle: () => waitFor(() => js('!' + bindings + '.isLoading && ' + bindings + '.pendingOperation === null'), 'idle list'),
    /** Wait for the form dialog to be open. */
    opened: () => waitFor(() => js(dialog + '?.open === true'), 'open task form'),
    /** Wait for the parent to unmount the form dialog. */
    closed: () => waitFor(() => js('!' + dialog), 'closed task form'),
    /** Read one value from the shared task-view bindings. */
    view: expression => js(bindings + '.' + expression),
    /** Read a form control's current value. */
    value: label => js(control(label) + '.value'),

    /** Replace a text field through Chromium's input path, or clear it with Backspace. */
    async fill(label, text) {
      await js(control(label) + '.focus(); ' + control(label) + '.select()');
      if (text) await send('Input.insertText', { text });
      else await key('Backspace', 'Backspace', 8);
      assert.equal(await helpers.value(label), text);
    },

    /** Choose a priority option the way the native select reports it. */
    async choose(label, value) {
      await js('(() => { const select = ' + control(label) + '; select.value = ' + q(value)
        + '; select.dispatchEvent(new Event("change", { bubbles: true })); })()');
      assert.equal(await helpers.value(label), value);
    },

    /** Set a complete date value through the native value setter and an input event. */
    async date(value) {
      await js('(() => { const input = ' + control('Deadline') + ';'
        + ' Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, ' + q(value) + ');'
        + ' input.dispatchEvent(new Event("input", { bubbles: true })); })()');
      assert.equal(await helpers.value('Deadline'), value);
    },

    /** Type printable characters as real key presses into the focused control. */
    async type(text) {
      for (const character of text) {
        const code = /\d/.test(character) ? 'Digit' + character : 'Key' + character.toUpperCase();
        const input = { key: character, code, windowsVirtualKeyCode: character.toUpperCase().charCodeAt(0) };
        await send('Input.dispatchKeyEvent', { type: 'keyDown', ...input, text: character, unmodifiedText: character });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...input });
      }
    },

    /** Move focus backwards like Shift+Tab. */
    async shiftTab() {
      const input = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 };
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...input });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...input });
    },

    /** Click an element found by a page expression. */
    click: expression => js(expression + '.click()'),
    /** Name the focused element by its accessible label, its form label, or its text. */
    focused: () => js('document.activeElement === null ? null : (document.activeElement.getAttribute("aria-label") '
      + '?? document.activeElement.labels?.[0]?.textContent.trim() ?? document.activeElement.textContent.trim())'),
    /** Read the error a field exposes through aria-invalid and aria-describedby, or null. */
    fieldError: label => js('(() => { const field = ' + control(label) + ';'
      + ' if (field.getAttribute("aria-invalid") !== "true") return null;'
      + ' return field.getAttribute("aria-describedby").split(" ").map(id => document.getElementById(id))'
      + '.find(node => node?.classList.contains("field-error"))?.textContent ?? null; })()'),
    /** Read the visible form-level message, or null. */
    formMessage: () => js(dialog + '.querySelector(".task-form-message")?.textContent ?? null'),

    /** Read every POST or PATCH body the browser sent to the task routes. */
    writes() {
      return chrome.requests.filter(request => ['POST', 'PATCH'].includes(request.method)
        && request.url.startsWith(host.url + tasksPath)).map(request => ({
        method: request.method, path: new URL(request.url).pathname, body: JSON.parse(request.postData),
      }));
    },

    /** Start a TaskLang command through the console without waiting for its result. */
    async execute(command) {
      await js('(() => { const input = document.querySelector("#tasklang-command");'
        + ' Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, ' + q(command) + ');'
        + ' input.dispatchEvent(new Event("input", { bubbles: true })); })()');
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

    /** Check that the shared view returned to All with both pages at 1 and Completed collapsed. */
    async assertAllAtStart() {
      await helpers.idle();
      assert.equal(await helpers.view('viewKind'), 'all');
      assert.deepEqual(await helpers.view('criteria'), {});
      assert.equal(await helpers.view('groups.pending.page'), 1);
      assert.equal(await helpers.view('groups.completed.page'), 1);
      assert.equal(await helpers.view('completedExpanded'), false);
    },

    /** Let queued events and requests settle before asserting that nothing was sent. */
    settle: () => js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50))))'),
    /** Capture tasks and counters for persistence and no-write assertions. */
    snapshot: () => fixture.snapshot(),
  };
  return helpers;
}

/** Find the stored task document by public ID. */
function stored(snapshot, id) {
  const task = snapshot.tasks.find(task => task.id === id);
  return task && { title: task.title, status: task.status, priority: task.priority, dueDate: task.dueDate, tags: task.tags };
}

mongoTest('GUI task form create and edit', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Prepare slides', priority: 'low', dueDate: '2027-03-01', tags: ['school', 'demo'] });
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const form = formDriver(chrome, host, fixture);

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body?.textContent.includes("Prepare slides") ?? false'), 'seeded task');
  await form.idle();

  // FORM-01: one New Task control in the task-list heading opens the modal in create mode.
  assert.equal(await js('[...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "New Task").length'), 1);
  assert.equal(await js('Boolean(document.querySelector(".task-list-heading").contains(' + pageButton('New Task') + '))'), true);
  assert.equal(await js('Boolean(' + editButton(1) + ')'), true);
  await js('window.scrollTo(0, 0)');
  await screenshot('task-list-form-controls-desktop');
  await js(pageButton('New Task') + '.focus()');
  await key('Enter', 'Enter', 13);
  await form.opened();
  assert.equal(await js(dialog + '.matches(":modal")'), true);
  assert.equal(await js(dialog + '.querySelector("h2").textContent.trim()'), 'New Task');
  assert.equal(await form.focused(), 'Title');
  assert.deepEqual([await form.value('Title'), await form.value('Priority'), await form.value('Deadline'), await form.value('Tags')],
    ['', 'medium', '', '']);
  const tree = await send('Accessibility.getFullAXTree');
  const named = role => tree.nodes.filter(node => !node.ignored && node.role?.value === role).map(node => node.name?.value);
  assert.ok(named('dialog').includes('New Task'));
  for (const name of ['Close', 'Cancel', 'Create Task']) assert.ok(named('button').includes(name), name);
  assert.ok(named('textbox').includes('Title'));
  assert.ok(named('textbox').includes('Tags'));
  assert.ok(named('combobox').includes('Priority'));

  // FORM-02: create with every supported field. The body holds only approved create fields.
  await form.fill('Title', '  Present Todo++ demo  ');
  await form.choose('Priority', 'high');
  await form.date('2027-01-20');
  await form.fill('Tags', '#Demo, school demo');
  await screenshot('task-form-create-desktop');
  await form.click(dialogButton('Create Task'));
  await form.closed();
  await form.assertAllAtStart();
  assert.deepEqual(form.writes().at(-1), {
    method: 'POST', path: tasksPath, body: { title: 'Present Todo++ demo', priority: 'high', dueDate: '2027-01-20', tags: ['demo', 'school'] },
  });
  assert.deepEqual(stored(await form.snapshot(), 2),
    { title: 'Present Todo++ demo', status: 'pending', priority: 'high', dueDate: '2027-01-20', tags: ['demo', 'school'] });
  assert.equal(await form.focused(), 'New Task');
  assert.match(await js('document.querySelector(".task-list").textContent'), /Present Todo\+\+ demo/);

  // Create with only the required title, submitted with Enter.
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.fill('Title', 'Read chapter 3');
  await key('Enter', 'Enter', 13);
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1), { method: 'POST', path: tasksPath, body: { title: 'Read chapter 3', priority: 'medium' } });
  assert.deepEqual(stored(await form.snapshot(), 3),
    { title: 'Read chapter 3', status: 'pending', priority: 'medium', dueDate: null, tags: [] });
  console.log('Verified New Task, create defaults, full and title-only create bodies, persistence, view reset, and focus return.');

  // FORM-03: edit starts from the task and sends only changed fields.
  await js(editButton(1) + '.focus()');
  await key('Enter', 'Enter', 13);
  await form.opened();
  assert.equal(await js(dialog + '.querySelector("h2").textContent.trim()'), 'Edit Task #1');
  assert.deepEqual([await form.value('Title'), await form.value('Priority'), await form.value('Deadline'), await form.value('Tags')],
    ['Prepare slides', 'low', '2027-03-01', 'school demo']);
  await form.fill('Title', 'Prepare final slides');
  await form.choose('Priority', 'medium');
  await screenshot('task-form-edit-desktop');
  await form.click(dialogButton('Save Changes'));
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1), { method: 'PATCH', path: tasksPath + '/1', body: { title: 'Prepare final slides', priority: 'medium' } });
  assert.deepEqual(stored(await form.snapshot(), 1),
    { title: 'Prepare final slides', status: 'pending', priority: 'medium', dueDate: '2027-03-01', tags: ['school', 'demo'] });
  assert.equal(await form.focused(), 'Edit task #1');

  // Clear the deadline and the tags explicitly.
  await form.click(editButton(1));
  await form.opened();
  await form.click(dialogButton('Clear deadline'));
  assert.equal(await form.value('Deadline'), '');
  assert.equal(await form.focused(), 'Deadline');
  await form.fill('Tags', '');
  await form.click(dialogButton('Save Changes'));
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1), { method: 'PATCH', path: tasksPath + '/1', body: { dueDate: null, tags: [] } });
  assert.deepEqual(stored(await form.snapshot(), 1),
    { title: 'Prepare final slides', status: 'pending', priority: 'medium', dueDate: null, tags: [] });

  // An unchanged edit sends nothing and keeps the form open.
  const unchanged = await form.snapshot();
  const writesBefore = form.writes().length;
  await form.click(editButton(2));
  await form.opened();
  await form.fill('Title', '  Present Todo++ demo ');
  await form.click(dialogButton('Save Changes'));
  await form.settle();
  assert.match(await form.formMessage(), /No changes to save/);
  assert.equal(await js('Boolean(' + dialog + ')'), true);
  await form.click(dialogButton('Cancel'));
  await form.closed();
  assert.equal(form.writes().length, writesBefore);
  assert.deepEqual(await form.snapshot(), unchanged);
  console.log('Verified edit prefill, changed-field patches, preserved omitted fields, explicit clears, and unchanged edits without requests.');

  // GUI creation followed by TaskLang show.
  await form.run('show 2', 'Found task #2.');
  assert.equal(await form.view('viewKind'), 'selected');
  const selected = await js('document.querySelector(".task-list").textContent');
  for (const text of ['Present Todo++ demo', '#demo', '#school', 'Jan 20, 2027']) assert.ok(selected.includes(text), text);

  // A selected completed task stays editable and keeps its status.
  await form.run('done 2', 'Completed task #2.');
  await form.run('show 2', 'Found task #2.');
  await form.click(editButton(2));
  await form.opened();
  await form.fill('Title', 'Presented Todo++ demo');
  await form.click(dialogButton('Save Changes'));
  await form.closed();
  await form.assertAllAtStart();
  assert.deepEqual(form.writes().at(-1), { method: 'PATCH', path: tasksPath + '/2', body: { title: 'Presented Todo++ demo' } });
  assert.equal(stored(await form.snapshot(), 2).status, 'completed');

  // TaskLang creation followed by GUI editing and a TaskLang read-back.
  await form.run('add "Ôn tập môn PPL" @low #ppl due 2027-02-14', 'Added task #4.');
  await form.click(editButton(4));
  await form.opened();
  assert.deepEqual([await form.value('Title'), await form.value('Priority'), await form.value('Deadline'), await form.value('Tags')],
    ['Ôn tập môn PPL', 'low', '2027-02-14', 'ppl']);
  await form.date('2027-02-15');
  await form.fill('Tags', 'ppl Exam');
  await form.click(dialogButton('Save Changes'));
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1), { method: 'PATCH', path: tasksPath + '/4', body: { dueDate: '2027-02-15', tags: ['ppl', 'exam'] } });
  await form.run('show 4', 'Found task #4.');
  const readBack = await js('document.querySelector(".task-list").textContent');
  for (const text of ['Ôn tập môn PPL', '#ppl', '#exam', 'Feb 15, 2027']) assert.ok(readBack.includes(text), text);
  assert.deepEqual(stored(await form.snapshot(), 4),
    { title: 'Ôn tập môn PPL', status: 'pending', priority: 'low', dueDate: '2027-02-15', tags: ['ppl', 'exam'] });

  // TaskLang editing followed by GUI editing starts from the values TaskLang stored.
  await form.run('edit 4 @high no due', 'Updated task #4.');
  await form.click(editButton(4));
  await form.opened();
  assert.deepEqual([await form.value('Title'), await form.value('Priority'), await form.value('Deadline'), await form.value('Tags')],
    ['Ôn tập môn PPL', 'high', '', 'ppl exam']);
  await form.fill('Tags', 'exam');
  await form.click(dialogButton('Save Changes'));
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1), { method: 'PATCH', path: tasksPath + '/4', body: { tags: ['exam'] } });
  assert.deepEqual(stored(await form.snapshot(), 4),
    { title: 'Ôn tập môn PPL', status: 'pending', priority: 'high', dueDate: null, tags: ['exam'] });
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified GUI-to-TaskLang show, completed-task editing, and TaskLang-to-GUI editing on one persistent list.');
}, { timeout: 60_000 });

mongoTest('GUI task form validation, failures, and locking', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Existing task', priority: 'medium', tags: ['ppl'] });
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const form = formDriver(chrome, host, fixture);

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body?.textContent.includes("Existing task") ?? false'), 'seeded task');
  await form.idle();
  const initial = await form.snapshot();

  // FORM-04: client-side feedback for each field, with focus on the first invalid field and no request.
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.click(dialogButton('Create Task'));
  await form.settle();
  assert.ok(await form.fieldError('Title'));
  assert.equal(await form.focused(), 'Title');
  await form.fill('Title', '   ');
  await form.click(dialogButton('Create Task'));
  await form.settle();
  assert.ok(await form.fieldError('Title'));
  await form.fill('Title', ' ' + emoji.repeat(201) + ' ');
  assert.match(await form.fieldError('Title'), /201/);
  await form.fill('Title', 'Valid title');
  assert.equal(await form.fieldError('Title'), null);
  await form.fill('Tags', '9lives ok');
  await form.click(dialogButton('Create Task'));
  await form.settle();
  assert.match(await form.fieldError('Tags'), /9lives/);
  assert.equal(await form.focused(), 'Tags');
  await form.fill('Tags', 'ok');
  assert.equal(await form.fieldError('Tags'), null);
  await js(control('Deadline') + '.focus()');
  await form.type('12');
  assert.equal(await js(control('Deadline') + '.validity.badInput'), true);
  await form.click(dialogButton('Create Task'));
  await form.settle();
  assert.match(await form.fieldError('Deadline'), /complete date/);
  assert.equal(await form.focused(), 'Deadline');
  await screenshot('task-form-validation-desktop');
  await form.click(dialogButton('Clear deadline'));
  assert.equal(await form.fieldError('Deadline'), null);
  assert.equal(await js(control('Deadline') + '.validity.badInput'), false);
  assert.deepEqual(form.writes(), []);
  assert.deepEqual(await form.snapshot(), initial);
  console.log('Verified title, Unicode length, tag, and partial-date feedback with focus on the invalid field and no writes.');

  // A failed mutation keeps the form open with the draft and shows a form-level alert.
  await form.choose('Priority', 'high');
  const failed = host.hold('POST', tasksPath);
  await form.click(dialogButton('Create Task'));
  await failed.started;
  failed.release(failWrite);
  await waitFor(async () => (await form.formMessage())?.includes('An internal error occurred'), 'form-level failure');
  assert.equal(await js(dialog + '.querySelector(".task-form-message").getAttribute("role")'), 'alert');
  assert.deepEqual([await form.value('Title'), await form.value('Priority'), await form.value('Deadline'), await form.value('Tags')],
    ['Valid title', 'high', '', 'ok']);
  assert.deepEqual(await form.snapshot(), initial);

  // A server validation error appears at its field. The response is injected because client checks stop invalid input.
  const rejected = host.hold('POST', tasksPath);
  await form.click(dialogButton('Create Task'));
  await rejected.started;
  rejected.release({ status: 400, body: { ok: false, error: {
    code: 'INVALID_REQUEST', message: 'Title must be a string with 1 to 200 Unicode code points after trimming',
  } } });
  await waitFor(async () => (await form.fieldError('Title'))?.startsWith('Title must be'), 'server title error');
  assert.equal(await form.formMessage(), null);
  assert.equal(await form.value('Title'), 'Valid title');
  assert.deepEqual(await form.snapshot(), initial);

  // Duplicate submissions and closing are blocked while the mutation is pending.
  const pending = host.hold('POST', tasksPath);
  await js(dialogButton('Create Task') + '.focus()');
  await key('Enter', 'Enter', 13);
  await pending.started;
  const submitted = host.traffic.length;
  assert.equal(await js(dialog + '.querySelector(".button-primary").getAttribute("aria-disabled")'), 'true');
  assert.match(await js(dialog + '.querySelector(".button-primary").textContent'), /Creating/);
  assert.equal(await js(control('Title') + '.readOnly'), true);
  assert.equal(await js(pageButton('New Task') + '.disabled'), true);
  assert.equal(await js('document.querySelector(".command-actions .button-primary").disabled'), true);
  await key('Enter', 'Enter', 13);
  await js(dialog + '.querySelector("form").requestSubmit()');
  await form.click(dialogButton('Cancel'));
  await form.click(dialogButton('Close'));
  // Chromium force-closes a dialog on a repeated close request, so press Escape twice.
  await key('Escape', 'Escape', 27);
  await key('Escape', 'Escape', 27);
  await form.settle();
  assert.equal(await js(dialog + '?.open'), true);
  assert.equal(host.traffic.length, submitted);
  assert.equal(await form.formMessage(), null);
  assert.equal(await form.focused(), 'Creating…');
  await screenshot('task-form-saving-desktop');
  pending.release();
  await form.closed();
  await form.idle();
  const created = await form.snapshot();
  assert.equal(created.tasks.length, 2);
  assert.equal(created.counters[0].sequence, initial.counters[0].sequence + 1);
  assert.deepEqual(stored(created, 2), { title: 'Valid title', status: 'pending', priority: 'high', dueDate: null, tags: ['ok'] });
  assert.equal(form.writes().filter(write => write.method === 'POST').length, 3);
  console.log('Verified preserved drafts after injected and field-level failures, one request per submission, and blocked closing while pending.');

  // A pending TaskLang command disables both form triggers, so console and form writes cannot overlap.
  const command = host.hold('POST', execute);
  await form.execute('add "Console write"');
  await command.started;
  assert.equal(await js(pageButton('New Task') + '.disabled'), true);
  assert.equal(await js(editButton(1) + '.disabled'), true);
  await form.click(pageButton('New Task'));
  await form.click(editButton(1));
  await form.settle();
  assert.equal(await js('Boolean(' + dialog + ')'), false);
  command.release();
  await form.feedback('Added task #3.');
  assert.equal(await js(pageButton('New Task') + '.disabled'), false);
  assert.equal(await js(editButton(1) + '.disabled'), false);
  const beforeRejection = await form.snapshot();
  assert.equal(beforeRejection.tasks.length, 3);
  assert.equal(form.writes().length, 3);
  console.log('Verified that a pending TaskLang command blocks opening the form.');

  // A real MongoDB rejection reaches the form as a safe form-level error for create and edit.
  await fixture.db.command({ collMod: 'tasks', validator: { title: { $ne: 'Blocked by database' } } });
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.fill('Title', 'Blocked by database');
  await form.click(dialogButton('Create Task'));
  await waitFor(async () => (await form.formMessage())?.includes('An internal error occurred'), 'database create rejection');
  assert.equal(await form.value('Title'), 'Blocked by database');
  const afterCreateRejection = await form.snapshot();
  assert.deepEqual(afterCreateRejection.tasks, beforeRejection.tasks);
  assert.equal(afterCreateRejection.counters[0].sequence, beforeRejection.counters[0].sequence + 1);
  await form.click(dialogButton('Cancel'));
  await form.closed();
  await form.click(editButton(1));
  await form.opened();
  await form.fill('Title', 'Blocked by database');
  await form.click(dialogButton('Save Changes'));
  await waitFor(async () => (await form.formMessage())?.includes('An internal error occurred'), 'database edit rejection');
  assert.deepEqual((await form.snapshot()).tasks, beforeRejection.tasks);
  await form.click(dialogButton('Cancel'));
  await form.closed();
  await fixture.db.command({ collMod: 'tasks', validator: {} });

  // Cancel, Close, and Escape before submission write nothing and return focus.
  const beforeCancel = await form.snapshot();
  const writesBeforeCancel = form.writes().length;
  await js(pageButton('New Task') + '.focus()');
  await key('Enter', 'Enter', 13);
  await form.opened();
  await form.fill('Title', 'Discard this draft');
  await form.click(dialogButton('Cancel'));
  await form.closed();
  assert.equal(await form.focused(), 'New Task');
  await form.click(pageButton('New Task'));
  await form.opened();
  assert.equal(await form.value('Title'), '');
  await form.click(dialogButton('Close'));
  await form.closed();
  await js(editButton(1) + '.focus()');
  await key('Enter', 'Enter', 13);
  await form.opened();
  await form.fill('Title', 'Do not save');
  await key('Escape', 'Escape', 27);
  await form.closed();
  assert.equal(await form.focused(), 'Edit task #1');
  await form.settle();
  assert.equal(form.writes().length, writesBeforeCancel);
  assert.deepEqual(await form.snapshot(), beforeCancel);
  console.log('Verified real MongoDB rejections for create and edit, and Cancel, Close, and Escape without writes.');

  // Success closes the form even when the following list refresh fails. Retry reads only the list.
  const refresh = host.hold('GET', tasksPath);
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.fill('Title', 'Saved before refresh failed');
  await form.click(dialogButton('Create Task'));
  await refresh.started;
  await form.closed();
  refresh.release(failRead);
  await waitFor(() => js('document.querySelector(".task-list").textContent.includes("The task list may be out of date")'), 'stale list');
  const savedBeforeRetry = await form.snapshot();
  assert.equal(savedBeforeRetry.tasks.at(-1).title, 'Saved before refresh failed');
  const retryStart = host.traffic.length;
  await form.click(pageButton('Retry task list'));
  await form.idle();
  assert.deepEqual(host.traffic.slice(retryStart), ['GET ' + tasksPath]);
  assert.match(await js('document.querySelector(".task-list").textContent'), /Saved before refresh failed/);
  assert.deepEqual(await form.snapshot(), savedBeforeRetry);
  console.log('Verified mutation success with a failed refresh, the stale-list retry, and a read-only retry.');

  // Failure preserves the active view, pages, and disclosure. Success resets to All.
  for (let number = 1; number <= 11; number++) {
    await service.createTask({ title: 'Pending practice ' + number, priority: 'low' });
    const done = await service.createTask({ title: 'Completed practice ' + number, priority: 'low' });
    await service.updateTaskStatus(done.id, 'completed');
  }
  await form.run('filter @low', 'Found 22 tasks.');
  await js('document.querySelector("#completed-toggle").click()');
  await js('document.querySelector(\'button[aria-label="Next pending page"]\').click()');
  await js('document.querySelector(\'button[aria-label="Next completed page"]\').click()');
  const preserved = { criteria: { priority: 'low' }, pending: 2, completed: 2, expanded: true };
  const viewState = async () => ({
    criteria: await form.view('criteria'), pending: await form.view('groups.pending.page'),
    completed: await form.view('groups.completed.page'), expanded: await form.view('completedExpanded'),
  });
  assert.deepEqual(await viewState(), preserved);
  const viewFailure = host.hold('POST', tasksPath);
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.fill('Title', 'Keep my view');
  await form.click(dialogButton('Create Task'));
  await viewFailure.started;
  viewFailure.release(failWrite);
  await waitFor(async () => (await form.formMessage())?.includes('An internal error occurred'), 'view failure');
  assert.deepEqual(await viewState(), preserved);
  await form.click(dialogButton('Cancel'));
  await form.closed();
  assert.deepEqual(await viewState(), preserved);
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.fill('Title', 'Reset my view');
  await form.click(dialogButton('Create Task'));
  await form.closed();
  await form.assertAllAtStart();
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified failure preserving criteria, pages, and disclosure, and success resetting to All.');
}, { timeout: 90_000 });

mongoTest('GUI task form keyboard, Unicode, and layout', async (_t, fixture) => {
  const { service } = await fixture.open();
  await service.createTask({ title: 'Keyboard sample', priority: 'high', dueDate: '2027-01-10', tags: ['ppl'] });
  const host = await fixtureServer(fixture, service);
  const chrome = await browser(fixture, { binary, artifacts });
  const { js, key, send, screenshot } = chrome;
  const form = formDriver(chrome, host, fixture);
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

  await resize(1200, 900);
  await send('Page.navigate', { url: host.url });
  await waitFor(() => js('document.body?.textContent.includes("Keyboard sample") ?? false'), 'seeded task');
  await form.idle();

  // Keyboard-only operation: open, move through every control, and close with Escape.
  await js(pageButton('New Task') + '.focus()');
  await key('Enter', 'Enter', 13);
  await form.opened();
  assert.equal(await form.focused(), 'Title');
  // Chromium's date input has several internal tab stops, so record each control once. After the last control,
  // the native modal dialog lets focus leave the page for the browser UI, but never for the inert page content.
  const order = [];
  for (let step = 0; step < 20 && order.at(-1) !== 'Title'; step++) {
    await key('Tab', 'Tab', 9);
    const inDialog = await js(dialog + '.contains(document.activeElement)');
    if (!inDialog) assert.equal(await js('document.hasFocus() || document.activeElement !== document.body'), false);
    const name = inDialog ? await form.focused() : 'browser UI';
    if (name !== order.at(-1)) order.push(name);
  }
  assert.deepEqual(order, ['Priority', 'Deadline', 'Tags', 'Cancel', 'Create Task', 'browser UI', 'Close', 'Title']);
  await form.shiftTab();
  assert.equal(await form.focused(), 'Close');
  assert.equal(await js(dialog + '.contains(document.activeElement)'), true);
  assert.equal(await js('document.querySelector("#tasklang-command").focus(); document.activeElement.id === "tasklang-command"'), false);
  assert.equal(await js(dialog + '.contains(document.activeElement)'), true);
  await key('Escape', 'Escape', 27);
  await form.closed();
  assert.equal(await form.focused(), 'New Task');

  // Type a deadline with the keyboard and submit from the date field.
  await key('Enter', 'Enter', 13);
  await form.opened();
  await send('Input.insertText', { text: 'Typed with keys' });
  await key('Tab', 'Tab', 9);
  await key('Tab', 'Tab', 9);
  assert.equal(await form.focused(), 'Deadline');
  await form.type('03152027');
  assert.equal(await form.value('Deadline'), '2027-03-15');
  await key('Enter', 'Enter', 13);
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1).body, { title: 'Typed with keys', priority: 'medium', dueDate: '2027-03-15' });
  assert.equal(await form.focused(), 'New Task');

  // IME composition: Enter that confirms a candidate does not submit the form.
  await key('Enter', 'Enter', 13);
  await form.opened();
  await send('Input.imeSetComposition', { text: '日本語', selectionStart: 3, selectionEnd: 3 });
  const beforeIme = form.writes().length;
  await key('Enter', 'Enter', 13);
  await form.settle();
  assert.equal(form.writes().length, beforeIme);
  assert.equal(await js('Boolean(' + dialog + ')'), true);
  await send('Input.insertText', { text: '日本語' });
  assert.equal(await form.value('Title'), '日本語');
  await key('Enter', 'Enter', 13);
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1).body, { title: '日本語', priority: 'medium' });
  console.log('Verified keyboard opening, focus containment and order, Escape, typed dates, Enter submission, and the IME Enter guard.');

  // The 200-code-point boundary through the real API, then the 201 rejection.
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.fill('Title', '  ' + emoji.repeat(200) + '  ');
  await form.click(dialogButton('Create Task'));
  await form.closed();
  await form.idle();
  assert.deepEqual(form.writes().at(-1).body, { title: emoji.repeat(200), priority: 'medium' });
  const longest = await form.snapshot();
  assert.equal(longest.tasks.at(-1).title, emoji.repeat(200));
  await form.click(pageButton('New Task'));
  await form.opened();
  await form.fill('Title', emoji.repeat(201));
  await form.click(dialogButton('Create Task'));
  await form.settle();
  assert.match(await form.fieldError('Title'), /201/);
  await form.click(dialogButton('Cancel'));
  await form.closed();
  assert.deepEqual(await form.snapshot(), longest);

  // Narrow screens: the list, the dialog, and a long Unicode title fit without horizontal overflow.
  const longTitle = 'Chuẩn bị báo cáo cuối kỳ môn Nguyên lý Ngôn ngữ Lập trình với ví dụ TaskLang đầy đủ và minh họa ANTLR';
  await service.createTask({ title: longTitle, priority: 'medium', dueDate: '2027-01-12', tags: ['ppl', 'report'] });
  await form.run('list', 'Found 5 tasks.');
  await resize(360, 800);
  assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true);
  await js('document.querySelector(".task-list").scrollIntoView()');
  await screenshot('task-list-form-controls-narrow');
  const lastId = (await form.snapshot()).tasks.at(-1).id;
  await form.click(editButton(lastId));
  await form.opened();
  const fits = await js('(() => { const box = ' + dialog + '.getBoundingClientRect();'
    + ' return box.left >= 0 && box.right <= innerWidth && ' + dialog + '.scrollWidth <= ' + dialog + '.clientWidth; })()');
  assert.equal(fits, true);
  assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true);
  const stacked = await js('(() => { const priority = ' + control('Priority') + '.getBoundingClientRect();'
    + ' const deadline = ' + control('Deadline') + '.getBoundingClientRect(); return deadline.top > priority.bottom; })()');
  assert.equal(stacked, true);
  assert.equal(await form.value('Title'), longTitle);
  await screenshot('task-form-edit-narrow');
  await form.click(dialogButton('Save Changes'));
  await form.settle();
  assert.match(await form.formMessage(), /No changes to save/);
  await form.fill('Title', '');
  await form.click(dialogButton('Save Changes'));
  await form.settle();
  assert.ok(await form.fieldError('Title'));
  await screenshot('task-form-validation-narrow');
  await form.click(dialogButton('Cancel'));
  await form.closed();
  assert.equal(chrome.exceptions.length, 0);
  console.log('Verified the 200/201 code-point boundary, long Unicode titles, and 360px layouts for the list and dialog.');
}, { timeout: 60_000 });
