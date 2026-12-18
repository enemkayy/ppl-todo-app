/** Identify display colors for TaskLang source text (DESIGN.md, docs/DSL_SPEC.md). */

const commands = new Set(['add', 'list', 'show', 'edit', 'done', 'reopen', 'remove', 'filter']);
const priorities = new Set(['@low', '@medium', '@high']);
const statuses = new Set(['pending', 'completed']);
// Keep incomplete or invalid quotes together so their contents never receive keyword colors.
// A complete clear modifier also supplies a display boundary directly after a numeric ID.
const fragments = /"(?:\\[^\r\n]?|[^"\\\r\n])*"?|\d+(?=no[ \t]+(?:due|tags)(?=$|[\s"@#;]))|[@#]?[^\s"@#;]+|[@#;]|\s+/gu;
const closedString = /^"(?:\\["\\]|[^"\\\r\n])*"$/u;
const deadline = /^(?:\d+[dw]|\d{4}-\d{2}-\d{2})$/u;

/** Recognize a complete fragment or the keyword pair of a clear modifier. */
function categoryFor(parts, index) {
  const value = parts[index];
  if (commands.has(value)) return 'command';
  if (closedString.test(value)) return 'string';
  if (priorities.has(value)) return 'priority';
  if (value === 'in' || value === 'due' || deadline.test(value)) return 'deadline';
  if (/^#[A-Za-z][A-Za-z0-9_-]*$/u.test(value)) return 'tag';
  if (statuses.has(value)) return 'status';
  if (/^\d+$/u.test(value)) return 'id';
  if (value === 'no' && /^[ \t]+$/u.test(parts[index + 1] ?? '')) {
    if (parts[index + 2] === 'due') return 'deadline';
    if (parts[index + 2] === 'tags') return 'tag';
  }
  if (value === 'tags' && /^[ \t]+$/u.test(parts[index - 1] ?? '') && parts[index - 2] === 'no') {
    return 'tag';
  }
  return null;
}

/**
 * Split the raw draft into text and optional colors for the visual overlay.
 * @param {string} command Raw input from the native command field.
 * @returns {{value: string, category: string | null}[]} Ordered fragments that reproduce the input exactly.
 */
export function highlightCommand(command) {
  const parts = command.match(fragments) ?? [];
  return parts.map((value, index) => ({ value, category: categoryFor(parts, index) }));
}
