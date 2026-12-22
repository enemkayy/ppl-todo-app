/** Present the active task view, read feedback, and local task navigation (DESIGN.md). */
import { Check, ChevronDown } from 'lucide-react';
import TaskCard from './TaskCard.jsx';
import TaskPagination from './TaskPagination.jsx';

/** Render ordered task cards and any supplementary actions supplied by the page. */
function TaskRows({ tasks, today, renderTaskActions }) {
  return (
    <ul className="task-rows">
      {tasks.map(task => <TaskCard key={task.id} task={task} today={today} actions={renderTaskActions?.(task)} />)}
    </ul>
  );
}

/** Render a nonempty visible page followed by its range and controls. */
function PagedTasks({ label, group, today, onPageChange, renderTaskActions }) {
  return (
    <>
      <TaskRows tasks={group.tasks} today={today} renderTaskActions={renderTaskActions} />
      <TaskPagination label={label} group={group} onPageChange={onPageChange} />
    </>
  );
}

/** Render the matching count and expose the Completed pages through a local disclosure. */
function CompletedSection({ group, expanded, today, onToggle, onPageChange, renderTaskActions }) {
  const label = <><Check size={16} aria-hidden="true" /> Completed tasks ({group.count})</>;
  if (!group.count) return <h3 className="completed-header completed-zero">{label}</h3>;

  return (
    <section className="surface" aria-labelledby="completed-toggle">
      <h3>
        <button
          type="button"
          id="completed-toggle"
          className="completed-header disclosure"
          aria-expanded={expanded}
          aria-controls="completed-tasks"
          onClick={onToggle}
        >
          {label}
          <ChevronDown size={17} aria-hidden="true" className="disclosure-icon" />
        </button>
      </h3>
      <div id="completed-tasks" hidden={!expanded}>
        {expanded && (
          <PagedTasks label="Completed" group={group} today={today} onPageChange={onPageChange}
            renderTaskActions={renderTaskActions} />
        )}
      </div>
    </section>
  );
}

/** Show matching results with the presentation appropriate to the current view. */
function TaskResults({ taskView, renderTaskActions }) {
  const { viewKind, selectedTask, groups, criteria, today, setPage, completedExpanded, toggleCompleted } = taskView;
  if (viewKind === 'selected') {
    return selectedTask ? (
      <div className="surface"><TaskRows tasks={[selectedTask]} today={today} renderTaskActions={renderTaskActions} /></div>
    ) : <p className="surface list-message">The selected task is no longer available.</p>;
  }

  if (groups.pending.count + groups.completed.count === 0) {
    return (
      <p className="surface list-message">
        {viewKind === 'filtered' ? 'No tasks match this filter.' : 'No tasks yet. Use the TaskLang console to add one.'}
      </p>
    );
  }

  if (criteria.status === 'completed') {
    return (
      <div className="surface">
        <PagedTasks label="Completed" group={groups.completed} today={today} onPageChange={page => setPage('completed', page)}
          renderTaskActions={renderTaskActions} />
      </div>
    );
  }

  return (
    <>
      {groups.pending.count > 0 && (
        <section className="surface" aria-label="Pending tasks">
          <PagedTasks label="Pending" group={groups.pending} today={today} onPageChange={page => setPage('pending', page)}
            renderTaskActions={renderTaskActions} />
        </section>
      )}
      {criteria.status !== 'pending' && (
        <CompletedSection group={groups.completed} expanded={completedExpanded} today={today} onToggle={toggleCompleted}
          onPageChange={page => setPage('completed', page)} renderTaskActions={renderTaskActions} />
      )}
    </>
  );
}

/** Show list loading and the independent load or stale-list retry. */
function ListFeedback({ isLoading, hasResults, stale, listError, retry }) {
  if (listError) {
    return (
      <div className="surface list-message list-error">
        <p role="status">
          <strong>{stale ? 'The task list may be out of date.' : 'Unable to load the task list.'}</strong>{' '}
          {listError.message}
        </p>
        <button type="button" className="button" onClick={retry} disabled={isLoading}>
          {isLoading ? 'Retrying…' : 'Retry task list'}
        </button>
      </div>
    );
  }
  if (isLoading) {
    return <p className="list-message" role="status">{hasResults ? 'Refreshing tasks…' : 'Loading tasks…'}</p>;
  }
  return null;
}

/**
 * @param {object} props Shared task-view bindings, an optional New Task control, and an optional renderer for a task's actions.
 * @param {object} props.taskView Shared task-view bindings from useTasks.
 * @param {import('react').ReactNode} [props.newTaskControl] The single New Task control. It moves to the toolbar's
 *   slot when the toolbar is integrated, so render it in one place only.
 * @param {(task: object) => import('react').ReactNode} [props.renderTaskActions] Actions for one task row.
 * @param {import('react').ReactNode} [props.actionFeedback] Feedback for row actions that belongs at list level.
 * @returns {import('react').ReactElement} Task list and view controls.
 */
export default function TaskList({ taskView, newTaskControl, renderTaskActions, actionFeedback }) {
  const { viewKind, returnToAll, hasResults, criteria } = taskView;
  return (
    <section className="task-list" aria-labelledby="tasks-title">
      <div className="task-list-heading">
        <div>
          {/* Programmatically focusable so focus has a place to go when an action removes its own row. */}
          <h2 id="tasks-title" tabIndex={-1}>My Tasks</h2>
          {viewKind === 'filtered' && (
            <p className="view-description">
              Matching {criteria.status ?? 'any status'} · {criteria.priority ? criteria.priority + ' priority' : 'any priority'}
            </p>
          )}
          {viewKind === 'selected' && <p className="view-description">Selected task</p>}
        </div>
        {(viewKind !== 'all' || newTaskControl) && (
          <div className="task-list-actions">
            {viewKind !== 'all' && <button type="button" className="button" onClick={returnToAll}>Return to All</button>}
            {newTaskControl}
          </div>
        )}
      </div>
      {actionFeedback}
      <ListFeedback {...taskView} />
      {hasResults && <TaskResults taskView={taskView} renderTaskActions={renderTaskActions} />}
    </section>
  );
}
