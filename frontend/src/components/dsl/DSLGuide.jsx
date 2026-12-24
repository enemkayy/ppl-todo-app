/** Explain TaskLang commands, values, and analysis stages in a modal reference (DASH-05; docs/DSL_SPEC.md). */
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

const commands = [
  ['add "Study PPL" @high in 3d #school #ppl',
    'Create a task. The title is required; priority, deadline, and tags are optional and follow in any order.'],
  ['list', 'Show all tasks.'],
  ['show 1', 'Show one task by its ID.'],
  ['edit 1 "New title" @low in 1w #school',
    'Change only the fields you write. Put the task ID immediately after edit, then give at least one change. '
      + 'The changes can appear in any order.'],
  ['done 1', 'Mark a task as completed.'],
  ['reopen 1', 'Set a task back to pending.'],
  ['remove 1', 'Delete one task.'],
  ['filter pending @high', 'Show tasks matching a status, a priority, or both, in either order.'],
];

/**
 * Render the guide as a native modal dialog with a contained tab sequence and Escape to close.
 * @param {object} props Visibility owned by the header.
 * @param {boolean} props.open Whether the guide is shown.
 * @param {() => void} props.onClose Called after the dialog closes by any route.
 * @returns {import('react').ReactElement} TaskLang guide.
 */
export default function DSLGuide({ open, onClose }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    else if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  /** Keep Tab and Shift+Tab on the guide's single interactive control. */
  function keepTabInsideGuide(event) {
    if (event.key !== 'Tab') return;
    // The native dialog makes the page inert, but sequential focus can still reach the browser chrome.
    event.preventDefault();
    closeButton.current.focus({ preventScroll: true });
  }

  return (
    <dialog ref={dialog} className="guide-dialog" aria-labelledby="guide-title" onClose={onClose}
      onKeyDown={keepTabInsideGuide}>
      <div className="guide-header">
        <h2 id="guide-title">DSL Guide</h2>
        <button ref={closeButton} type="button" className="button guide-close" aria-label="Close guide" title="Close guide"
          onClick={() => dialog.current.close()}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="guide-body">
        <p>Type one TaskLang command on one line in the console.</p>

        <h3>Commands</h3>
        <dl className="guide-commands">
          {commands.map(([example, description]) => (
            <div key={example}>
              <dt><code>{example}</code></dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>

        <h3>Values and modifiers</h3>
        <ul>
          <li>
            <strong>Title:</strong> text in double quotes, 1–200 Unicode code points after trimming. Write{' '}
            <code>\&quot;</code> for a quote and <code>\\</code> for a backslash.
          </li>
          <li>
            <strong>Priority:</strong> <code>@low</code>, <code>@medium</code>, or <code>@high</code>. New tasks default
            to medium.
          </li>
          <li>
            <strong>Tags:</strong> after <code>#</code>, start with an ASCII letter (A–Z or a–z). Then use ASCII
            letters, digits, <code>_</code>, or <code>-</code>, as in <code>#school</code>. Tags are saved in lowercase
            without duplicates. On <code>edit</code>, the tags you write replace all old tags.
          </li>
          <li><strong>Status:</strong> <code>pending</code> or <code>completed</code>, used by <code>filter</code>.</li>
          <li>
            <strong>Relative deadline:</strong> <code>in 3d</code> or <code>in 1w</code>, a positive whole number of
            days or weeks, at most 36,500 days, counted from today in Asia/Ho_Chi_Minh.
          </li>
          <li>
            <strong>Absolute deadline:</strong> <code>due 2027-01-20</code>, a valid Gregorian date in YYYY-MM-DD
            format with a year from 0001 to 9999. Past dates are allowed.
          </li>
          <li>
            <strong>Clearing with edit:</strong> <code>no due</code> removes the deadline and <code>no tags</code>{' '}
            removes every tag.
          </li>
          <li>
            <strong>Task ID:</strong> use the number on an existing task card. IDs must be positive safe JavaScript integers.
          </li>
        </ul>

        <h3>Restrictions</h3>
        <ul>
          <li>Keywords are lowercase and case-sensitive.</li>
          <li>Line breaks are not allowed, and semicolons are only allowed inside a quoted title.</li>
          <li>Use at most one priority, one deadline, and one new title in a command.</li>
          <li>
            Do not mix a deadline with <code>no due</code>, or tags with <code>no tags</code>. Write each of the two
            clearing words once at most.
          </li>
          <li><code>filter</code> takes at most one status and one priority, and a task must match both.</li>
          <li>There are no variables, loops, expressions, batches, AND/OR keywords, or bulk deletion.</li>
        </ul>

        <h3>How a command is processed</h3>
        <ol>
          <li>
            <strong>Lexical analysis</strong> splits the text into tokens such as keywords, strings, and numbers.
          </li>
          <li>
            <strong>Syntax analysis</strong> checks the token order against the grammar and builds the parse tree.
          </li>
          <li>
            <strong>AST generation</strong> turns the parse tree into a smaller abstract syntax tree that keeps what you
            wrote, such as <code>in 3d</code>.
          </li>
          <li>
            <strong>Semantic analysis</strong> checks the meaning: title, priority, dates, duplicates, and whether the
            task ID exists. It then turns a relative deadline into a date.
          </li>
        </ol>
        <p>A failed stage skips the stages after it. Use Show Details in the console to inspect each one.</p>

        <h3>Analyze and Execute</h3>
        <p><strong>Analyze</strong> runs the four stages and never changes your tasks.</p>
        <p>
          <strong>Execute</strong> (or Enter) runs the four stages again against the current data. Only when all of them
          pass does the interpreter carry out the command through the Task Service, which the task form also uses.
        </p>
      </div>
    </dialog>
  );
}
