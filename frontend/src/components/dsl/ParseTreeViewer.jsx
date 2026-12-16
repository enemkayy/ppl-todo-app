/** Display the serialized parse tree and label syntax recovery (docs/API_SPEC.md). */

/** Render a tree as text and identify it as recovered when syntax failed. */
export default function ParseTreeViewer({ tree, failed }) {
  if (tree === null) return <p className="artifact-unavailable">Parse tree unavailable.</p>;
  return (
    <>
      {failed && <p className="artifact-unavailable">Recovered parse tree from the failed syntax stage.</p>}
      <pre className="analysis-code">{tree}</pre>
    </>
  );
}
