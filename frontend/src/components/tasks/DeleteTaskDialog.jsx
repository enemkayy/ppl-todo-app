/**
 * Confirm deletion of one task in a modal dialog (ACT-04, ACT-05).
 * Contract and dialog behavior: docs/plans/TEAM_ASSIGNMENT.md#approved-frontend-component-contracts and #dialog-behavior.
 */
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

const unexpectedFailure = 'Could not delete the task. Try again.';

/** Return focus to the control that opened the dialog, or to its replacement if the list re-rendered it. */
function restoreFocus(opener) {
  if (!(opener instanceof HTMLElement)) return;
  const target = opener.isConnected ? opener : (opener.id ? document.getElementById(opener.id) : null);
  target?.focus();
}

/**
 * Ask for confirmation, then delete through the shared handler. Mount it only while a deletion is being confirmed.
 * @param {object} props Dialog settings and callbacks.
 * @param {{id: number, title: string}} props.task Task DTO to delete, captured when the user chose Delete.
 * @param {boolean} props.isDeleting Whether the shared delete mutation for this task is pending.
 * @param {(id: number) => Promise<{ok: boolean, data?: object, error?: {code: string, message: string}}>} props.onConfirm
 *   Shared delete handler. The parent unmounts the dialog when the outcome is ok, even if the list refresh fails.
 * @param {() => void} props.onCancel Close without deleting. The dialog does not call it while a deletion is pending.
 * @returns {import('react').ReactElement} Native modal alert dialog.
 */
export default function DeleteTaskDialog({ task, isDeleting, onConfirm, onCancel }) {
  const id = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const busy = isDeleting || pending;
  const dialog = useRef(null);
  const opener = useRef(null);
  const cancelButton = useRef(null);
  const confirming = useRef(false);

  // Open as a modal once and start on Cancel, the safer choice. Return focus after the parent unmounts the dialog.
  useEffect(() => {
    const origin = (opener.current ??= document.activeElement);
    if (!dialog.current.open) dialog.current.showModal();
    cancelButton.current.focus();
    return () => restoreFocus(origin);
  }, []);

  /** Close on Escape through the same guard as Cancel. */
  const handleEscape = useEffectEvent(event => {
    if (event.key !== 'Escape') return;
    // Take Escape before the dialog's close watcher, which would otherwise close the dialog during a deletion.
    event.preventDefault();
    requestCancel();
  });

  // Listen in the capture phase so that Escape reaches the guard before the dialog acts on it.
  useEffect(() => {
    const listener = event => handleEscape(event);
    document.addEventListener('keydown', listener, true);
    return () => document.removeEventListener('keydown', listener, true);
  }, []);

  /** Close without deleting, unless a deletion is pending. */
  function requestCancel() {
    if (!confirming.current && !isDeleting) onCancel();
  }

  /** Send other close requests, such as a mobile back gesture, through the same guard. */
  function handleCancel(event) {
    event.preventDefault();
    requestCancel();
  }

  /** Stay consistent if the browser closes the dialog by itself. */
  function handleDialogClose() {
    if (confirming.current || isDeleting) dialog.current.showModal();
    else onCancel();
  }

  /** Delete through the shared handler once, and keep the dialog with an error if the deletion fails. */
  async function confirm() {
    if (confirming.current || isDeleting) return;
    confirming.current = true;
    setPending(true);
    setError(null);
    let outcome;
    try {
      outcome = await onConfirm(task.id);
    } catch {
      // The shared handlers report failures as outcomes. Stay usable if a handler throws anyway.
      outcome = null;
    }
    confirming.current = false;
    // On success the parent closes the dialog. Core owns the list refresh and any stale-list feedback.
    if (outcome?.ok) return;
    setPending(false);
    setError(outcome?.error?.message || unexpectedFailure);
  }

  const busyControl = busy || undefined;

  return (
    <dialog ref={dialog} className="delete-task-dialog" role="alertdialog" aria-modal="true"
      aria-labelledby={id + '-heading'} aria-describedby={id + '-target'} aria-busy={busyControl}
      onCancel={handleCancel} onClose={handleDialogClose}>
      <div className="delete-task-body">
        <h2 id={id + '-heading'}>Delete task #{task.id}?</h2>
        <p id={id + '-target'} className="delete-task-target">
          <span className="delete-task-title">{task.title}</span> will be permanently deleted.
        </p>
        {error && <p className="delete-task-error" role="alert">{error}</p>}
        <p className="sr-only" role="status">{busy ? 'Deleting task…' : ''}</p>
        <div className="delete-task-actions">
          <button ref={cancelButton} type="button" className="button" aria-disabled={busyControl} onClick={requestCancel}>
            Cancel
          </button>
          <button type="button" className="button button-danger" aria-disabled={busyControl} onClick={confirm}>
            {busy ? 'Deleting…' : 'Delete Task'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
