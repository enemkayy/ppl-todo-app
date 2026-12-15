/** Pending component. Show the raw AST produced by the server visitor. See docs/DSL_SPEC.md#raw-ast-and-normalization. */

/**
 * The viewer will receive the raw AST when that stage completed.
 * @returns {import('react').ReactElement} Initialization placeholder.
 */
export default function ASTViewer() {
  // TODO(Gate 5): Render field values and ordered modifiers without normalizing them in the browser.
  return <p>AST display is pending.</p>;
}
