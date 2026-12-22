/**
 * Fixture-only component checks for the TaskCardActions and DeleteTaskDialog contracts (ACT-06).
 * The repository's Vite dev server serves the real components to Chromium with recorded callbacks. This covers
 * contract paths the integrated page never takes, such as omitting the optional onEdit handler.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { browser, waitFor } from '../core-frontend/browser.mjs';

const frontend = fileURLToPath(new URL('../../../frontend/', import.meta.url));
const binary = process.env.TODOPP_CHROME;
const q = JSON.stringify;
assert.ok(binary, 'Set TODOPP_CHROME to a Chrome or Chromium executable.');
const { createServer } = await import(pathToFileURL(frontend + 'node_modules/vite/dist/node/index.js'));

// The fixture renders the real components with createElement, so the module needs no JSX transform of its own.
const fixtureModule = `
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/index.css';
import TaskCard from '/src/components/tasks/TaskCard.jsx';
import TaskCardActions from '/src/components/tasks/TaskCardActions.jsx';
import DeleteTaskDialog from '/src/components/tasks/DeleteTaskDialog.jsx';

const calls = [];
let deferred = null;
let setProps;
const harness = window.harness = {
  calls,
  /** Make the next callback wait until the check settles it. */
  defer() { deferred = Promise.withResolvers(); },
  /** Resolve the waiting callback with an outcome, or reject it to simulate a throwing handler. */
  settle(outcome, reject = false) { const current = deferred; deferred = null; reject ? current.reject(Error('thrown')) : current.resolve(outcome); },
  /** Replace the fixture props and re-render. */
  render(next) { setProps(next); },
};

/** Record one callback and return the outcome the check controls. */
function record(name) {
  return (...args) => {
    calls.push([name, ...args.map(arg => (arg && typeof arg === 'object' ? { id: arg.id } : arg))]);
    return deferred ? deferred.promise : Promise.resolve({ ok: true, data: {} });
  };
}

/** Render either a task card with its actions or an opener with the delete dialog. */
function Fixture() {
  const [props, update] = useState({ view: 'actions', task: { id: 1, title: 'Fixture task', status: 'pending', priority: 'medium', dueDate: null, tags: [] } });
  setProps = update;
  if (props.view === 'actions') {
    const actions = h(TaskCardActions, {
      task: props.task, isPending: Boolean(props.isPending), onSetStatus: record('onSetStatus'),
      onRequestDelete: record('onRequestDelete'), ...(props.withEdit && { onEdit: record('onEdit') }),
    });
    return h('main', { className: 'surface' }, h('ul', { className: 'task-rows' },
      h(TaskCard, { task: props.task, today: '2026-12-21', actions })));
  }
  return h('main', null,
    h('button', { id: 'opener', key: props.openerKey, type: 'button' }, 'Opener'),
    props.open && h(DeleteTaskDialog, {
      task: props.task, isDeleting: Boolean(props.isDeleting), onConfirm: record('onConfirm'), onCancel: record('onCancel'),
    }));
}

