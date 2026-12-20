/**
 * Prepare, validate, and compare task form drafts (FORM-02–FORM-04).
 * Client checks mirror the shared backend rules in docs/API_SPEC.md#task-dto-and-requests
 * so the form can explain problems early. The server stays authoritative.
 */

const titleLimit = 200;
const priorities = ['low', 'medium', 'high'];
const tagBody = /^[A-Za-z][A-Za-z0-9_-]*$/;
const calendarDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const compositionInsertions = new Set(['insertCompositionText', 'insertFromComposition']);
const selectionInsertions = new Set(['insertText', 'insertLineBreak', 'insertParagraph', 'insertFromPaste', 'insertFromPasteAsQuotation']);

// The REST error envelope has no field property, so attribute the shared validator's
// public messages by their subject. Anything else stays a form-level message.
const serverFieldMessages = [
  ['title', /^(Title\b|Task creation requires a title)/],
  ['priority', /^Priority\b/],
  ['dueDate', /^Deadline\b/],
  ['tags', /^(Tags|Each tag)\b/],
];

/**
 * Start a form session from the create defaults or from an existing task.
 * @param {object | null} task Task DTO for an edit session, or null for a create session.
 * @returns {{title: string, priority: string, dueDate: string, tags: string}} Control values. An empty
 * dueDate means no deadline, and tags are space-separated bare bodies.
 */
export function createDraft(task) {
  if (!task) return { title: '', priority: 'medium', dueDate: '', tags: '' };
  return { title: task.title, priority: task.priority, dueDate: task.dueDate ?? '', tags: task.tags.join(' ') };
}

/**
 * Project a stored title to the textarea's native LF line endings.
 * @param {string} title Exact task title or draft.
 * @returns {string} Title as displayed and edited by the textarea.
 */
export function titleControlValue(title) {
  return title.replace(/\r\n?/g, '\n');
}

/**
 * Apply a verified textarea edit while keeping original line endings outside its range.
 * @param {string} title Previous draft with its exact line endings.
 * @param {string} value New textarea value with native LF line endings.
 * @param {{start: number, end: number, caret: number, inputType: string, data?: string | null}} [edit]
 *   Selection before the edit, caret after it, and native input metadata.
 * @returns {string | null} Updated draft, or null if preserving the existing separators cannot be verified.
 */
export function applyTitleEdit(title, value, edit) {
  if (!title.includes('\r')) return value;

  const previous = titleControlValue(title);
  if (previous === value) return title;
  if (!edit) return null;

  let { start, end } = edit;
  const { caret, inputType, data } = edit;
  if (typeof inputType !== 'string') return null;
  const composing = compositionInsertions.has(inputType);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > previous.length) return null;
  if (inputType.startsWith('delete')) {
    const removed = previous.length - value.length;
    if (removed <= 0) return null;
    if (start === end) {
      // Native deletion supplies the final start even for a word, line or Unicode grapheme.
      if (!Number.isInteger(caret) || caret < 0 || caret > start || caret + removed < end) return null;
      if (inputType.endsWith('Backward') && caret + removed !== end) return null;
      if (inputType.endsWith('Forward') && caret !== start) return null;
      start = caret;
      end = caret + removed;
    }
    if (end - start !== removed) return null;
  } else if (!composing && !selectionInsertions.has(inputType)) {
    // Browser-managed replacements can target text outside the selection, even when beforeinput fires.
    return null;
  }

  const replacementEnd = value.length - (previous.length - end);
  if (!composing && caret !== replacementEnd) return null;
  if (replacementEnd < start || !value.startsWith(previous.slice(0, start)) || !value.endsWith(previous.slice(end))) return null;
  const replacement = value.slice(start, replacementEnd);
  if (typeof data === 'string' && titleControlValue(data) !== replacement) return null;

  // Each CRLF pair occupies one textarea offset. Other UTF-16 code units each occupy one.
  const original = title.match(/\r\n|[\s\S]/g);
  const updated = original.slice(0, start).join('') + replacement + original.slice(end).join('');
  return titleControlValue(updated) === value ? updated : null;
}

/**
 * Resolve a native undo or redo against earlier or later raw drafts. The browser can group edits.
 * @param {{titles: string[], index: number}} history Raw drafts in edit order and the active index.
 * @param {string} value Textarea value reported by the browser.
 * @param {-1 | 1} direction Undo or redo direction.
 * @returns {number} Closest matching index, or -1 when absent or when exact separators are ambiguous.
 */
export function findTitleHistoryIndex({ titles, index }, value, direction) {
  let match = -1;
  for (let position = index + direction; position >= 0 && position < titles.length; position += direction) {
    if (titleControlValue(titles[position]) !== value) continue;
    if (match !== -1 && titles[match] !== titles[position]) return -1;
    if (match === -1) match = position;
  }
  if (match !== -1 && titleControlValue(titles[index]) === value && titles[match] !== titles[index]) return -1;
  return match;
}

