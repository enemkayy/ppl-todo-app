/** Render one-line TaskLang input and revision-scoped server feedback (DESIGN.md). */
import { ChevronDown, CornerDownLeft, Terminal } from 'lucide-react';
import AnalysisViewer from './AnalysisViewer.jsx';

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

/**
 * @param {object} props Console hook bindings and shared task operation status.
 * @returns {import('react').ReactElement} TaskLang input, feedback, and expandable analysis.
 */
export default function DSLConsole({ consoleState, taskOperationPending }) {
  const {
    command, output, pending, detailsOpen, pasteRejected, changeCommand, rejectMultilinePaste, toggleDetails, submit,
  } = consoleState;
  const submissionBlocked = Boolean(pending) || pasteRejected;

  /** Inspect raw clipboard text before the text input removes line breaks. */
  function handlePaste(event) {
    if (/[\r\n]/u.test(event.clipboardData.getData('text/plain'))) {
      event.preventDefault();
      rejectMultilinePaste();
    }
  }

  return (
    <section className="surface console" aria-labelledby="dsl-title">
      <form onSubmit={event => { event.preventDefault(); if (!taskOperationPending) void submit('execute'); }}>
        <h2 id="dsl-title" className="console-title">
          <Terminal size={21} aria-hidden="true" /> TaskLang Console
        </h2>
        <label className="sr-only" htmlFor="tasklang-command">TaskLang command</label>
        <input
          id="tasklang-command"
          className="command-input"
          type="text"
          value={command}
          onChange={event => changeCommand(event.target.value)}
          onPaste={handlePaste}
          placeholder={'add "Study PPL" @high in 3d #school'}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={pasteRejected || undefined}
          aria-describedby={pasteRejected ? 'tasklang-guidance command-feedback' : 'tasklang-guidance'}
        />
        <div className="console-controls">
          <p id="tasklang-guidance" className="command-guidance">
            Try <code>list</code>, <code>show 1</code>, or <code>filter pending @high</code>.
          </p>
          <div className="command-actions">
            <button className="button" type="button" onClick={() => void submit('analyze')} disabled={submissionBlocked}>
              Analyze
            </button>
            <button className="button button-primary" type="submit" disabled={submissionBlocked || taskOperationPending}>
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
