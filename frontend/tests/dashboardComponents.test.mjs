/** Check the toolbar and overview contracts without the page (DASH-06), using the installed Vite and React. */
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true, ws: false, watch: null },
  appType: 'custom',
  logLevel: 'silent',
});
after(() => vite.close());
const { default: TaskToolbar } = await vite.ssrLoadModule('/src/components/tasks/TaskToolbar.jsx');
const { default: TaskOverview } = await vite.ssrLoadModule('/src/components/overview/TaskOverview.jsx');

/** Collect the host elements of one type from a rendered element tree. */
function findAll(node, type) {
  if (Array.isArray(node)) return node.flatMap(child => findAll(child, type));
  if (!node?.props) return [];
  return [...(node.type === type ? [node] : []), ...findAll(node.props.children, type)];
}

test('the toolbar works without a New Task control or counts', () => {
  const html = renderToStaticMarkup(createElement(TaskToolbar,
    { criteria: {}, viewKind: 'all', counts: null, onFiltersChange() {} }));
  assert.doesNotMatch(html, /New Task/);
  assert.match(html, />All<\/button>.*>Pending<\/button>.*>Completed<\/button>/);
  assert.match(html, /All priorities/);
});

test('the toolbar passes complete next criteria and omits All choices', () => {
  const calls = [];
  const tree = TaskToolbar({
    criteria: { status: 'pending', priority: 'high' }, viewKind: 'filtered', counts: null,
    onFiltersChange: criteria => calls.push(criteria),
  });
  const [all, pending, completed] = findAll(tree, 'button');
  const [priority] = findAll(tree, 'select');
  pending.props.onClick();
  all.props.onClick();
  completed.props.onClick();
  priority.props.onChange({ target: { value: 'low' } });
  priority.props.onChange({ target: { value: '' } });
  assert.deepEqual(calls, [
    { priority: 'high' },
    { status: 'completed', priority: 'high' },
    { status: 'pending', priority: 'low' },
    { status: 'pending' },
  ]);
});

test('the overview formats the supplied day and never shows unknown counts as zero', () => {
  const overview = (counts, isLoading) => renderToStaticMarkup(createElement(TaskOverview,
    { today: '2027-01-01', counts, isLoading }));
  assert.match(overview(null, true), /Friday, January 1.*Loading progress…/);
  assert.match(overview(null, false), /Progress unavailable/);
  assert.doesNotMatch(overview(null, false), /<progress|0%/);
  assert.match(overview({ total: 0, pending: 0, completed: 0 }, false), /0 tasks remaining · 0\/0 completed \(0%\)/);
  assert.match(overview({ total: 3, pending: 1, completed: 2 }, true), /1 task remaining · 2\/3 completed \(67%\)/);
});
