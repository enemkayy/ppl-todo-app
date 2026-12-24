/** Compose the dashboard and connect console, form, and task action outcomes to the shared task view (DESIGN.md). */
import { useEffect, useRef, useState } from 'react';
import { useTasks } from '../hooks/useTasks.js';
import { useDSL } from '../hooks/useDSL.js';
import TaskOverview from '../components/overview/TaskOverview.jsx';
import DSLConsole from '../components/dsl/DSLConsole.jsx';
import TaskList from '../components/tasks/TaskList.jsx';
import TaskToolbar from '../components/tasks/TaskToolbar.jsx';
import TaskFormModal from '../components/tasks/TaskFormModal.jsx';
import TaskFormTrigger from '../components/tasks/TaskFormTrigger.jsx';
import TaskCardActions from '../components/tasks/TaskCardActions.jsx';
import { TaskStatusFeedbackContext } from '../components/tasks/TaskStatusFeedbackContext.js';
import DeleteTaskDialog from '../components/tasks/DeleteTaskDialog.jsx';

const commandsThatMutateExistingTasks = new Set(['edit', 'done', 'reopen', 'remove']);

/**
 * Move focus to a sensible place after a row action's own row left the visible list (ACT-05).
 * Leave focus alone if it is still on a connected element, for example because the user moved on.
 * @param {{taskId: number, status: 'pending' | 'completed' | null}} action Changed task, and its new status or null
 *   after deletion.
 */
function recoverActionFocus({ taskId, status }) {
  const active = document.activeElement;
  if (active && active !== document.body && active.isConnected) return;
  // Prefer the task's own toggle, then the collapsed Completed header it moved under, then the list heading.
  const candidates = [status && 'task-status-' + taskId, status === 'completed' && 'completed-toggle', 'tasks-title'];
  for (const candidate of candidates) {
    const target = candidate && document.getElementById(candidate);
    if (target) {
      target.focus();
      return;
    }
  }
}

/** Check whether the current view renders the status control for this task ID. */
function showsTaskStatus(tasks, taskId) {
  if (tasks.viewKind === 'selected') return tasks.selectedTask?.id === taskId;
  const { pending, completed } = tasks.groups;
  const showsCompleted = tasks.criteria.status === 'completed' || tasks.completedExpanded;
  return pending.tasks.some(task => task.id === taskId)
    || (showsCompleted && completed.tasks.some(task => task.id === taskId));
}

