/** Present Todo++ branding and the DSL Guide entry point (DESIGN.md). */
import { useRef, useState } from 'react';
import DSLGuide from '../dsl/DSLGuide.jsx';

/** @returns {import('react').ReactElement} Header with the logo, wordmark, and DSL Guide. */
export default function Header() {
  const [guideOpen, setGuideOpen] = useState(false);
  const guideTrigger = useRef(null);

  /** Close the guide and return focus to the control that opened it. */
  function closeGuide() {
    setGuideOpen(false);
    guideTrigger.current.focus();
  }

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <span className="wordmark">
          <img src={import.meta.env.BASE_URL + 'branding/logo.webp'} width="28" height="28" alt="" /> Todo++
        </span>
        <button ref={guideTrigger} type="button" className="guide-trigger" aria-haspopup="dialog"
          onClick={() => setGuideOpen(true)}>
          DSL Guide
        </button>
      </div>
      {/* Mounted only while open, like the task dialogs, so the page holds one dialog at a time. */}
      {guideOpen && <DSLGuide open onClose={closeGuide} />}
    </header>
  );
}
