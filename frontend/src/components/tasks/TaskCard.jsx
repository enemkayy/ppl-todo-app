/** Present a real task DTO and a slot for supplementary row actions (DESIGN.md). */
import { CalendarDays, CheckCircle2, Circle } from 'lucide-react';
import { formatDate } from '../../utils/formatDate.js';

/**
 * @param {object} props Task DTO and optional rendered actions for this task.
 * @returns {import('react').ReactElement} Accessible task metadata and any supplied actions.
 */
export default function TaskCard({ task, actions }) {
  const { id, title, status, priority, dueDate, tags } = task;
  const completed = status === 'completed';
  const StatusIcon = completed ? CheckCircle2 : Circle;

  return (
    <li className="task-card">
      <StatusIcon size={19} className={completed ? 'task-done-icon' : 'task-pending-icon'} aria-hidden="true" />
      <div className="task-description">
        <div className="task-name">
          <span className="task-id">#{id}</span>
          <span className={completed ? 'completed-title' : undefined}>{title}</span>
        </div>
        <div className="task-metadata">
          <span className="capitalize">{status}</span>
          {dueDate && (
            <span className="task-deadline">
              <CalendarDays size={14} aria-hidden="true" />
              <span>Due <time dateTime={dueDate}>{formatDate(dueDate)}</time></span>
            </span>
          )}
          {tags.map(tag => <span className="task-tag" key={tag}>#{tag}</span>)}
        </div>
      </div>
      <span className={'priority priority-' + priority}>{priority}</span>
      {actions}
    </li>
  );
}
