/** Present Todo++ branding and temporary Command Help (DESIGN.md). */

/** @returns {import('react').ReactElement} Header with the logo, wordmark, and examples disclosure. */
export default function Header() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <span className="wordmark">
          <img src={import.meta.env.BASE_URL + 'branding/logo.webp'} width="28" height="28" alt="" /> Todo++
        </span>
        {/* Replace this disclosure when the full DSL Guide is wired into the header. */}
        <details className="command-help">
          <summary>Command help</summary>
          <p className="surface">Try <code>list</code>, <code>show 1</code>, or <code>filter pending @high</code>.</p>
        </details>
      </div>
    </header>
  );
}