/** Render the overview, working TaskLang console, shared task list, task form, and delete confirmation. */
export default function DashboardPage() {
  const tasks = useTasks();
  const consoleState = useDSL({ executeWithTasks });
  // At most one form session is open. Each opening gets a new key, so the modal starts from a fresh draft.
  const [taskForm, setTaskForm] = useState(null);
  const formSessions = useRef(0);
  // The task whose deletion is being confirmed, captured when Delete was chosen.
  const [deleteTarget, setDeleteTarget] = useState(null);
  // Row feedback outlives pagination and disclosure. Keep the last commit separate from the list read.
  const [statusFeedback, setStatusFeedback] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);
  // A successful row action whose focus target is settled once the following list refresh finishes.
  const actionFocus = useRef(null);
  const operation = tasks.pendingOperation;
  const formSubmitting = taskForm !== null && operation !== null && (taskForm.mode === 'create'
    ? operation.kind === 'create'
    : operation.kind === 'update' && operation.taskId === taskForm.task.id);
  const deleting = deleteTarget !== null && operation?.kind === 'delete' && operation.taskId === deleteTarget.id;

  // Completing, reopening, or deleting can move or remove the focused row once core rereads the collection.
  // A stale list still shows the row, so wait for the successful retry in that case.
  useEffect(() => {
    if (tasks.isLoading || tasks.stale || actionFocus.current === null) return;
    const action = actionFocus.current;
    actionFocus.current = null;
    recoverActionFocus(action);
  }, [tasks.isLoading, tasks.stale]);

  /**
   * Clear resolved ACT feedback for the task changed by a committed Execute result.
   * @param {() => Promise<object>} request Submit the TaskLang Execute request.
   * @param {() => boolean} isCurrentInput Check whether the submitted revision owns the console output.
   * @returns {Promise<object>} The shared Execute outcome for the console.
   */
  async function executeWithTasks(request, isCurrentInput) {
    const outcome = await tasks.executeWithTasks(request, isCurrentInput);
    if (outcome.ok && commandsThatMutateExistingTasks.has(outcome.data.result.command)) {
      const { id } = outcome.data.result.data;
      // The commit supersedes feedback even when the draft changed or the collection read still shows old data.
      setStatusFeedback(current => (current?.taskId === id && current.error ? null : current));
      setActionSuccess(current => (current?.taskId === id ? null : current));
    }
    return outcome;
  }

  /** Open a create or edit session unless a shared task operation is pending. */
  function openTaskForm(mode, task = null) {
    if (operation !== null || taskForm !== null) return;
    formSessions.current += 1;
    setTaskForm({ key: formSessions.current, mode, task });
  }

  /** Announce the committed form save and close the session independently of the list refresh. */
  async function submitTaskForm(session, fields) {
    setActionSuccess(null);
    const outcome = session.mode === 'create'
      ? await tasks.createTask(fields)
      : await tasks.updateTask(session.task.id, fields);
    if (outcome.ok) {
      const { id } = outcome.data;
      const action = session.mode === 'create' ? 'Created' : 'Saved changes to';
      setActionSuccess({ taskId: id, message: `${action} task #${id}.` });
      setTaskForm(current => (current?.key === session.key ? null : current));
    }
    return outcome;
  }

  /** Change one task's status through the shared handler and settle focus after the refresh. */
  async function setTaskStatus(id, status) {
    setActionSuccess(null);
    const outcome = await tasks.setTaskStatus(id, status);
    if (outcome.ok) {
      actionFocus.current = { taskId: id, status };
      setActionSuccess({ taskId: id, message: (status === 'completed' ? 'Completed' : 'Reopened') + ' task #' + id + '.' });
    }
    return outcome;
  }

  /** Open delete confirmation unless a shared operation or another dialog is active. */
  function requestDelete(task) {
    if (operation !== null || taskForm !== null || deleteTarget !== null) return;
    setDeleteTarget(task);
  }

  /** Delete through the shared handler and close confirmation on success, even if the refresh later fails. */
  async function confirmDelete(id) {
    setActionSuccess(null);
    const outcome = await tasks.deleteTask(id);
    if (outcome.ok) {
      actionFocus.current = { taskId: id, status: null };
      setDeleteTarget(current => (current?.id === id ? null : current));
      setStatusFeedback(current => (current?.taskId === id ? null : current));
      setActionSuccess({ taskId: id, message: 'Deleted task #' + id + '.' });
    }
    return outcome;
  }

  const offscreenStatus = statusFeedback && !showsTaskStatus(tasks, statusFeedback.taskId) ? statusFeedback : null;
  const completing = offscreenStatus?.status === 'completed';

  return (
    <>
      <section className="dashboard-hero">
        <TaskOverview today={tasks.today} counts={tasks.counts} isLoading={tasks.isLoading} />
      </section>
      <DSLConsole consoleState={consoleState} taskOperationPending={operation !== null} />
      {/* Core serializes every GUI and TaskLang write, so any pending operation blocks each row's actions. */}
      <TaskStatusFeedbackContext.Provider value={[statusFeedback, setStatusFeedback]}>
        <TaskList
          taskView={tasks}
          toolbar={(
            <TaskToolbar
              criteria={tasks.criteria}
              viewKind={tasks.viewKind}
              counts={tasks.counts}
              onFiltersChange={tasks.onFiltersChange}
              newTaskControl={<TaskFormTrigger onOpenCreate={() => openTaskForm('create')} disabled={operation !== null} />}
            />
          )}
          renderTaskActions={task => (
            <TaskCardActions task={task} isPending={operation !== null} onSetStatus={setTaskStatus}
              onRequestDelete={requestDelete} onEdit={selected => openTaskForm('edit', selected)} />
          )}
          actionFeedback={(
            <>
              <p className="surface list-message task-action-success" role="status">{actionSuccess?.message}</p>
              <p className="surface list-message task-status-fallback" aria-live="polite">
                {offscreenStatus && (offscreenStatus.error
                  ? <span role="alert">Could not {completing ? 'complete' : 'reopen'} task #{offscreenStatus.taskId}. {offscreenStatus.error}</span>
                  : `${completing ? 'Completing' : 'Reopening'} task #${offscreenStatus.taskId}…`)}
              </p>
            </>
          )}
        />
      </TaskStatusFeedbackContext.Provider>
      {taskForm && (
        <TaskFormModal
          key={taskForm.key}
          mode={taskForm.mode}
          task={taskForm.task}
          isSubmitting={formSubmitting}
          onSubmit={fields => submitTaskForm(taskForm, fields)}
          onClose={() => setTaskForm(null)}
        />
      )}
      {deleteTarget && (
        <DeleteTaskDialog
          key={deleteTarget.id}
          task={deleteTarget}
          isDeleting={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