createRoot(document.getElementById('root')).render(h(Fixture));
`;

/** Serve the fixture page and module from the frontend's own Vite configuration. */
function fixturePlugin() {
  return {
    name: 'todopp-act-component-fixture',
    resolveId: id => (id === 'virtual:act-fixture' ? '\0virtual:act-fixture' : undefined),
    load: id => (id === '\0virtual:act-fixture' ? fixtureModule : undefined),
    configureServer(server) {
      server.middlewares.use('/act-fixture.html', async (req, res) => {
        const html = await server.transformIndexHtml(req.originalUrl,
          '<!doctype html><html><head></head><body><div id="root"></div>'
          + '<script type="module" src="/@id/__x00__virtual:act-fixture"></script></body></html>');
        res.setHeader('Content-Type', 'text/html');
        res.end(html);
      });
    },
  };
}

test('TaskCardActions and DeleteTaskDialog contract fixtures', { timeout: 90_000 }, async t => {
  const cleanup = [];
  const fixture = { defer: close => cleanup.unshift(close) };
  t.after(async () => {
    for (const close of cleanup) await close();
  });
  const server = await createServer({
    root: frontend, configFile: frontend + 'vite.config.js', logLevel: 'error', plugins: [fixturePlugin()],
    server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, proxy: {} },
  });
  await server.listen();
  fixture.defer(() => server.close());
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/act-fixture.html';
  const chrome = await browser(fixture, { binary, artifacts: frontend + 'dist' });
  const { js, send, key } = chrome;
  const calls = () => js('harness.calls.splice(0)');
  const settle = () => js('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 30))))');
  const render = props => js('harness.render(' + q(props) + ')').then(settle);
  const toggle = 'document.getElementById("task-status-1")';
  const trigger = 'document.getElementById("task-actions-1")';
  const items = '[...(document.getElementById("task-actions-1-menu")?.querySelectorAll("[role=menuitem]") ?? [])]';
  const feedback = 'document.getElementById("task-status-1-feedback").textContent';
  const pending = { id: 1, title: 'Fixture task', status: 'pending', priority: 'medium', dueDate: null, tags: [] };
  const completed = { ...pending, status: 'completed' };

  await send('Page.navigate', { url });
  await waitFor(() => js('Boolean(window.harness && ' + toggle + ')'), 'fixture render');

  // Without onEdit, the menu offers only Delete, and Delete requests confirmation with the task.
  await js(trigger + '.click()');
  await waitFor(() => js(items + '.length > 0'), 'menu');
  assert.deepEqual(await js(items + '.map(item => item.textContent.trim())'), ['Delete']);
  await js(items + '[0].click()');
  await settle();
  assert.deepEqual(await calls(), [['onRequestDelete', { id: 1 }]]);
  assert.equal(await js('document.activeElement.id'), 'task-actions-1');
  await render({ view: 'actions', task: pending, withEdit: true });
  await js(trigger + '.click()');
  await waitFor(() => js(items + '.length > 0'), 'menu with Edit');
  assert.deepEqual(await js(items + '.map(item => item.textContent.trim())'), ['Edit', 'Delete']);
  await js(items + '[0].click()');
  await settle();
  assert.deepEqual(await calls(), [['onEdit', { id: 1 }]]);

  // Completion: pending feedback, one call, and no optimistic status after success.
  await js('harness.defer()');
  await js(toggle + '.click()');
  await settle();
  assert.equal(await js(feedback), 'Completing task…');
  await js(toggle + '.click()');
  await settle();
  assert.deepEqual(await calls(), [['onSetStatus', 1, 'completed']]);
  await js('harness.settle({ ok: true, data: {} })');
  await settle();
  assert.equal(await js(toggle + '.getAttribute("aria-checked")'), 'false');
  assert.equal(await js(feedback), '');

  // Reopening uses the actual DTO status. Failures and thrown handlers show safe messages next to the toggle.
  await render({ view: 'actions', task: completed });
  assert.equal(await js(toggle + '.getAttribute("aria-checked")'), 'true');
  await js('harness.defer()');
  await js(toggle + '.click()');
  await settle();
  assert.equal(await js(feedback), 'Reopening task…');
  await js('harness.settle({ ok: false, error: { code: "INTERNAL_ERROR", message: "An internal error occurred" } })');
  await settle();
  assert.equal(await js(feedback), 'An internal error occurred');
  assert.equal(await js('document.querySelector("#task-status-1-feedback [role=alert]") !== null'), true);
  await js('harness.defer()');
  await js(toggle + '.click()');
  await settle();
  await js('harness.settle(null, true)');
  await settle();
  assert.equal(await js(feedback), 'Could not update the task. Try again.');
  assert.deepEqual(await calls(), [['onSetStatus', 1, 'pending'], ['onSetStatus', 1, 'pending']]);

  // A shared pending operation blocks the toggle and the menu without removing them from the tab order.
  await render({ view: 'actions', task: pending, isPending: true, withEdit: true });
  await js(toggle + '.click()');
  await js(trigger + '.click()');
  await settle();
  assert.equal(await js(items + '.length'), 0);
  assert.equal(await js(toggle + '.getAttribute("aria-disabled") + ' + trigger + '.getAttribute("aria-disabled")'), 'truetrue');
  assert.equal(await js(toggle + '.disabled || ' + trigger + '.disabled'), false);
  assert.deepEqual(await calls(), []);
  console.log('Verified optional Edit, Delete requests, status feedback, safe failures, no optimistic status, and blocking.');

  // DeleteTaskDialog: Cancel and Escape close without confirming, and focus returns to the opener.
  const dialog = 'document.querySelector("dialog.delete-task-dialog")';
  const button = name => '[...' + dialog + '.querySelectorAll("button")].find(b => b.textContent.trim() === ' + q(name) + ')';
  await render({ view: 'dialog', openerKey: 'a', open: false, task: pending });
  await js('document.getElementById("opener").focus()');
  await render({ view: 'dialog', openerKey: 'a', open: true, task: pending });
  assert.equal(await js(dialog + '.open && ' + dialog + '.getAttribute("role")'), 'alertdialog');
  assert.equal(await js('document.activeElement.textContent.trim()'), 'Cancel');
  await key('Escape', 'Escape', 27);
  await settle();
  assert.deepEqual(await calls(), [['onCancel']]);
  await render({ view: 'dialog', openerKey: 'a', open: false, task: pending });
  assert.equal(await js('document.activeElement.id'), 'opener');

  // A parent-reported pending deletion blocks Cancel, Escape, and confirmation.
  await render({ view: 'dialog', openerKey: 'a', open: true, isDeleting: true, task: pending });
  await js(button('Cancel') + '.click()');
  await key('Escape', 'Escape', 27);
  await js(button('Deleting…') + '.click()');
  await settle();
  assert.deepEqual(await calls(), []);
  assert.equal(await js(dialog + '.open'), true);

  // The dialog's own pending state blocks a repeated confirmation, Cancel, and Escape. A thrown handler shows a
  // safe message and keeps the dialog. Success closes it, and focus returns to the re-rendered opener with the same ID.
  await render({ view: 'dialog', openerKey: 'a', open: true, task: pending });
  await js('harness.defer()');
  await js(button('Delete Task') + '.click()');
  await settle();
  await js(button('Deleting…') + '.click()');
  await js(button('Cancel') + '.click()');
  await key('Escape', 'Escape', 27);
  await settle();
  assert.deepEqual(await calls(), [['onConfirm', 1]]);
  await js('harness.settle(null, true)');
  await settle();
  assert.equal(await js(dialog + '.querySelector("[role=alert]").textContent'), 'Could not delete the task. Try again.');
  assert.equal(await js(dialog + '.open'), true);
  await js(button('Delete Task') + '.click()');
  await settle();
  assert.deepEqual(await calls(), [['onConfirm', 1]]);
  await render({ view: 'dialog', openerKey: 'b', open: true, task: pending });
  await render({ view: 'dialog', openerKey: 'b', open: false, task: pending });
  assert.equal(await js('document.activeElement.id'), 'opener');
  assert.equal(await js('document.activeElement.textContent'), 'Opener');
  assert.deepEqual(chrome.exceptions, []);
  console.log('Verified dialog closing, parent-reported pending deletion, safe thrown-handler errors, and focus restoration.');
});
