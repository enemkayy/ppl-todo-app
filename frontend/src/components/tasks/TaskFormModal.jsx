/**
 * Create or edit one task in a modal dialog (FORM-01–FORM-05).
 * Layout follows DESIGN.md#page-and-components. Request fields follow docs/API_SPEC.md#task-dto-and-requests.
 */
import { X } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { buildCreateFields, buildEditPatch, createDraft, serverErrorField, validateDraft } from './taskFormFields.js';

const fieldOrder = ['title', 'priority', 'dueDate', 'tags'];
const unexpectedFailure = { code: 'REQUEST_FAILED', message: 'Could not save the task. Try again.' };

/** Recognize the physical Enter key even if an IME reports a different key value. */
function isEnterKey(event) {
  return event.key === 'Enter' || event.code === 'Enter' || event.code === 'NumpadEnter';
}

/** Return focus to the control that opened the form, or to its replacement if the list re-rendered it. */
function restoreFocus(opener) {
  if (!(opener instanceof HTMLElement)) return;
  const target = opener.isConnected ? opener : (opener.id ? document.getElementById(opener.id) : null);
  target?.focus();
}

/**
 * Collect one create or edit session and submit it through the shared task mutation handler.
 * Mount a new instance (for example with a new `key`) for each session, because the draft is local.
 * @param {object} props Form session settings and callbacks.
 * @param {'create' | 'edit'} props.mode Create a task, or edit `task`.
 * @param {object | null} [props.task] Task DTO to edit. Ignored in create mode.
 * @param {boolean} props.isSubmitting Whether this session's shared mutation is pending.
 * @param {(fields: object) => Promise<{ok: boolean, data?: object, error?: {code: string, message: string}}>} props.onSubmit
 *   Send a validated create body or a nonempty edit patch. The parent closes the form when the outcome is ok.
 * @param {() => void} props.onClose Close the form without saving. The form does not call it while a save is pending.
 * @returns {import('react').ReactElement} Native modal dialog containing the task form.
 */
