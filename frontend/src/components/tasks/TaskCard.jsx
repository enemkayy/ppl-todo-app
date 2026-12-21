/** Present a real task DTO and a slot for supplementary row actions (DESIGN.md). */
import { CalendarDays, Check, Circle } from 'lucide-react';
import { formatDate, getDeadlinePresentation } from '../../utils/formatDate.js';

/**
 * @param {object} props Task DTO, current application date in YYYY-MM-DD form, and optional rendered actions.
 *   Supplied actions (TaskCardActions) include the interactive status toggle, which takes the decorative
 *   indicator's place. CSS positions the toggle first and the menu after the priority pill (ACT-01, ACT-03).
 * @returns {import('react').ReactElement} Accessible task metadata and any supplied actions.
 */
export default function TaskCard({ task, today, actions }) {
  const { id, title, status, priority, dueDate, tags } = task;
  const completed = status === 'completed';
  const StatusIcon = completed ? Check : Circle;
  const deadline = getDeadlinePresentation(dueDate, status, today);

  return (
    <li className="task-card" data-status={status}>
      {!actions && <StatusIcon size={19} className={completed ? 'task-done-icon' : 'task-pending-icon'} aria-hidden="true" />}
      <div className="task-description">
        <div className="task-name">
          <span className="task-id">#{id}</span>
          <span className={completed ? 'completed-title' : undefined}>{title}</span>
        </div>
        <div className="task-metadata">
          <span className="task-status">{completed ? 'Completed' : 'Pending'}</span>
          {deadline && (
            <span className="task-deadline" data-tone={deadline.tone}>
              <CalendarDays size={14} aria-hidden="true" />
              <span>
                Due <time dateTime={dueDate}>{formatDate(dueDate)}</time>
                {deadline.label && ' · ' + deadline.label}
              </span>
            </span>
          )}
          {tags.map(tag => <span className="task-tag" key={tag}>#{tag}</span>)}
        </div>
      </div>
      <div className="task-trailing">
        <div className="task-priority">
          <span className={'priority priority-' + priority}>{priority}</span>
        </div>
        {actions}
      </div>
    </li>
  );
}
