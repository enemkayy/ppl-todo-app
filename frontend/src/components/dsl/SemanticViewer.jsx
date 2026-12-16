/** Display semantic validity and ordered rule errors (docs/API_SPEC.md). */

/** Render the semantic result when the stage produced one. */
export default function SemanticViewer({ semantic }) {
  if (semantic === null) return <p className="artifact-unavailable">Semantic result unavailable.</p>;
  if (semantic.valid) return <p className="semantic-valid">Semantic validation passed.</p>;

  return (
    <ol className="diagnostics semantic-errors">
      {semantic.errors.map(({ code, message }, index) => (
        <li key={index}><code>{code}</code> {message}</li>
      ))}
    </ol>
  );
}
