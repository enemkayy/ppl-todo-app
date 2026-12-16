/** Display reported tokens in stream order, including EOF (docs/API_SPEC.md). */

/** Render symbolic types and quoted values so whitespace remains visible. */
export default function TokenViewer({ tokens }) {
  if (!tokens.length) return <p className="artifact-unavailable">Tokens unavailable.</p>;
  return (
    <div className="token-scroll">
      <table className="token-table">
        <thead><tr><th scope="col">Type</th><th scope="col">Value</th></tr></thead>
        <tbody>
          {tokens.map(({ type, value }, index) => (
            <tr key={index}><td>{type}</td><td>{JSON.stringify(value)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
