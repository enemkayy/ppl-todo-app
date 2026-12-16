/** Manage task-view transitions and derive ordered group pages (DESIGN.md). */

const pageSize = 10;

/** Start All, filtered, or selected presentation from its first pages. */
export function createView(kind = 'all', criteria = {}, snapshot = null) {
  return { kind, criteria, snapshot, pages: { pending: 1, completed: 1 }, completedExpanded: false };
}

/** Derive counts from the full collection for the approved overview and toolbar. */
export function countTasks(collection) {
  if (collection === null) return null;

  const completed = collection.filter(task => task.status === 'completed').length;
  return { total: collection.length, pending: collection.length - completed, completed };
}

/** Group active results in API order and derive independently clamped page slices. */
export function groupTasks({ collection, view }) {
  const groups = { pending: [], completed: [] };
  if (view.kind !== 'selected') {
    const { status, priority } = view.criteria;
    // A DSL filter snapshot already satisfies both criteria. GUI criteria and
    // subsequent full reads use the same local predicate.
    const matches = view.snapshot?.data ?? collection?.filter(task =>
      (!status || task.status === status) && (!priority || task.priority === priority),
    );
    for (const task of matches ?? []) groups[task.status].push(task);
  }

  return {
    pending: paginate(groups.pending, view.pages.pending),
    completed: paginate(groups.completed, view.pages.completed),
  };
}

/** Return a group's range, count, and at most ten ordered rows. */
function paginate(tasks, requestedPage) {
  const count = tasks.length;
  const pageCount = Math.ceil(count / pageSize);
  const page = Math.max(1, Math.min(requestedPage, pageCount));
  const offset = (page - 1) * pageSize;
  return {
    page, pageCount, count,
    first: count ? offset + 1 : 0,
    last: Math.min(offset + pageSize, count),
    tasks: tasks.slice(offset, offset + pageSize),
  };
}

/** Use a fresh selected snapshot or resolve the selected ID from the refreshed collection. */
export function getSelectedTask({ collection, view }) {
  if (view.kind !== 'selected') return null;
  return view.snapshot?.data ?? collection?.find(task => task.id === view.selectedId) ?? null;
}

/** Keep each page within the active result set after a read or page change. */
function clampPages(state) {
  const { pending, completed } = groupTasks(state);
  return {
    ...state,
    view: { ...state.view, pages: { pending: pending.page, completed: completed.page } },
  };
}

/** Replace a view snapshot once a full read issued at least as recently succeeds. */
function discardOlderSnapshot(view, order) {
  return view.snapshot && view.snapshot.order <= order ? { ...view, snapshot: null } : view;
}

/** Apply view and list events to the current state so reads preserve later local interactions. */
export function reduceTaskView(state, event) {
  switch (event.type) {
    case 'view':
      return { ...state, view: discardOlderSnapshot(event.view, state.collectionOrder) };
    case 'page':
      return clampPages({
        ...state,
        view: { ...state.view, pages: { ...state.view.pages, [event.group]: event.page } },
      });
    case 'toggle':
      return { ...state, view: { ...state.view, completedExpanded: !state.view.completedExpanded } };
    case 'read-started':
      return { ...state, isLoading: true, stale: state.stale || event.afterMutation };
    case 'read-succeeded':
      return clampPages({
        ...state,
        collection: event.tasks,
        collectionOrder: event.order,
        view: discardOlderSnapshot(state.view, event.order),
        isLoading: false,
        listError: null,
        stale: false,
      });
    case 'read-failed':
      return {
        ...state,
        isLoading: false,
        listError: event.error,
        stale: state.stale || state.collection !== null || state.view.snapshot !== null,
      };
    default:
      return state;
  }
}
