/** Display the task overview described in DESIGN.md. */

/** @returns {import('react').ReactElement} Overview heading for the initialization shell. */
export default function TaskOverview() {
  // TODO(Gate 5): Receive the full collection and show its counts and progress
  // beside the current date in the configured application timezone.
  return <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Make today productive.</h1>;
}
