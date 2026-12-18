/** Compose the dashboard and connect console and form outcomes to the shared task view (DESIGN.md). */
import { useRef, useState } from 'react';
import { useTasks } from '../hooks/useTasks.js';
import { useDSL } from '../hooks/useDSL.js';
import TaskOverview from '../components/overview/TaskOverview.jsx';
import DSLConsole from '../components/dsl/DSLConsole.jsx';
import TaskList from '../components/tasks/TaskList.jsx';
import TaskFormModal from '../components/tasks/TaskFormModal.jsx';
import TaskFormTrigger, { TaskEditTrigger } from '../components/tasks/TaskFormTrigger.jsx';

/** Render the overview, working TaskLang console, shared task list, and task form. */
export default function DashboardPage() {
  const tasks = useTasks();
  const consoleState = useDSL({ executeWithTasks: tasks.executeWithTasks });
  // At most one form session is open. Each opening gets a new key, so the modal starts from a fresh draft.
  const [taskForm, setTaskForm] = useState(null);
  const formSessions = useRef(0);
  const operation = tasks.pendingOperation;
  const formSubmitting = taskForm !== null && operation !== null && (taskForm.mode === 'create'
    ? operation.kind === 'create'
    : operation.kind === 'update' && operation.taskId === taskForm.task.id);

  /** Open a create or edit session unless a shared task operation is pending. */
  function openTaskForm(mode, task = null) {
    if (operation !== null || taskForm !== null) return;
    formSessions.current += 1;
    setTaskForm({ key: formSessions.current, mode, task });
  }

  /** Save through the shared mutation handlers and close the session on success, even if the refresh later fails. */
  async function submitTaskForm(session, fields) {
    const outcome = session.mode === 'create'
      ? await tasks.createTask(fields)
      : await tasks.updateTask(session.task.id, fields);
    if (outcome.ok) setTaskForm(current => (current?.key === session.key ? null : current));
    return outcome;
  }

  return (
    <>
      <section className="dashboard-hero">
        <TaskOverview today={tasks.today} counts={tasks.counts} isLoading={tasks.isLoading} />
      </section>
      <DSLConsole consoleState={consoleState} taskOperationPending={operation !== null} />
      {/* The trigger stays in the list heading until the toolbar's newTaskControl slot is integrated.
          The Edit control is temporary until the task action menu's Edit item uses the same handler. */}
      <TaskList
        taskView={tasks}
        newTaskControl={<TaskFormTrigger onOpenCreate={() => openTaskForm('create')} disabled={operation !== null} />}
        renderTaskActions={task => (
          <TaskEditTrigger task={task} onOpenEdit={selected => openTaskForm('edit', selected)} disabled={operation !== null} />
        )}
      />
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
    </>
  );
}
