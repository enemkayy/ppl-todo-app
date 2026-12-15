/** Pending console state and REST orchestration hook (DESIGN.md#console-and-analysis). */

/**
 * @returns {object} Proposed console input, analysis, feedback, pending status,
 * and Analyze and Execute actions.
 * @throws {Error} Until console interactions are implemented.
 */
export function useDSL() {
  // TODO(Gate 5): Bind dslApi, discard feedback for stale input revisions, and
  // notify the task view after a successful mutation even if the input changed.
  throw new Error('Console state is pending implementation');
}
