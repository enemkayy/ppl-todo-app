/** Pending component. Show the semantic result and validation diagnostics. See docs/API_SPEC.md. */

/**
 * The viewer will receive stage status and any semantic result.
 * @returns {import('react').ReactElement} Initialization placeholder.
 */
export default function SemanticViewer() {
  // TODO(Gate 5): Display semantic error codes and distinguish a skipped or interrupted stage.
  return <p>Semantic results are pending.</p>;
}
