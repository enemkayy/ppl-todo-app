/** Present the Todo++ wordmark from DESIGN.md in the page header. */
import { ListTodo } from 'lucide-react';

/** @returns {import('react').ReactElement} Header with project branding. */
export default function Header() {
  // TODO(Gate 5): Add the DSL Guide entry and its disclosure state.
  return (
    <header className="border-b border-indigo-100 bg-white">
      <div className="mx-auto flex max-w-4xl items-center gap-2 px-6 py-4">
        <ListTodo size={22} aria-hidden="true" className="text-accent" />
        <span className="text-lg font-semibold tracking-tight">Todo++</span>
      </div>
    </header>
  );
}
