/**
 * Create or edit one task in a modal dialog (FORM-01–FORM-05).
 * Layout follows DESIGN.md#page-and-components. Request fields follow docs/API_SPEC.md#task-dto-and-requests.
 */
import { X } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  applyTitleEdit, buildCreateFields, buildEditPatch, createDraft, findTitleHistoryIndex, serverErrorField, titleControlValue, validateDraft,
} from './taskFormFields.js';

const fieldOrder = ['title', 'priority', 'dueDate', 'tags'];
const unexpectedFailure = { code: 'REQUEST_FAILED', message: 'Could not save the task. Try again.' };
const skippedTitleEdit = 'This title edit was skipped to preserve existing line endings. Select the text and try again.';
const titleDragInputTypes = new Set(['deleteByDrag', 'insertFromDrop']);
const blockedTitleDrag = { kind: 'notice', text: 'Title drag-and-drop is unavailable. Use cut and paste to move text.' };

/** Recognize the physical Enter key even if an IME reports a different key value. */
function isEnterKey(event) {
  return event.key === 'Enter' || event.code === 'Enter' || event.code === 'NumpadEnter';
}

/** Return focus to the opener or the list heading if the All reset hid the edited row. */
function restoreFocus(opener) {
  if (!(opener instanceof HTMLElement)) return;
  const target = opener.isConnected ? opener : document.getElementById(opener.id) ?? document.getElementById('tasks-title');
  target?.focus();
}

