/**
 * Row actions for one task: the completion toggle and the Edit/Delete menu (ACT-01, ACT-02, ACT-03, ACT-05).
 * Contract: docs/plans/TEAM_ASSIGNMENT.md#approved-frontend-component-contracts.
 * Presentation: DESIGN.md#task-groups-and-disclosure.
 */
import { Check, Circle, Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TaskStatusFeedbackContext } from './TaskStatusFeedbackContext.js';

const unexpectedFailure = 'Could not update the task. Try again.';

/**
 * Render the status toggle, its feedback, and the action menu for one task.
 * The toggle reads the status only from the task DTO. A successful change shows up after core refreshes the
 * collection, so this component keeps no status of its own.
 * @param {object} props Task action settings.
 * @param {{id: number, status: 'pending' | 'completed', title: string}} props.task Task DTO for this row.
 * @param {boolean} props.isPending True while a shared task operation blocks this task's actions. Core serializes
 *   GUI and TaskLang writes, so the page passes true whenever any shared operation is pending.
 * @param {(id: number, status: 'pending' | 'completed') => Promise<{ok: boolean, error?: {code: string, message: string}}>}
 *   props.onSetStatus Shared status mutation. Failures appear next to the toggle.
 * @param {(task: object) => void} props.onRequestDelete Open delete confirmation for this task. Focus is on the menu
 *   button when it is called, so the dialog can return focus there.
 * @param {(task: object) => void} [props.onEdit] Core-managed edit form handler. Edit appears in the menu only when
 *   this is supplied. Focus is on the menu button when it is called.
 * @returns {import('react').ReactElement} Toggle, feedback, and menu. Task card CSS places the toggle in the status
 *   indicator position and the menu after the priority pill.
 */
