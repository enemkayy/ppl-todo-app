/** Summarize the application date and full-collection progress above the console (DASH-01, DASH-02; DESIGN.md). */

// `today` is already a calendar date in the application timezone, so its fields are formatted in UTC to keep that day.
const overviewDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric',
});

/**
 * Render the date, hero heading, and progress of every task, regardless of the active view.
 * @param {object} props Overview data from useTasks.
 * @param {string} props.today Application date as YYYY-MM-DD.
 * @param {{total: number, pending: number, completed: number} | null} props.counts Full-collection counts, or null
 *   before the first successful read.
 * @param {boolean} props.isLoading Whether a collection read is in progress.
 * @returns {import('react').ReactElement} Overview content for the dashboard hero.
 */
export default function TaskOverview({ today, counts, isLoading }) {
  const percent = counts?.total ? Math.round(counts.completed / counts.total * 100) : 0;

  return (
    <>
      <time className="overview-date" dateTime={today}>{overviewDate.format(new Date(today + 'T00:00:00Z'))}</time>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Plan smarter. Do more</h1>
      {counts ? (
        <>
          <p className="overview-summary">
            {counts.pending} {counts.pending === 1 ? 'task' : 'tasks'} remaining · {counts.completed}/{counts.total}{' '}
            completed ({percent}%)
          </p>
          <progress className="overview-progress" value={percent} max="100" aria-label="Completed tasks" />
        </>
      ) : (
        // Unknown counts must not look like a confirmed empty list.
        <p className="overview-summary">{isLoading ? 'Loading progress…' : 'Progress unavailable'}</p>
      )}
    </>
  );
}
