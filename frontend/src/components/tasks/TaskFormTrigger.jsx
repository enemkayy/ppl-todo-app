/**
 * Open the shared task form in create mode (FORM-01; DESIGN.md#page-and-components).
 * Edit opens from the task action menu (ACT-03), which uses the same form handler.
 */
import { Plus } from 'lucide-react';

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