export default function TaskCardActions({ task, isPending, onSetStatus, onRequestDelete, onEdit }) {
  const { id, status } = task;
  const completed = status === 'completed';
  const sharedFeedback = useContext(TaskStatusFeedbackContext);
  const localFeedback = useState(null);
  const [statusFeedback, setStatusFeedback] = sharedFeedback ?? localFeedback;
  const attempt = statusFeedback?.taskId === id ? statusFeedback : null;
  const statusError = attempt?.error;
  const statusRequest = statusError ? null : attempt?.status ?? null;
  const [menu, setMenu] = useState(null);
  const requesting = useRef(false);
  const menuArea = useRef(null);
  const trigger = useRef(null);
  const menuList = useRef(null);
  const blocked = isPending || statusRequest !== null;
  const StatusIcon = completed ? Check : Circle;
  const triggerId = 'task-actions-' + id;
  const menuId = triggerId + '-menu';
  const feedbackId = 'task-status-' + id + '-feedback';

  // Move focus into the menu after it renders, to the item the opening key asked for.
  useLayoutEffect(() => {
    if (!menu) return;
    const items = menuItems();
    items.at(menu.focus === 'last' ? -1 : 0)?.focus();
  }, [menu]);

  // Close on a pointer interaction outside the menu and its button, including on this row's toggle.
  useEffect(() => {
    if (!menu) return;

    /** Close when an interaction starts outside the menu and its button. */
    function closeOutside(event) {
      if (!menuArea.current?.contains(event.target)) setMenu(null);
    }

    document.addEventListener('pointerdown', closeOutside, true);
    return () => document.removeEventListener('pointerdown', closeOutside, true);
  }, [menu]);

  /** List the rendered menu items in visual order. */
  function menuItems() {
    return [...(menuList.current?.querySelectorAll('[role="menuitem"]') ?? [])];
  }

  /** Complete a pending task or reopen a completed one through the shared status handler. */
  async function toggleStatus() {
    if (blocked || requesting.current) return;
    const next = completed ? 'pending' : 'completed';
    const request = { taskId: id, status: next };
    requesting.current = true;
    setStatusFeedback(request);
    let outcome;
    try {
      outcome = await onSetStatus(id, next);
    } catch {
      // The shared handlers report failures as outcomes. Stay usable if a handler throws anyway.
      outcome = null;
    }
    requesting.current = false;
    // Only this attempt may settle its feedback, even if its row has unmounted.
    setStatusFeedback(current => {
      if (current !== request) return current;
      return outcome?.ok ? null : { ...request, error: outcome?.error?.message || unexpectedFailure };
    });
  }

  /** Open the menu with focus on its first or last item. */
  function openMenu(focus) {
    if (isPending) return;
    setMenu({ focus });
  }

  /** Close the menu and return focus to its button. */
  function closeMenu() {
    setMenu(null);
    trigger.current?.focus();
  }

  /** Toggle the menu from a pointer, Enter, or Space activation. */
  function handleTriggerClick() {
    if (menu) closeMenu();
    else openMenu('first');
  }

  /** Open the menu from the arrow keys, as the menu button pattern describes. */
  function handleTriggerKeyDown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    openMenu(event.key === 'ArrowUp' ? 'last' : 'first');
  }

  /** Move between items or close on Escape. Tab uses the browser's sequential focus order. */
  function handleMenuKeyDown(event) {
    const items = menuItems();
    const index = items.indexOf(document.activeElement);
    const moves = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 };
    if (event.key in moves) {
      event.preventDefault();
      items.at(moves[event.key] % items.length)?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
    }
  }

  /** Close once focus leaves the menu and its button, keeping the browser's focus destination. */
  function handleMenuBlur(event) {
    if (menu && !event.currentTarget.contains(event.relatedTarget)) setMenu(null);
  }

  /**
   * Close the menu, put focus on its button for the next dialog to return to, and run the chosen action.
   * A shared operation that started while the menu was open blocks the action.
   */
  function choose(action) {
    if (isPending) return;
    closeMenu();
    action(task);
  }

  const feedback = statusError
    ? <span role="alert">{statusError}</span>
    : statusRequest && (statusRequest === 'completed' ? 'Completing task…' : 'Reopening task…');

  return (
    <div className="task-card-actions">
      <button type="button" id={'task-status-' + id} className="task-status-toggle" role="checkbox"
        aria-checked={completed} aria-label={'Complete task #' + id} title={completed ? 'Reopen task' : 'Mark as completed'}
        aria-disabled={blocked || undefined} aria-busy={statusRequest !== null || undefined}
        aria-describedby={feedback ? feedbackId : undefined} onClick={toggleStatus}>
        <StatusIcon size={19} className={completed ? 'task-done-icon' : 'task-pending-icon'} aria-hidden="true" />
      </button>
      <div className="task-actions-menu" ref={menuArea} onBlur={handleMenuBlur}>
        <button ref={trigger} type="button" id={triggerId} className="button task-actions-trigger"
          aria-label={'Actions for task #' + id} title="Task actions" aria-haspopup="menu" aria-expanded={menu !== null}
          aria-controls={menu ? menuId : undefined} aria-disabled={isPending || undefined}
          tabIndex={menu ? -1 : undefined}
          onClick={handleTriggerClick} onKeyDown={handleTriggerKeyDown}>
          <Ellipsis size={17} aria-hidden="true" />
        </button>
        {menu && (
          <div ref={menuList} id={menuId} className="task-actions-popup" role="menu" aria-labelledby={triggerId}
            onKeyDown={handleMenuKeyDown}>
            {onEdit && (
              <button type="button" role="menuitem" tabIndex={-1} className="task-actions-item"
                aria-disabled={isPending || undefined} onClick={() => choose(onEdit)}>
                <Pencil size={15} aria-hidden="true" /> Edit
              </button>
            )}
            <button type="button" role="menuitem" tabIndex={-1} className="task-actions-item task-actions-delete"
              aria-disabled={isPending || undefined} onClick={() => choose(onRequestDelete)}>
              <Trash2 size={15} aria-hidden="true" /> Delete
            </button>
          </div>
        )}
      </div>
      {/* Keep the live region mounted so that pending text and errors are announced when they appear. */}
      <p id={feedbackId} className={'task-action-feedback' + (statusError ? ' task-action-error' : '')}
        aria-live="polite">{feedback}</p>
    </div>
  );
}
