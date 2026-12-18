/** Render one-line TaskLang input and revision-scoped server feedback (DESIGN.md). */
import { ChevronDown, CornerDownLeft, Terminal } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import AnalysisViewer from './AnalysisViewer.jsx';
import { highlightCommand } from '../../utils/highlightCommand.js';

/** Describe the actual Execute result returned by the server. */
function resultMessage({ command, data }) {
  switch (command) {
    case 'add': return 'Added task #' + data.id + '.';
    case 'edit': return 'Updated task #' + data.id + '.';
    case 'done': return 'Completed task #' + data.id + '.';
    case 'reopen': return 'Reopened task #' + data.id + '.';
    case 'remove': return 'Removed task #' + data.id + '.';
    case 'show': return 'Found task #' + data.id + '.';
    case 'list':
    case 'filter': {
      const count = command === 'list' ? data.length : data.tasks.length;
      return 'Found ' + count + (count === 1 ? ' task.' : ' tasks.');
    }
  }
}

/** Announce action feedback and keep diagnostics in the server's order. */
function CommandFeedback({ output, pending, pasteRejected }) {
  const error = output?.error;
  return (
    <div id="command-feedback" className={'command-feedback' + (error || pasteRejected ? ' command-error' : '')}
      role="status" aria-atomic="true">
      {pasteRejected && <p>Multiline paste was rejected. Edit the command to continue with a single line.</p>}
      {pending && !pasteRejected && <p>{pending === 'analyze' ? 'Analyzing…' : 'Executing…'}</p>}
      {error && (
        <>
          <p><strong>{output.action === 'analyze' ? 'Analyze failed' : 'Execute failed'}</strong>
            {error.stage && <> · <span className="capitalize">{error.stage} stage</span></>}
          </p>
          <p>{error.message}</p>
          {error.diagnostics?.length > 0 && (
            <ol className="diagnostics">
              {error.diagnostics.map(({ line, column, message }, index) => (
                <li key={index}>Line {line}, column {column} — {message}</li>
              ))}
            </ol>
          )}
        </>
      )}
      {output?.result && <p className="command-success">{resultMessage(output.result)}</p>}
      {output?.action === 'analyze' && !error && <p className="command-success">Analysis passed.</p>}
    </div>
  );
}

/** Recognize the physical Enter key even if an IME reports a different key value. */
function isEnterKey(event) {
  return event.key === 'Enter' || event.code === 'Enter' || event.code === 'NumpadEnter';
}

/**
 * @param {object} props Console hook bindings and shared task operation status.
 * @returns {import('react').ReactElement} TaskLang input, feedback, and expandable analysis.
 */
export default function DSLConsole({ consoleState, taskOperationPending }) {
  const {
    command, output, pending, detailsOpen, pasteRejected, changeCommand, rejectMultilinePaste, toggleDetails, submit,
  } = consoleState;
  const submissionBlocked = Boolean(pending) || pasteRejected;
  const [composing, setComposing] = useState(false);
  const compositionActive = useRef(false);
  const compositionEnter = useRef(false);
  const commandInput = useRef(null);
  const highlightText = useRef(null);
  const highlighted = Boolean(command) && !composing;

  /** Follow native caret-driven scrolling before paint, including after controlled edits. */
  function syncHighlightScroll() {
    highlightText.current.style.transform = 'translateX(' + -commandInput.current.scrollLeft + 'px)';
  }

  useLayoutEffect(syncHighlightScroll);

  /** Record composition immediately and keep the overlay readable during edits. */
  function handleComposition(event) {
    const active = event.type === 'compositionstart';
    compositionActive.current = active;
    setComposing(active);
  }

  /** Remember an IME Enter through the browser's implicit submit without cancelling the key. */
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

  /** Release the guard when the candidate confirmation key is released. */
  function handleKeyUp(event) {
    if (isEnterKey(event)) compositionEnter.current = false;
  }

  /** Apply the composition guard even when a submit arrives without a keyboard handler. */
  function handleSubmit(event) {
    event.preventDefault();
    if (!taskOperationPending && !compositionActive.current && !compositionEnter.current) {
      void submit('execute');
    }
  }

  /** Inspect raw clipboard text before the text input removes line breaks. */
  function handlePaste(event) {
    if (/[\r\n]/u.test(event.clipboardData.getData('text/plain'))) {
      event.preventDefault();
      rejectMultilinePaste();
    }
  }

  return (
    <section className="surface console" aria-labelledby="dsl-title">
      <form onKeyDownCapture={handleKeyDown} onKeyUpCapture={handleKeyUp} onSubmit={handleSubmit}>
        <h2 id="dsl-title" className="console-title">
          <Terminal size={21} aria-hidden="true" /> TaskLang Console
        </h2>
        <label className="sr-only" htmlFor="tasklang-command">TaskLang command</label>
        <div className="command-field" data-highlighted={highlighted ? '' : undefined}>
          <input
            ref={commandInput}
            id="tasklang-command"
            className="command-input"
            type="text"
            value={command}
            onChange={event => changeCommand(event.target.value)}
            onPaste={handlePaste}
            onScroll={syncHighlightScroll}
            onCompositionStart={handleComposition}
            onCompositionEnd={handleComposition}
            placeholder="Enter a command..."
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={pasteRejected || undefined}
            aria-describedby={pasteRejected ? 'tasklang-guidance command-feedback' : 'tasklang-guidance'}
          />
          {/* The native input provides the only accessible and interactive copy of the draft. */}
          <div className="command-highlight" aria-hidden="true">
            <span ref={highlightText}>
              {highlighted && highlightCommand(command).map(({ value, category }, index) => (
                category ? <span key={index} className={'command-color-' + category}>{value}</span> : value
              ))}
            </span>
          </div>
        </div>
        <div className="console-controls">
          <p id="tasklang-guidance" className="command-guidance">Press Enter to execute.</p>
          <div className="command-actions">
            <button className="button" type="button" onClick={() => void submit('analyze')} disabled={submissionBlocked}>
              Analyze
            </button>
            <button className="button button-primary" type="submit" disabled={submissionBlocked || taskOperationPending}
              onPointerDown={() => { compositionEnter.current = false; }}>
              Execute <CornerDownLeft size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <CommandFeedback output={output} pending={pending} pasteRejected={pasteRejected} />
      </form>
      <button
        type="button"
        className="disclosure details-toggle"
        aria-expanded={detailsOpen}
        aria-controls="analysis-details"
        onClick={toggleDetails}
      >
        {detailsOpen ? 'Hide Details' : 'Show Details'}
        <ChevronDown size={16} aria-hidden="true" className="disclosure-icon" />
      </button>
      <div id="analysis-details" hidden={!detailsOpen}>
        {detailsOpen && <AnalysisViewer analysis={output?.analysis} />}
      </div>
    </section>
  );
}
