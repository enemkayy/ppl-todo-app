/** Present the server's four pipeline stages and their artifacts (docs/API_SPEC.md). */
import TokenViewer from './TokenViewer.jsx';
import ParseTreeViewer from './ParseTreeViewer.jsx';
import ASTViewer from './ASTViewer.jsx';
import SemanticViewer from './SemanticViewer.jsx';

/** Use the reported stage status verbatim and keep it beside its artifact. */
function Stage({ title, status, children }) {
  return (
    <section className="analysis-stage">
      <h3>{title} <span className={'stage-status stage-' + status}>{status}</span></h3>
      {children}
    </section>
  );
}

/**
 * @param {object} props Server analysis, if available for the current revision.
 * @returns {import('react').ReactElement} Stage statuses and available artifacts.
 */
export default function AnalysisViewer({ analysis }) {
  if (!analysis) return <p className="analysis-empty">Analysis is unavailable for the current command.</p>;
  const { stages, tokens, parseTree, ast, semantic } = analysis;

  return (
    <div className="analysis-stages">
      <Stage title="Tokens" status={stages.lexical}><TokenViewer tokens={tokens} /></Stage>
      <Stage title="Parse Tree" status={stages.syntax}>
        <ParseTreeViewer tree={parseTree} failed={stages.syntax === 'failed'} />
      </Stage>
      <Stage title="Abstract Syntax Tree" status={stages.ast}><ASTViewer ast={ast} /></Stage>
      <Stage title="Semantic Analysis" status={stages.semantic}><SemanticViewer semantic={semantic} /></Stage>
    </div>
  );
}
