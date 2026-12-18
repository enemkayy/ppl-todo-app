/** Coordinate the task collection and shared GUI and DSL view transitions (DESIGN.md). */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { readApiError } from '../api/apiError.js';
import { taskApi } from '../api/taskApi.js';
import { getToday, millisecondsUntilNextAppDay } from '../utils/formatDate.js';
import { countTasks, createView, getSelectedTask, groupTasks, reduceTaskView } from '../utils/taskView.js';

const initialState = {
  collection: null, collectionOrder: 0, view: createView(), isLoading: true, listError: null, stale: false,
};
const mutationCommands = new Set(['add', 'edit', 'done', 'reopen', 'remove']);

/**
 * Own the full list, active view, read and mutation status, and integration handlers.
 * @returns {object} Collection and overview data, derived list presentation, and shared actions.
 * GUI mutations resolve to the approved {ok, data} or {ok, error} outcome.
 */
export function useTasks() {
  const [state, dispatch] = useReducer(reduceTaskView, initialState);
  const [today, setToday] = useState(getToday);
  const [pendingOperation, setPendingOperation] = useState(null);
  const [operationError, setOperationError] = useState(null);
  const mounted = useRef(false);
  const activeOperation = useRef(null);
  const requestOrder = useRef(0);
  const latestListRead = useRef(0);
  const presentationRevision = useRef(0);

  /** Refresh the full collection, preserving the view the user has when the read resolves. */
  const refresh = useCallback(async (afterMutation = false) => {
    const order = ++requestOrder.current;
    latestListRead.current = order;
    dispatch({ type: 'read-started', afterMutation });
    try {
      const { data: { data: tasks } } = await taskApi.list();
      if (mounted.current && order === latestListRead.current) {
        dispatch({ type: 'read-succeeded', tasks, order });
      }
    } catch (failure) {
      if (mounted.current && order === latestListRead.current) {
        const { error } = readApiError(failure, 'Could not load tasks. Check the connection and try again.');
        dispatch({ type: 'read-failed', error });
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    // Defer the first read so Strict Mode's discarded effect starts no request.
    queueMicrotask(() => { if (active) void refresh(); });
    let calendarTimer;

    /** Refresh the shared calendar date at midnight and when the tab returns. */
    function updateCalendar() {
      const now = new Date();
      setToday(getToday(now));
      clearTimeout(calendarTimer);
      calendarTimer = setTimeout(updateCalendar, millisecondsUntilNextAppDay(now));
    }

    updateCalendar();
    document.addEventListener('visibilitychange', updateCalendar);
    return () => {
      active = false;
      mounted.current = false;
      latestListRead.current = 0;
      clearTimeout(calendarTimer);
      document.removeEventListener('visibilitychange', updateCalendar);
    };
  }, [refresh]);

  /** Record a new presentation intent before applying its local transition. */
  function changePresentation(event) {
    presentationRevision.current += 1;
    dispatch(event);
  }

  /** Reset to All, including pages and disclosure. */
  function returnToAll() {
    changePresentation({ type: 'view', view: createView() });
  }

  /** Apply the complete next criteria and exit any selected-task view. */
  function onFiltersChange({ status, priority }) {
    const criteria = { ...(status && { status }), ...(priority && { priority }) };
    const kind = status || priority ? 'filtered' : 'all';
    changePresentation({ type: 'view', view: createView(kind, criteria) });
  }

  /** Change one group page without a network call. */
  function setPage(group, page) {
    changePresentation({ type: 'page', group, page });
  }

  /** Toggle Completed while preserving its page. */
  function toggleCompleted() {
    changePresentation({ type: 'toggle' });
  }

  /** Retry just the collection read and retain any stale-list feedback until it succeeds. */
  function retry() {
    presentationRevision.current += 1;
    return refresh();
  }

  /** Serialize Execute and GUI writes before React has rendered their pending state. */
  async function runOperation(operation, perform) {
    if (activeOperation.current) {
      return { ok: false, error: { code: 'OPERATION_PENDING', message: 'Wait for the current operation to finish.' } };
    }
    activeOperation.current = operation;
    setPendingOperation(operation);
    if (operation.kind !== 'execute') setOperationError(null);
    try {
      return { ok: true, data: await perform() };
    } catch (failure) {
      const { error, analysis } = readApiError(failure, operation.kind === 'execute'
        ? 'Could not reach TaskLang. Check the connection and try again.'
        : 'Could not save the task change. Check the connection and try again.');
      if (operation.kind === 'execute') return { ok: false, error, analysis };
      if (mounted.current) setOperationError(error);
      return { ok: false, error };
    } finally {
      activeOperation.current = null;
      if (mounted.current) setPendingOperation(null);
    }
  }

  /** Reset every successful mutation and start its separate read before returning success. */
  function refreshAfterMutation() {
    returnToAll();
    void refresh(true);
  }

  /** Keep GUI mutation outcomes independent from list-refresh outcomes. */
  function mutate(kind, taskId, request) {
    return runOperation({ kind, taskId }, async () => {
      const { data: { data } } = await request();
      if (mounted.current) refreshAfterMutation();
      return data;
    });
  }

  /** Create a task through the shared REST mutation path. */
  function createTask(fields) {
    return mutate('create', null, () => taskApi.create(fields));
  }

  /** Patch the supplied fields through the shared REST mutation path. */
  function updateTask(id, fields) {
    return mutate('update', id, () => taskApi.update(id, fields));
  }

  /** Use the approved PATCH route with only the new status. */
  function setTaskStatus(id, status) {
    return mutate('status', id, () => taskApi.update(id, { status }));
  }

  /** Delete the supplied task through the shared REST mutation path. */
  function deleteTask(id) {
    return mutate('delete', id, () => taskApi.remove(id));
  }

  /** Apply the server's read result without replacing a newer list or presentation. */
  function applyCommandRead(result, order, viewRevision) {
    const canChangeView = viewRevision === presentationRevision.current;
    switch (result.command) {
      case 'list':
        if (canChangeView) returnToAll();
        if (order >= latestListRead.current) {
          latestListRead.current = order;
          dispatch({ type: 'read-succeeded', tasks: result.data, order });
        }
        break;
      case 'filter':
        if (canChangeView) {
          const { tasks, filters } = result.data;
          changePresentation({ type: 'view', view: createView('filtered', filters, { data: tasks, order }) });
        }
        break;
      case 'show':
        if (canChangeView) {
          const view = createView('selected', {}, { data: result.data, order });
          changePresentation({ type: 'view', view: { ...view, selectedId: result.data.id } });
        }
        break;
    }
  }

  /** Run Execute with the shared operation lock and complete mutations even for stale input. */
  function executeWithTasks(request, isCurrentInput) {
    const order = ++requestOrder.current;
    const viewRevision = presentationRevision.current;
    return runOperation({ kind: 'execute', taskId: null }, async () => {
      const { data: { data } } = await request();
      if (mounted.current) {
        if (mutationCommands.has(data.result.command)) refreshAfterMutation();
        else if (isCurrentInput()) applyCommandRead(data.result, order, viewRevision);
      }
      return data;
    });
  }

  const { collection, view } = state;
  const counts = useMemo(() => countTasks(collection), [collection]);
  const groups = useMemo(() => groupTasks({ collection, view }), [collection, view]);
  const { kind: viewKind, criteria, completedExpanded } = view;

  return {
    collection, counts, today,
    completionPercent: counts?.total ? Math.round(counts.completed / counts.total * 100) : 0,
    viewKind, criteria, groups, completedExpanded,
    selectedTask: getSelectedTask(state),
    hasResults: state.collection !== null || state.view.snapshot !== null,
    isLoading: state.isLoading, stale: state.stale, listError: state.listError,
    pendingOperation, operationError,
    onFiltersChange, returnToAll, setPage, toggleCompleted, retry,
    createTask, updateTask, setTaskStatus, deleteTask, executeWithTasks,
  };
}
