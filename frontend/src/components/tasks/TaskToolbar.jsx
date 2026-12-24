/** Filter the shared task view by status and priority and host New Task (DASH-03, DASH-04; DESIGN.md). */

const statusTabs = [
  { label: 'All', count: 'total' },
  { label: 'Pending', value: 'pending', count: 'pending' },
  { label: 'Completed', value: 'completed', count: 'completed' },
];

/**
 * Render the New Task control, status tabs, and priority filter. All filter state stays in useTasks.
 * @param {object} props Shared view bindings.
 * @param {{status?: string, priority?: string}} props.criteria Active criteria. An omitted key means All.
 * @param {'all' | 'filtered' | 'selected'} props.viewKind Active view.
 * @param {{total: number, pending: number, completed: number} | null} props.counts Full-collection counts.
 * @param {(criteria: {status?: string, priority?: string}) => void} props.onFiltersChange Apply the complete next
 *   criteria, which also leaves the selected-task view.
 * @param {import('react').ReactNode} [props.newTaskControl] The application's single New Task control.
 * @returns {import('react').ReactElement} The control followed by the filter row.
 */
export default function TaskToolbar({ criteria, viewKind, counts, onFiltersChange, newTaskControl }) {
  /** Pass the complete next criteria, leaving out each All choice. */
  function applyFilters(status, priority) {
    onFiltersChange({ ...(status && { status }), ...(priority && { priority }) });
  }

  return (
    <>
      {newTaskControl}
      <div className="task-toolbar">
        <div className="status-tabs" role="group" aria-label="Filter by status">
          {statusTabs.map(tab => {
            // A selected task is not a status view, so no tab is pressed and every tab leaves it.
            const active = viewKind !== 'selected' && criteria.status === tab.value;
            return (
              <button key={tab.label} type="button" aria-pressed={active}
                // Reapplying the active tab would only reset the pages and the Completed disclosure.
                onClick={() => { if (!active) applyFilters(tab.value, criteria.priority); }}>
                {tab.label}{counts && ` (${counts[tab.count]})`}
              </button>
            );
          })}
        </div>
        <select className="priority-filter" aria-label="Filter by priority" value={criteria.priority ?? ''}
          onChange={event => applyFilters(criteria.status, event.target.value)}>
          <option value="">All priorities</option>
          <option value="high">High priority</option>
          <option value="medium">Medium priority</option>
          <option value="low">Low priority</option>
        </select>
      </div>
    </>
  );
}