/** Record the textarea selection before a native edit can move it. */
function titleSelection(input) {
  return { start: input.selectionStart, end: input.selectionEnd };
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
  const [titleEditSkipped, setTitleEditSkipped] = useState(false);
  const [errors, setErrors] = useState({});
  const [validationFeedback, setValidationFeedback] = useState(null);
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
  const titleBeforeInput = useRef(null);
  const titleComposition = useRef(null);
  // Only titles with non-LF separators need raw snapshots alongside native undo and redo.
  const titleHistory = useRef(editing && task.title.includes('\r') ? { titles: [task.title], index: 0 } : null);
  const priorityInput = useRef(null);
  const dueDateInput = useRef(null);
  const tagsInput = useRef(null);
  const submitButton = useRef(null);
  const inputs = { title: titleInput, priority: priorityInput, dueDate: dueDateInput, tags: tagsInput };

  // Open as a modal once, start in the title, and return focus after the parent unmounts the form.
  // The cleanup runs after React removes the dialog, when the rest of the page is no longer inert.
  useEffect(() => {
    const origin = (opener.current ??= document.activeElement);
    if (!dialog.current.open) dialog.current.showModal();
    titleInput.current.focus();
    return () => restoreFocus(origin);
  }, []);

  useLayoutEffect(() => {
    const input = titleInput.current;

    /** Cancel unsupported moves before the browser can delete or insert any title text. */
    function preventTitleDrag(event) {
      event.preventDefault();
      titleBeforeInput.current = null;
      setMessage(blockedTitleDrag);
      setValidationFeedback(null);
    }

    /** Capture native beforeinput metadata, including input types React's onBeforeInput can omit. */
    function captureTitleEdit(event) {
      if (titleDragInputTypes.has(event.inputType)) {
        preventTitleDrag(event);
        return;
      }
      const captured = { event, value: input.value, selection: titleSelection(input) };
      titleBeforeInput.current = captured;
      // Some beforeinput events are canceled or have no corresponding input event.
      setTimeout(() => {
        if (titleBeforeInput.current === captured) titleBeforeInput.current = null;
      }, 0);
    }

    input.addEventListener('dragstart', preventTitleDrag);
    input.addEventListener('drop', preventTitleDrag);
    input.addEventListener('beforeinput', captureTitleEdit);
    return () => {
      input.removeEventListener('dragstart', preventTitleDrag);
      input.removeEventListener('drop', preventTitleDrag);
      input.removeEventListener('beforeinput', captureTitleEdit);
    };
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

  // The field's error and its accessible description are in the DOM before focus moves.
  useLayoutEffect(() => {
    validationFeedback?.target?.focus();
  }, [validationFeedback]);

  /** Present field errors and announce the first one if its field already has focus. */
  function showFieldErrors(found, field) {
    setErrors(found);
    const target = inputs[field].current;
    setValidationFeedback(target === document.activeElement ? { announcement: found[field] } : { target });
  }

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
    setValidationFeedback(null);
    if (message?.kind === 'notice') setMessage(null);
    if (attempted) refreshError(name, next, incomplete);
  }

  /** Apply native title input without guessing which raw line endings an edit touched. */
  function changeTitle(event) {
    const input = event.currentTarget;
    const { value, selectionStart: caret } = input;
    const { inputType, data, isComposing } = event.nativeEvent;
    const before = titleBeforeInput.current;
    titleBeforeInput.current = null;
    if (busy) return;
    if (titleDragInputTypes.has(inputType)) {
      // A non-cancelable browser input still cannot change the raw draft or its history.
      input.value = titleControlValue(draft.title);
      setMessage(blockedTitleDrag);
      setValidationFeedback(null);
      return;
    }

    const history = titleHistory.current;
    const direction = inputType === 'historyUndo' ? -1 : (inputType === 'historyRedo' ? 1 : 0);
    const composition = isComposing || inputType === 'insertCompositionText' || inputType === 'insertFromComposition'
      ? titleComposition.current : null;
    const captured = before && before.event.inputType === inputType && !before.event.defaultPrevented
      && before.value === titleControlValue(draft.title) ? before : null;
    const selection = composition?.selection ?? captured?.selection;
    let updated;

    if (history && direction) {
      const index = findTitleHistoryIndex(history, value, direction);
      updated = index === -1 ? null : history.titles[index];
      if (updated !== null) history.index = index;
    } else {
      // Chromium can report only part of a multiline insertion in input.data.
      updated = applyTitleEdit(composition?.title ?? draft.title, value,
        selection && { ...selection, caret, inputType, data: captured?.event.data ?? data });
      if (history && updated !== null && updated !== draft.title) {
        history.titles.splice(history.index + 1, history.titles.length, updated);
        history.index++;
      }
    }

    if (updated === null) {
      input.value = titleControlValue(draft.title);
      input.setSelectionRange(captured?.selection.start ?? caret, captured?.selection.end ?? caret);
      setTitleEditSkipped(true);
      setValidationFeedback(null);
      return;
    }
    setTitleEditSkipped(false);
    change('title', updated);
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
    if (event.target === titleInput.current) {
      // Every candidate replaces the same original selection, including when an earlier candidate removed a CRLF.
      titleComposition.current = compositionActive.current
        ? { title: draft.title, selection: titleSelection(event.target) }
        : null;
    }
  }

  /** Validate the draft, then send only the approved fields through the shared handler. */
  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current || isSubmitting || compositionActive.current || compositionEnter.current) return;
    const incomplete = dueDateInput.current.validity.badInput;
    const { errors: found, values } = validateDraft(draft, { dueDateIncomplete: incomplete });
    setAttempted(true);
    setDueDateIncomplete(incomplete);
    setMessage(null);
    const firstInvalid = fieldOrder.find(name => found[name]);
    if (firstInvalid) {
      showFieldErrors(found, firstInvalid);
      return;
    }
    setErrors(found);
    setValidationFeedback(null);
    const fields = editing ? buildEditPatch(task, values) : buildCreateFields(values);
    if (Object.keys(fields).length === 0) {
      setMessage({ kind: 'notice', text: 'No changes to save.' });
      return;
    }
    submitting.current = true;
    // Before disabling a focused priority picker, keep keyboard focus inside the form.
    if (document.activeElement === priorityInput.current) submitButton.current.focus();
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
      showFieldErrors({ [field]: error.message }, field);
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
  const announcement = busy
    ? (editing ? 'Saving changes…' : 'Creating task…')
    : (validationFeedback?.announcement ?? (message?.kind === 'notice' ? message.text : (titleEditSkipped ? skippedTitleEdit : '')));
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
          <textarea ref={titleInput} id={fieldId('title')} className="task-form-input" rows={2}
            value={titleControlValue(draft.title)} onInput={changeTitle}
            readOnly={busy} required autoComplete="off"
            aria-invalid={invalid('title')}
            aria-describedby={describedBy('title', true) + (titleEditSkipped ? ' ' + fieldId('title-edit-notice') : '')} />
          <p id={fieldId('title') + '-hint'} className="task-form-hint">Up to 200 characters.</p>
          {titleEditSkipped && <p id={fieldId('title-edit-notice')} className="task-form-message">{skippedTitleEdit}</p>}
          {fieldError('title')}
        </div>
        <div className="task-form-row">
          <div className="task-form-field">
            <label htmlFor={fieldId('priority')}>Priority</label>
            <select ref={priorityInput} id={fieldId('priority')} className="task-form-input" value={draft.priority}
              onChange={event => change('priority', event.target.value)} disabled={busy}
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
          <button ref={submitButton} type="submit" className="button button-primary" aria-disabled={busyControl}
            onPointerDown={() => { compositionEnter.current = false; }}>
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
