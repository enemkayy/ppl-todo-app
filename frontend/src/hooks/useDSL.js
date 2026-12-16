/** Coordinate command input, analysis, and revision-scoped feedback (DESIGN.md). */
import { useRef, useState } from 'react';
import { dslApi } from '../api/dslApi.js';
import { readApiError } from '../api/apiError.js';

/**
 * Submit raw input and expose feedback for the currently displayed revision.
 * @param {object} options Task-view bindings from DashboardPage.
 * @param {Function} options.executeWithTasks Run Execute and apply its shared task effects.
 * @returns {object} Console value, status, artifacts, disclosure, and UI callbacks.
 */
export function useDSL({ executeWithTasks }) {
  const [command, setCommand] = useState('');
  const [output, setOutput] = useState(null);
  const [pending, setPending] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pasteRejected, setPasteRejected] = useState(false);
  const input = useRef({ command: '', revision: 0, pasteRejected: false });
  const submitting = useRef(false);

  /** Change input intent synchronously so stale responses and immediate submissions see it. */
  function reviseInput(next, rejected) {
    input.current = { command: next, revision: input.current.revision + 1, pasteRejected: rejected };
    setCommand(next);
    setPasteRejected(rejected);
    setOutput(null);
  }

  /** Clear old output and any paste rejection when the command is edited. */
  function changeCommand(next) {
    reviseInput(next, false);
  }

  /** Keep the previous text visible and block submissions until it is edited. */
  function rejectMultilinePaste() {
    reviseInput(input.current.command, true);
  }

  /** Toggle the console's own details panel. */
  function toggleDetails() {
    setDetailsOpen(open => !open);
  }

  /** Submit one operation and publish only output that still belongs to this input revision. */
  async function submit(action) {
    if (submitting.current || input.current.pasteRejected) return;
    submitting.current = true;
    const submitted = input.current;

    /** Compare revisions so retyping the original text never resurrects its response. */
    function isCurrentInput() {
      return input.current.revision === submitted.revision;
    }

    setPending(action);
    setOutput(null);
    if (action === 'analyze') setDetailsOpen(true);
    try {
      if (action === 'analyze') {
        const { data: { data } } = await dslApi.analyze(submitted.command);
        if (isCurrentInput()) setOutput({ action, ...data });
      } else {
        const outcome = await executeWithTasks(() => dslApi.execute(submitted.command), isCurrentInput);
        if (isCurrentInput()) {
          setOutput(outcome.ok
            ? { action, ...outcome.data }
            : { action, error: outcome.error, analysis: outcome.analysis });
        }
      }
    } catch (failure) {
      if (isCurrentInput()) {
        setOutput({ action, ...readApiError(failure, 'Could not reach TaskLang. Check the connection and try again.') });
      }
    } finally {
      submitting.current = false;
      setPending(null);
    }
  }

  return { command, output, pending, detailsOpen, pasteRejected, changeCommand, rejectMultilinePaste, toggleDetails, submit };
}
