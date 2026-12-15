/** Compose the dashboard regions described in DESIGN.md. */
import TaskOverview from '../components/overview/TaskOverview.jsx';
import DSLConsole from '../components/dsl/DSLConsole.jsx';
import TaskList from '../components/tasks/TaskList.jsx';

/**
 * @returns {import('react').ReactElement} Overview, console, and task list in display order.
 */
export default function DashboardPage() {
  // TODO(Gate 5): Coordinate useTasks and useDSL so the console and task list
  // share view changes and refresh the same task collection after mutations.
  return (
    <>
      <TaskOverview />
      <DSLConsole />
      <TaskList />
    </>
  );
}
