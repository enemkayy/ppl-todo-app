/** Host command input and feedback once the DSL API is available (DESIGN.md). */

/** @returns {import('react').ReactElement} Console placeholder with no active submission controls. */
export default function DSLConsole() {
  // TODO(Gate 5): Bind Analyze and Execute to useDSL and render server artifacts.
  // Preserve feedback independently of the task-list refresh.
  return (
    <section className="rounded-xl border border-indigo-100 bg-white p-5" aria-labelledby="dsl-title">
      <h2 id="dsl-title" className="font-semibold">TaskLang console</h2>
      <p className="mt-1 text-sm text-slate-600">Command input and analysis are pending.</p>
    </section>
  );
}
