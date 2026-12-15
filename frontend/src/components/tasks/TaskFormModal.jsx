/** Pending component. Collect create or edit input in one modal. See DESIGN.md#task-view-and-feedback, docs/API_SPEC.md. */

/**
 * The modal will receive initial fields, validation errors, and submit and cancel callbacks.
 * @returns {import('react').ReactElement} Initialization placeholder.
 */
export default function TaskFormModal() {
  // TODO(Gate 5): Preserve input after validation failure and submit only intended changes on edit.
  return <p>Task form is pending.</p>;
}
