/** Display the raw AST returned by the visitor (docs/DSL_SPEC.md). */

/** Format the server's AST as readable JSON when it is available. */
export default function ASTViewer({ ast }) {
  if (ast === null) return <p className="artifact-unavailable">AST unavailable.</p>;
  return <pre className="analysis-code">{JSON.stringify(ast, null, 2)}</pre>;
}
