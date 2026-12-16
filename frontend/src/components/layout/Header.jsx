/** Present the Todo++ wordmark from DESIGN.md in the page header. */
import { Check } from 'lucide-react';

/** @returns {import('react').ReactElement} Header with branding and a link to command examples. */
export default function Header() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <span className="wordmark"><Check size={22} aria-hidden="true" /> Todo++</span>
        <a href="#tasklang-guidance">Command help</a>
      </div>
    </header>
  );
}
