# GUI task actions verification

Implementation checks for ACT-01 through ACT-06 on `feat/gui-task-actions`, based on `86f36b3fdc1a77be91fccddce64b132bf9d43ecc` (the PR #14 merge). Independent review, publication, and owner acceptance are pending. [Roadmap](../../../TASKS.md#milestones-and-owners) · [Task inventory](../../plans/TEAM_ASSIGNMENT.md#task-inventory) · [Approved contracts](../../plans/TEAM_ASSIGNMENT.md#approved-frontend-component-contracts)

## Delivered behavior

- **ACT-01 and ACT-02.** Each task row has one status control in the place of the former decorative indicator. It is a `role="checkbox"` button named **Complete task #N**, and `aria-checked` comes only from the task DTO. Activating it sends `PATCH /api/tasks/:id` with only `{status}` through the shared `setTaskStatus` handler. Pending tasks complete and completed tasks reopen. The control keeps the outlined pending circle, the filled emerald completed circle with a white check, and the 19 px footprint.
- **ACT-03.** An ellipsis menu button, named **Actions for task #N**, follows the priority column. It opens a `role="menu"` with **Edit** and **Delete**. Arrow keys, Home, End, Escape, Tab, outside clicks, and focus leaving the row close or navigate the menu as the menu button pattern describes. Escape and item activation return focus to the menu button. Edit calls the existing `openTaskForm('edit', task)` handler, so the accepted `TaskFormModal` opens unchanged. The temporary standalone Edit control (`TaskEditTrigger`) is removed, and each row now exposes exactly one Edit action. `TaskCardActions` renders Edit only when the optional `onEdit` is supplied.
- **ACT-04.** Delete opens a native modal `alertdialog` titled **Delete task #N?** that names the task title. Focus starts on Cancel. Cancel, Escape, and other close requests write nothing. While deletion is pending, the dialog blocks repeated confirmation, Cancel, Escape, and browser close requests. Success closes the dialog even if the following refresh fails. Failure keeps the dialog open with the safe server message. Focus returns to the menu button while that row is still rendered.
- **ACT-05.** The toggle shows **Completing task…** or **Reopening task…** in a polite live region below the description, with `aria-busy`. A failed change shows the safe outcome message there as an alert, linked by `aria-describedby`. Any shared operation, including a pending TaskLang command, marks every toggle and menu button `aria-disabled`, which blocks activation and keeps them in the tab order. After a successful action, the row may leave the list when core rereads it. Focus then moves to the task's toggle if it is still visible, to the Completed header for a newly completed task, or to the **My Tasks** heading. A stale-list read leaves focus alone until the read-only retry succeeds.
- **ACT-06.** The checks below cover the real application and component contract fixtures.

Core still owns mutation resets, refresh, error separation, shared pending state, pagination, Completed disclosure, and stale-response protection. The actions call `setTaskStatus` and `deleteTask` and read `pendingOperation`. They keep no task collection or status store of their own.

## Shared-file changes

| File | Change and reason |
| --- | --- |
| `frontend/src/pages/DashboardPage.jsx` (Khôi) | Renders `TaskCardActions` through `renderTaskActions` and `DeleteTaskDialog` with the deletion target state. Passes the existing edit handler, settles focus after a row leaves the list, and removes the temporary Edit control. |
| `frontend/src/components/tasks/TaskCard.jsx` (Khôi) | Omits the decorative indicator when actions are supplied, because the actions provide the interactive indicator. Behavior without actions is unchanged. |
| `frontend/src/components/tasks/TaskList.jsx` (Khôi) | Adds `tabIndex={-1}` to the **My Tasks** heading as the focus fallback after a deletion. |
| `frontend/src/components/tasks/TaskFormTrigger.jsx` (Thái) | Removes `TaskEditTrigger`, as its own comment and the [independent Edit integration](../../plans/TEAM_ASSIGNMENT.md#independent-edit-integration) plan direct. `TaskFormTrigger` is unchanged. |
| `frontend/src/index.css` | The task-row trailing slot and the actions wrapper use `display: contents`. The toggle takes the indicator position with `order: -1`, the menu follows the priority column, and feedback wraps below the description. The DOM order stays description, priority, toggle, menu. Removes the temporary Edit control style and adds menu, feedback, and delete-dialog styles. |
| `docs/verification/core-frontend/browser-check.mjs` | Reads the indicator colors and `aria-hidden` from `.task-status-toggle > svg` instead of `.task-card > svg`. All expected values are unchanged. |
| `docs/verification/gui-task-form/browser-check.mjs` | Opens Edit through the row menu with the `openEdit` helper or the keyboard (Enter on the menu button, then Enter on Edit). Expects focus to return to **Actions for task #N**. Checks the blocked state with `aria-disabled`, verifies that no menu opens while it is blocked, and asserts that no standalone Edit control remains. Every form assertion is unchanged. |
| `TASKS.md` | Records the local implementation status of the GUI task actions milestone. |

## Reproduce the checks

Use the prerequisites in the [form verification](../gui-task-form/README.md#reproduce-the-checks): Node.js 24, Chrome or Chromium, and MongoDB at `127.0.0.1:27017`. Run from the repository root.

```powershell
$env:TODOPP_CHROME = '<Chrome or Chromium executable path>'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
$env:VITE_API_URL = '/api'
npm --prefix frontend run build
node --test docs/verification/gui-task-actions/browser-check.mjs
node --test docs/verification/gui-task-actions/component-check.mjs
```

In Git Bash, also set `MSYS_NO_PATHCONV=1`. Otherwise MSYS rewrites `/api` into a Windows path before Vite reads it, and every browser read fails.

[The real-application check](browser-check.mjs) serves the production bundle and the real Express app on an ephemeral loopback port, using the guarded MongoDB fixture with a fresh random `todopp_test_` database per case. One-shot gates hold a request or replace its response to create pending, failed, and refresh-failure states. [The component check](component-check.mjs) is fixture-only. It serves the real `TaskCard`, `TaskCardActions`, and `DeleteTaskDialog` through the frontend's own Vite configuration with recorded callbacks. It covers contract paths the integrated page never takes: no `onEdit`, a parent-reported `isDeleting`, and handlers that throw. It needs no MongoDB.

## Coverage

| Area | Verified behavior |
| --- | --- |
| Complete and reopen | Pointer, Space, and Enter activation. Exact `{status}` PATCH bodies, stored documents, unchanged other tasks, and the All reset. Outlined and filled indicators, badges, row backgrounds, and title strikethrough. Overdue, Today, and Tomorrow urgency suppressed on completion and restored on reopening. |
| One control per row | One named checkbox and one menu button per row in the accessibility tree. No decorative `.task-card > svg`, no standalone Edit control, and one Edit item per menu. |
| Layout | Toggle at the row start with the 19 px footprint. The priority pill keeps its intrinsic width, centered horizontally and vertically in its column. The menu button sits immediately after the column, vertically aligned with the pill. Checked at 1200, 360, and 320 px with a long Vietnamese title and six tags. There is no horizontal overflow, including with the menu open, the delete dialog, and a status error. |
| Menu and Edit | ArrowDown, ArrowUp, Home, End, and wrapping. Escape and item activation restore focus. Tab, outside clicks, and focus leaving the row close the menu. Menu interaction sends zero requests. Keyboard and pointer Edit open the existing form for the right task with prefilled values. Cancel writes nothing, and Save sends the changed field only. New Task still creates. |
| Deletion | The dialog names the target and starts on Cancel. Tab and Shift+Tab stay in the dialog. Cancel and Escape write nothing and restore focus. An injected failure keeps the dialog, the safe message, and the filtered view. Repeated confirmation, Cancel, and Escape while pending send one request. The retry deletes only `/api/tasks/2`, and the counter is unchanged. |
| Refresh failures | After a successful delete or status change, a held list read fails. The dialog closes, core shows **The task list may be out of date.**, and the row reports no failure. Retry sends exactly one `GET /api/tasks` and no writes. |
| Shared state and views | Failed completion on page 2 of `filter pending` keeps the view, criteria, page, and status, with the error linked to the toggle. Actions work in selected, Completed-only (page 2), priority-only grouped, and paginated views. A held TaskLang command marks every toggle and menu button blocked and sends nothing. |
| GUI and TaskLang | `show` reads GUI completion. `done` and `reopen` appear in the GUI toggle state. `show` of a GUI-deleted task returns **Task not found**. |
| Component contracts (fixture) | Without `onEdit`, the menu has only Delete. Callbacks receive `(id, status)` and the task. The status stays unchanged until the DTO changes, so there is no optimistic status. Safe messages appear for failed and throwing handlers. A pending shared operation blocks both controls while they stay focusable. The dialog blocks Cancel, Escape, and confirmation for a parent-reported or local pending deletion. Focus returns to a re-rendered opener with the same ID. |

## Results

Windows 11, Node.js 24.16.0, npm 11.13.0, Chrome 159.0.8154.112 in headless mode, and MongoDB 8.3.18 in a disposable loopback Docker container.

| Command or check | Result |
| --- | --- |
| `npm --prefix frontend run lint` | Passed |
| `npm --prefix frontend run build` with `VITE_API_URL=/api` | Passed |
| `node --test "frontend/tests/*.test.mjs"` | 41 passed |
| `node --test docs/verification/gui-task-actions/browser-check.mjs` | 5 passed |
| `node --test docs/verification/gui-task-actions/component-check.mjs` | 1 passed (fixture-only) |
| `node --test docs/verification/gui-task-form/browser-check.mjs` | 9 passed |
| `node --test docs/verification/core-frontend/browser-check.mjs` | 9 passed |
| `node --test docs/verification/core-demo/restart-check.mjs` | 4 passed |
| `npm --prefix backend test` with the dedicated test URI | 188 passed |

All runs reported zero failures and skips. Before adaptation, the core suite failed one case at the removed `.task-card > svg` selector. All 9 form cases timed out at the removed **Edit task #N** control. The first ACT runs found a hover tint on the pending indicator, which the approved design does not define, so it was removed. The other first-run failures were in the checks themselves: a wrong priority count, a wrong task ID, and a pointer click on a row covered by the open menu.

## Notes and limitations

- Browser behavior was verified in Chromium only. Screen-reader speech, Firefox, Safari, and touch input remain unverified.
- The page passes `isPending` as true while any shared operation is pending, because core serializes every GUI and TaskLang write. Only the row that started a status change shows **Completing task…** or **Reopening task…**.
- A row's menu opens downward. Near the bottom of the viewport it can extend below the fold and the page scrolls to it.
- Focus recovery after Edit is unchanged from the accepted form. The form returns focus to the menu button, or leaves it on the document body if that row is no longer rendered.

## Screenshots

| Screenshot | State |
| --- | --- |
| [task-actions-desktop.png](task-actions-desktop.png) | Pending rows with Today, Tomorrow, and Overdue deadlines |
| [task-actions-menu-open.png](task-actions-menu-open.png) | Open action menu with Edit and Delete |
| [task-actions-completing.png](task-actions-completing.png) | Completion pending with the shared lock |
| [task-actions-completed-expanded.png](task-actions-completed-expanded.png) | Completed rows with filled indicators and suppressed urgency |
| [task-actions-delete-dialog.png](task-actions-delete-dialog.png) | Delete confirmation |
| [task-actions-deleting.png](task-actions-deleting.png) | Deletion pending |
| [task-actions-delete-failed.png](task-actions-delete-failed.png) | Failed deletion in a filtered view |
| [task-actions-status-failed.png](task-actions-status-failed.png) | Failed completion on page 2 of a filtered view |
| [task-actions-narrow-360.png](task-actions-narrow-360.png) | 360 px with a long title, tags, and the menu open |
| [task-actions-narrow-320.png](task-actions-narrow-320.png) | 320 px with a long title, tags, and the menu open |
| [task-actions-delete-dialog-narrow.png](task-actions-delete-dialog-narrow.png) | Delete confirmation at 320 px |
| [task-actions-status-error-narrow.png](task-actions-status-error-narrow.png) | Status error at 320 px |
