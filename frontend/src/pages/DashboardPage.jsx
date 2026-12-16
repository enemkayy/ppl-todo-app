/** Compose the dashboard and connect console outcomes to the shared task view (DESIGN.md). */
import { useTasks } from '../hooks/useTasks.js';
import { useDSL } from '../hooks/useDSL.js';
import TaskOverview from '../components/overview/TaskOverview.jsx';
import DSLConsole from '../components/dsl/DSLConsole.jsx';
import TaskList from '../components/tasks/TaskList.jsx';

/** Render the overview, working TaskLang console, and shared task list. */
export default function DashboardPage() {
  const tasks = useTasks();
  const consoleState = useDSL({ executeWithTasks: tasks.executeWithTasks });
  return (
    <>
      <section className="dashboard-hero">
        <TaskOverview today={tasks.today} counts={tasks.counts} isLoading={tasks.isLoading} />
      </section>
      <DSLConsole consoleState={consoleState} taskOperationPending={tasks.pendingOperation !== null} />
      <TaskList taskView={tasks} />
    </>
  );
}