export default function TaskFormModal({ mode, task, isSubmitting, onSubmit, onClose }) {
  const editing = mode === 'edit';
  const id = useId();
  const [draft, setDraft] = useState(() => createDraft(editing ? task : null));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const [dueDateIncomplete, setDueDateIncomplete] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = isSubmitting || pending;
  const dialog = useRef(null);
  const opener = useRef(null);
  const submitting = useRef(false);
  const compositionActive = useRef(false);
  const compositionEnter = useRef(false);
  const titleInput = useRef(null);
  const priorityInput = useRef(null);
  const dueDateInput = useRef(null);
  const tagsInput = useRef(null);
  const inputs = { title: titleInput, priority: priorityInput, dueDate: dueDateInput, tags: tagsInput };

  // Open as a modal once, start in the title, and return focus after the parent unmounts the form.
  // The cleanup runs after React removes the dialog, when the rest of the page is no longer inert.
  useEffect(() => {
    const origin = (opener.current ??= document.activeElement);
    if (!dialog.current.open) dialog.current.showModal();
    titleInput.current.focus();
    return () => restoreFocus(origin);
  }, []);

  /** Close on Escape through the same guard as Cancel, except while an IME is composing. */
  const handleEscape = useEffectEvent(event => {
    if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return;
    // Take Escape before the dialog's close watcher, which would otherwise close the form during a save.
    event.preventDefault();
    requestClose();
  });

  // Listen in the capture phase so that Escape reaches the guard before the dialog acts on it.
  useEffect(() => {
    const listener = event => handleEscape(event);
    document.addEventListener('keydown', listener, true);
    return () => document.removeEventListener('keydown', listener, true);
  }, []);

  /** Close without saving, unless a save is pending. */
  function requestClose() {
    if (!submitting.current && !isSubmitting) onClose();
  }

  /** Send other close requests, such as a mobile back gesture, through the same guard. */
  function handleCancel(event) {
    event.preventDefault();
    if (!compositionActive.current) requestClose();
  }

  /** Stay consistent if the browser closes the dialog by itself. */
  function handleDialogClose() {
    if (submitting.current || isSubmitting) dialog.current.showModal();
    else onClose();
  }

  /** Recheck one field after a submit attempt and keep the other fields' messages. */
  function refreshError(name, values, incomplete) {
    const error = validateDraft(values, { dueDateIncomplete: incomplete }).errors[name];
    setErrors(current => {
      const next = { ...current };
      if (error) next[name] = error;
      else delete next[name];
      return next;
    });
  }

  /** Update one field while the form is editable. */
  function change(name, value, incomplete = dueDateIncomplete) {
    if (busy) return;
    const next = { ...draft, [name]: value };
    setDraft(next);
    if (message?.kind === 'notice') setMessage(null);
    if (attempted) refreshError(name, next, incomplete);
  }

  /** Apply a complete date, or an emptied one, from the native date input. */
  function changeDueDate(event) {
    // Browsers report a partly typed date as an empty value with validity.badInput, so read the input itself.
    const { value, validity } = event.currentTarget;
    setDueDateIncomplete(validity.badInput);
    change('dueDate', value, validity.badInput);
  }

  /** Notice a partly typed date, which fires no change event, while typing and on leaving the field. */
  function checkDueDate(event) {
    const { badInput } = event.currentTarget.validity;
    setDueDateIncomplete(badInput);
    if (attempted && event.type === 'blur') refreshError('dueDate', draft, badInput);
  }

  /** Clear a complete or partly typed deadline and keep focus in the date field. */
  function clearDueDate() {
    if (busy) return;
    // Reset the native value as well, because React state does not hold a partial entry.
    dueDateInput.current.value = '';
    setDueDateIncomplete(false);
    change('dueDate', '', false);
    dueDateInput.current.focus();
  }

  /** Remember an Enter that confirms an IME candidate so that implicit submission ignores it. */
  function handleKeyDown(event) {
    if (isEnterKey(event)) {
      const { isComposing, keyCode, repeat } = event.nativeEvent;
      // Some IMEs finish composition before dispatching Enter and still report key code 229.
      compositionEnter.current = compositionActive.current || isComposing || keyCode === 229
        || (repeat && compositionEnter.current);
    } else if (event.key === ' ' && event.target.type === 'submit') {
      compositionEnter.current = false;
    }
  }

  /** Release the IME guard when the confirming key is released. */
  function handleKeyUp(event) {
    if (isEnterKey(event)) compositionEnter.current = false;
  }

  /** Record composition as soon as it starts or ends. */
  function handleComposition(event) {
    compositionActive.current = event.type === 'compositionstart';
  }

  /** Validate the draft, then send only the approved fields through the shared handler. */
  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current || isSubmitting || compositionActive.current || compositionEnter.current) return;
    const incomplete = dueDateInput.current.validity.badInput;
    const { errors: found, values } = validateDraft(draft, { dueDateIncomplete: incomplete });
    setAttempted(true);
    setDueDateIncomplete(incomplete);
    setErrors(found);
    setMessage(null);
    const firstInvalid = fieldOrder.find(name => found[name]);
    if (firstInvalid) {
      inputs[firstInvalid].current.focus();
      return;
    }
    const fields = editing ? buildEditPatch(task, values) : buildCreateFields(values);
    if (Object.keys(fields).length === 0) {
      setMessage({ kind: 'notice', text: 'No changes to save.' });
      return;
    }
    submitting.current = true;
    setPending(true);
    let outcome;
    try {
      outcome = await onSubmit(fields);
    } catch {
      // The shared handlers report failures as outcomes. Keep the draft usable if a handler throws anyway.
      outcome = { ok: false, error: unexpectedFailure };
    }
    submitting.current = false;
    // On success the parent closes the form. Core owns the list refresh and any stale-list feedback.
    if (outcome?.ok) return;
    setPending(false);
    const error = outcome?.error?.message ? outcome.error : unexpectedFailure;
    const field = serverErrorField(error);
    if (field) {
      setErrors({ [field]: error.message });
      inputs[field].current.focus();
    } else {
      setMessage({ kind: 'error', text: error.message });
    }
  }

  /** Build the element ID of one part of this form. */
  const fieldId = name => id + '-' + name;
  /** Link a field to its hint and its current error. */
  const describedBy = (name, hasHint) => [hasHint && fieldId(name) + '-hint', errors[name] && fieldId(name) + '-error']
    .filter(Boolean).join(' ') || undefined;
  /** Render a field's current error, if any. */
  const fieldError = name => errors[name] && <p id={fieldId(name) + '-error'} className="field-error">{errors[name]}</p>;
  /** Expose a field's error state to assistive technology. */
  const invalid = name => (errors[name] ? true : undefined);
  const busyControl = busy || undefined;
  const announcement = busy ? (editing ? 'Saving changes…' : 'Creating task…') : (message?.kind === 'notice' ? message.text : '');
  const submitLabel = editing ? (busy ? 'Saving…' : 'Save Changes') : (busy ? 'Creating…' : 'Create Task');

  return (
    <dialog ref={dialog} className="task-form-dialog" aria-labelledby={fieldId('heading')} onCancel={handleCancel}
      onClose={handleDialogClose}>
      <form className="task-form" noValidate data-busy={busyControl} onSubmit={handleSubmit}
        onKeyDownCapture={handleKeyDown} onKeyUpCapture={handleKeyUp}
        onCompositionStart={handleComposition} onCompositionEnd={handleComposition}>
        <div className="task-form-header">
          <h2 id={fieldId('heading')}>{editing ? 'Edit Task #' + task.id : 'New Task'}</h2>
          <button type="button" className="button task-form-close" aria-label="Close" aria-disabled={busyControl}
            onClick={requestClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="task-form-field">
          <label htmlFor={fieldId('title')}>Title</label>
          <input ref={titleInput} id={fieldId('title')} className="task-form-input" type="text" value={draft.title}
            onChange={event => change('title', event.target.value)} readOnly={busy} required autoComplete="off"
            aria-invalid={invalid('title')} aria-describedby={describedBy('title', true)} />
          <p id={fieldId('title') + '-hint'} className="task-form-hint">Up to 200 characters.</p>
          {fieldError('title')}
        </div>
        <div className="task-form-row">
          <div className="task-form-field">
            <label htmlFor={fieldId('priority')}>Priority</label>
            {/* A select has no read-only state, so a pending save ignores changes instead of disabling it. */}
            <select ref={priorityInput} id={fieldId('priority')} className="task-form-input" value={draft.priority}
              onChange={event => change('priority', event.target.value)} aria-disabled={busyControl}
              aria-invalid={invalid('priority')} aria-describedby={describedBy('priority', false)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            {fieldError('priority')}
          </div>
          <div className="task-form-field">
            <label htmlFor={fieldId('dueDate')}>Deadline</label>
            <input ref={dueDateInput} id={fieldId('dueDate')} className="task-form-input" type="date" min="0001-01-01"
              max="9999-12-31" value={draft.dueDate} onChange={changeDueDate} onKeyUp={checkDueDate} onBlur={checkDueDate}
              readOnly={busy} aria-invalid={invalid('dueDate')} aria-describedby={describedBy('dueDate', true)} />
            <div className="task-form-hint-row">
              <p id={fieldId('dueDate') + '-hint'} className="task-form-hint">Optional.</p>
              {(draft.dueDate !== '' || dueDateIncomplete) && (
                <button type="button" className="task-form-text-button" aria-disabled={busyControl} onClick={clearDueDate}>
                  Clear deadline
                </button>
              )}
            </div>
            {fieldError('dueDate')}
          </div>
        </div>
        <div className="task-form-field">
          <label htmlFor={fieldId('tags')}>Tags</label>
          <input ref={tagsInput} id={fieldId('tags')} className="task-form-input" type="text" value={draft.tags}
            onChange={event => change('tags', event.target.value)} readOnly={busy} autoComplete="off"
            autoCapitalize="none" spellCheck={false} aria-invalid={invalid('tags')}
            aria-describedby={describedBy('tags', true)} />
          <p id={fieldId('tags') + '-hint'} className="task-form-hint">Optional. Separate tags with spaces or commas.</p>
          {fieldError('tags')}
        </div>
        {message && (
          <p className={'task-form-message' + (message.kind === 'error' ? ' task-form-message-error' : '')}
            role={message.kind === 'error' ? 'alert' : undefined}>
            {message.text}
          </p>
        )}
        <p className="sr-only" role="status">{announcement}</p>
        <div className="task-form-actions">
          <button type="button" className="button" aria-disabled={busyControl} onClick={requestClose}>Cancel</button>
          <button type="submit" className="button button-primary" aria-disabled={busyControl}
            onPointerDown={() => { compositionEnter.current = false; }}>
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