/**
 * Split tag text into bare tag bodies using the shared normalization rule.
 * Spaces or commas separate tags, and each tag may start with one optional `#`.
 * @param {string} text Tag field text.
 * @returns {{tags: string[], invalid: string[]}} Lowercase, deduplicated tags in first-occurrence order,
 * and the entries that break the tag rule as the user typed them.
 */
export function parseTags(text) {
  const tags = new Set();
  const invalid = new Set();
  for (const entry of text.split(/[\s,]+/u)) {
    if (!entry) continue;
    const body = entry.startsWith('#') ? entry.slice(1) : entry;
    if (tagBody.test(body)) tags.add(body.toLowerCase());
    else invalid.add(entry);
  }
  return { tags: [...tags], invalid: [...invalid] };
}

/** Accept only real Gregorian dates in years 0001–9999, like the shared calendar rule. */
function isCalendarDate(text) {
  if (!calendarDate.test(text)) return false;
  const [year, month, day] = text.split('-').map(Number);
  // setUTCFullYear keeps years 0001–0099 instead of mapping them into the 1900s.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return year !== 0 && date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day;
}

/**
 * Check a draft and normalize its values for a request.
 * @param {{title: string, priority: string, dueDate: string, tags: string}} draft Current control values.
 * @param {{dueDateIncomplete?: boolean}} [options] Set when the date control holds a partial entry,
 * which browsers report as an empty value. It must not silently clear the deadline.
 * @returns {{errors: Partial<Record<'title' | 'priority' | 'dueDate' | 'tags', string>>, values: {title: string,
 * priority: string, dueDate: string | null, tags: string[]}}} Field errors, empty when valid, and the
 * trimmed title, deadline or null, and normalized tags.
 */
export function validateDraft(draft, { dueDateIncomplete = false } = {}) {
  const errors = {};
  const title = draft.title.trim();
  // The shared rule counts Unicode code points, so an emoji counts once.
  const length = [...title].length;
  if (length === 0) errors.title = 'Enter a title.';
  else if (length > titleLimit) {
    errors.title = 'Shorten the title to ' + titleLimit + ' characters or fewer. It has ' + length + '.';
  }

  if (!priorities.includes(draft.priority)) errors.priority = 'Choose low, medium, or high priority.';

  if (dueDateIncomplete) errors.dueDate = 'Enter a complete date or clear the deadline.';
  else if (draft.dueDate && !isCalendarDate(draft.dueDate)) {
    errors.dueDate = 'Enter a real calendar date from year 0001 to 9999.';
  }

  const { tags, invalid } = parseTags(draft.tags);
  if (invalid.length) {
    errors.tags = 'Start each tag with a letter and use only letters, digits, underscores, or hyphens. Check: '
      + invalid.join(', ') + '.';
  }

  return { errors, values: { title, priority: draft.priority, dueDate: draft.dueDate || null, tags } };
}

/**
 * Build the approved create body from validated values.
 * The server assigns the ID, status, and timestamps, so the body never carries them.
 * @param {{title: string, priority: string, dueDate: string | null, tags: string[]}} values Normalized values.
 * @returns {{title: string, priority: string, dueDate?: string, tags?: string[]}} Title and the selected
 * priority, plus a deadline and tags only when supplied.
 */
export function buildCreateFields({ title, priority, dueDate, tags }) {
  return { title, priority, ...(dueDate !== null && { dueDate }), ...(tags.length > 0 && { tags }) };
}

/** Compare tag lists in order, because a supplied list replaces the stored order. */
function sameTags(next, current) {
  return next.length === current.length && next.every((tag, index) => tag === current[index]);
}

/**
 * Build a patch with only the editable fields that differ from the task the session started from.
 * Omitted fields keep their stored values on the server.
 * @param {object} task Task DTO shown when the edit session opened.
 * @param {{title: string, priority: string, dueDate: string | null, tags: string[]}} values Normalized values.
 * @returns {object} Changed fields, using `dueDate: null` and `tags: []` to clear. Empty when nothing changed.
 */
export function buildEditPatch(task, values) {
  const patch = {};
  if (values.title !== task.title) patch.title = values.title;
  if (values.priority !== task.priority) patch.priority = values.priority;
  if (values.dueDate !== (task.dueDate ?? null)) patch.dueDate = values.dueDate;
  if (!sameTags(values.tags, task.tags)) patch.tags = values.tags;
  return patch;
}

/**
 * Identify the form field a rejected request refers to, when the server's safe message names one.
 * @param {{code: string, message: string} | null | undefined} error Approved mutation error.
 * @returns {'title' | 'priority' | 'dueDate' | 'tags' | null} Field for an identifiable validation
 * failure, or null to show the message at form level.
 */
export function serverErrorField(error) {
  if (error?.code !== 'INVALID_REQUEST' || typeof error.message !== 'string') return null;
  return serverFieldMessages.find(([, pattern]) => pattern.test(error.message))?.[0] ?? null;
}
