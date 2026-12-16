/** Display the local page range and navigation for one task group (DESIGN.md). */

/** Keep the first, last, and nearby pages available within seven positions. */
function pageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, 'right-gap', total];
  if (current >= total - 3) return [1, 'left-gap', total - 4, total - 3, total - 2, total - 1, total];
  return [1, 'left-gap', current - 1, current, current + 1, 'right-gap', total];
}

/**
 * @param {object} props Group name, computed page range, and local page callback.
 * @returns {import('react').ReactElement} Matching range and accessible controls for multiple pages.
 */
export default function TaskPagination({ label, group, onPageChange }) {
  const { page, pageCount, first, last, count } = group;
  return (
    <div className="task-pagination">
      <p>Showing {first}–{last} of {count} {count === 1 ? 'task' : 'tasks'}</p>
      {pageCount > 1 && (
        <nav aria-label={label + ' task pages'} className="page-buttons">
          <button
            type="button"
            aria-label={'Previous ' + label.toLowerCase() + ' page'}
            disabled={page === 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </button>
          {pageNumbers(page, pageCount).map(number => typeof number === 'number' ? (
            <button
              key={number}
              type="button"
              aria-label={label + ' page ' + number}
              aria-current={number === page ? 'page' : undefined}
              onClick={() => onPageChange(number)}
            >
              {number}
            </button>
          ) : <span key={number} aria-hidden="true">…</span>)}
          <button
            type="button"
            aria-label={'Next ' + label.toLowerCase() + ' page'}
            disabled={page === pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
