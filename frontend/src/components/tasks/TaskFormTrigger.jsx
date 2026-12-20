/** Open the shared task form in create or edit mode (FORM-01, FORM-03; DESIGN.md#page-and-components). */
import { Pencil, Plus } from 'lucide-react';

/**
 * Render the single New Task control. It sits in the task-list heading until the toolbar's
 * `newTaskControl` slot is integrated, so move this element there instead of rendering another one.
 * @param {object} props Trigger settings.
 * @param {() => void} props.onOpenCreate Open the form in create mode.
 * @param {boolean} [props.disabled] Block opening while a shared task operation is pending.
 * @returns {import('react').ReactElement} New Task button.
 */
export default function TaskFormTrigger({ onOpenCreate, disabled = false }) {
  /** Focus the button first, because Safari does not focus buttons on click and the form returns focus here. */
  function open(event) {
    event.currentTarget.focus();
    onOpenCreate();
  }

  return (
    <button type="button" className="button task-form-trigger" onClick={open} disabled={disabled}>
      <Plus size={16} aria-hidden="true" /> New Task
    </button>
  );
}

/**
 * Render a temporary Edit control for one task until the task action menu provides Edit.
 * Connect the menu's Edit item to the same `onOpenEdit` handler and remove this control in that integration.
 * @param {object} props Trigger settings.
 * @param {{id: number}} props.task Task DTO the form will edit.
 * @param {(task: object) => void} props.onOpenEdit Open the form in edit mode for `task`.
 * @param {boolean} [props.disabled] Block opening while a shared task operation is pending.
 * @returns {import('react').ReactElement} Icon button named with the task ID.
 */
export function TaskEditTrigger({ task, onOpenEdit, disabled = false }) {
  const label = 'Edit task #' + task.id;

  /** Focus the button first so the form can return focus to this row's control. */
  function open(event) {
    event.currentTarget.focus();
    onOpenEdit(task);
  }

  // The stable ID lets the form find this row's control again if the list re-renders it while the form is open.
  return (
    <button type="button" id={'task-edit-' + task.id} className="button task-edit-trigger" aria-label={label}
      title={label} onClick={open} disabled={disabled}>
      <Pencil size={15} aria-hidden="true" />
    </button>
  );
}
