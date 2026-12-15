/** Render the selected task or the visible task groups (DESIGN.md). */

/** @returns {import('react').ReactElement} List placeholder until task reads are available. */
export default function TaskList() {
  // TODO(Gate 5): Group the supplied visible tasks by status and distinguish
  // loading, request failure, empty collection, and empty filtered view.
  return (
    <section className="rounded-xl border border-indigo-100 bg-white p-5" aria-labelledby="tasks-title">
      <h2 id="tasks-title" className="font-semibold">My Tasks</h2>
      <p className="mt-1 text-sm text-slate-600">Task loading and editing are pending.</p>
    </section>
  );
}
