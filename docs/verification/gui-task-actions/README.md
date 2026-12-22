# GUI task actions verification

Implementation checks for ACT-01 through ACT-06 on `feat/gui-task-actions`. The initial PR #15 review returned **Conditional PASS** at `6dc937d4ab8a6550b798f4e24c539c43a498d379`. Round 2 closed the three original findings and identified obsolete GUI feedback after a later TaskLang mutation. The focused follow-up awaits independent review and owner authorization to publish. [Roadmap](../../../TASKS.md#milestones-and-owners) · [Task inventory](../../plans/TEAM_ASSIGNMENT.md#task-inventory) · [Approved contracts](../../plans/TEAM_ASSIGNMENT.md#approved-frontend-component-contracts)

## Delivered behavior

- **ACT-01 and ACT-02.** Each task row has one status control in the place of the former decorative indicator. It is a `role="checkbox"` button named **Complete task #N**, and `aria-checked` comes only from the task DTO. Activating it sends `PATCH /api/tasks/:id` with only `{status}` through the shared `setTaskStatus` handler. Pending tasks complete and completed tasks reopen. The control keeps the outlined pending circle, the filled emerald completed circle with a white check, and the 19 px footprint.
- **ACT-03.** An ellipsis menu button, named **Actions for task #N**, follows the priority column. It opens a `role="menu"` with **Edit** and **Delete**. Arrow keys, Home, and End move among items. Tab and Shift+Tab close the menu at the next and previous controls in the tab order. Pointer interaction and focus on the same row's toggle also dismiss the menu. Escape returns focus to the menu button. Choosing Edit or Delete focuses the menu button before opening the dialog so it can return focus there. Edit delegates to the existing form and appears only when `onEdit` is supplied.
- **ACT-04.** Delete opens a native modal `alertdialog` titled **Delete task #N?** that names the task title. Focus starts on Cancel. Cancel, Escape, and other close requests write nothing. While deletion is pending, the dialog blocks repeated confirmation, Cancel, Escape, and browser close requests. Success closes the dialog even if the following refresh fails. Failure keeps the dialog open with the safe server message. Focus returns to the menu button while that row is still rendered.
- **ACT-05.** The toggle shows **Completing task…** or **Reopening task…** in a polite live region below the description, with `aria-busy`. Failure shows the safe outcome message as an alert linked by `aria-describedby`. The dashboard retains the latest status attempt by task ID and presents it above the list while its row is absent. Remounting restores the feedback beside the toggle. Any shared operation marks every toggle and menu button `aria-disabled`. Complete, Reopen, and Delete report success with the affected ID as soon as the mutation returns. The stale-list warning and GET-only retry appear separately. After a refreshed row moves or disappears, existing focus recovery can use the toggle, Completed header, or **My Tasks** heading.
- **ACT-06.** The checks below cover the real application and component contract fixtures.

Core still owns mutation resets, refresh, error separation, shared pending state, pagination, Completed disclosure, and stale-response protection. The actions call `setTaskStatus` and `deleteTask` and read `pendingOperation`. They keep no task collection or status store of their own.

## Round 2 follow-up

The baseline was the accepted Round 2 implementation in the unstaged working tree on the reviewed SHA. With the three new scenarios, the baseline ACT browser run had 9 passed, 3 failed, and 0 skipped. The three failures reached the final feedback assertions after verifying the commits in MongoDB.

| Scenario | Observed before the follow-up |
| --- | --- |
| Failed GUI completion, then `done 12` | The completion error remained in the fallback and returned inline when task #12 was shown, even though the task was completed. |
| Successful GUI completion, then `reopen 12` | **Completed task #12.** remained while the later refresh was held, after it failed, and after the GET-only retry refreshed the reopened task. The test changed the console draft during Execute to verify that the committed write still took effect. |
| Failed GUI completion, then `remove 12` | The fallback still reported the completion error for task #12 after the task was removed. A preceding failed `remove 12` correctly preserved the error. |

`DashboardPage.jsx` uses the successful shared Execute result to clear resolved status errors and prior confirmations for the result's task ID. The cleanup follows the commit before the list refresh resolves, including when an input revision suppresses console output. Tests also verify that Analyze preserves active PATCH feedback, `show` and `list` preserve feedback, a successful write to another task leaves the feedback in place, and a failed same-task Execute preserves it. The existing cases still cover pagination, disclosure, GUI success through a failed refresh, GET-only retry, and focus. The browser checks compare exact requests, PATCH bodies, stored task fields, and counters. [Browser checks](browser-check.mjs)

The follow-up ran on Windows with Node.js 24.14.1, headless Chrome 159.0.8154.113, and local MongoDB 8.3.1. It used the guarded test URI below and `VITE_API_URL=/api` for the production build.

| Command | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| `npm.cmd --prefix frontend run lint` | Exit 0 | — | — |
| `npm.cmd --prefix frontend run build` | Exit 0 | — | — |
| `node --test "frontend/tests/*.test.mjs"` | 41 | 0 | 0 |
| `node --test docs/verification/gui-task-actions/component-check.mjs` | 1 | 0 | 0 |
| `node --test docs/verification/gui-task-actions/browser-check.mjs` | 12 | 0 | 0 |
| `node --test docs/verification/gui-task-form/browser-check.mjs` | 9 | 0 | 0 |
| `node --test docs/verification/core-frontend/browser-check.mjs` | 9 | 0 | 0 |
| `npm.cmd --prefix backend test` (MongoDB enabled) | 188 | 0 | 0 |
| `git diff --check` | Exit 0 | — | — |

The browser replay was Chromium-only. The component suite used fixture callbacks. Restart results below are from the original corrective run. Independent review and hosted checks for this follow-up remain pending.

## Corrective implementation

The working tree was clean at the reviewed SHA before the reproduction run. The extended browser suite ran against a production build from that source and reported 3 passed, 6 failed, and 0 skipped. Each failure reached the new feedback or menu assertions.

| Finding | Observed on the reviewed HEAD | Corrective browser coverage |
| --- | --- | --- |
| P2 · Missing status feedback | A held PATCH for task #12 lost pending text when paging away or collapsing Completed. The remounted toggle lacked pending text and `aria-busy`. After the PATCH returned 500 while the row was hidden, neither the list nor the remounted row displayed the error. | Both paths navigate away, remount while the PATCH is pending, hide the row again, inject the failure, then remount again. Check the task ID in fallback feedback, inline error association, the unaffected neighbor, unchanged task and counter snapshots, and exactly one PATCH with the expected `{status}` body. Check focus and the current criteria, both page positions, and disclosure after failure. |
| P2 · Missing commit confirmation | Complete, Reopen, and Delete changed stored data. A failed collection GET showed the stale-list warning with no success message, and the UI still held the old DTO or deleted row. | Assert success while the refresh is held, after it fails, and after retry. Check the old DTO or row with the stale warning, then the updated view after exactly one retry GET. Compare exact mutation and refresh requests, PATCH bodies, stored fields, counter snapshots, view resets, and the view at retry. |
| P3 · Menu dismissal and focus | Focusing or pressing the same row's toggle kept its menu open. Tab reached the next row's toggle. Shift+Tab reached the menu button. Escape and dialog focus return already worked. | Check dismissal from pointer interaction and focus on the same row's toggle. Tab goes to the next row's toggle and Shift+Tab to the current row's toggle. Escape restores the menu button. Keyboard activation puts focus on the Edit title or Delete Cancel control, and closing each dialog returns focus to the menu button. The dismissal and cancel checks send zero requests and leave tasks and counters unchanged. |

### Corrective changed files

| File | Reason |
| --- | --- |
| `frontend/src/pages/DashboardPage.jsx` | Owns the latest ACT status attempt and success message. Routes offscreen feedback to the list heading area and records success from the existing mutation outcomes. |
| `frontend/src/components/tasks/TaskStatusFeedbackContext.js` | Shares presentation feedback between the dashboard and rows using the approved action props. |
| `frontend/src/components/tasks/TaskCardActions.jsx` | Reads feedback by task ID, preserves standalone callback behavior, and scopes menu dismissal and keyboard traversal to the menu and button. |
| `frontend/src/components/tasks/TaskList.jsx` | Renders the optional action feedback beside the existing independent list read feedback. |
| `frontend/src/index.css` | Applies existing feedback colors and keeps empty live regions out of the layout. |
| `docs/verification/gui-task-actions/browser-check.mjs` | Extends real-browser coverage with held requests, focus assertions, and storage checks for the three findings. |
| `docs/verification/gui-task-actions/README.md` | Records reproduction, changes, verification, and limitations. |

### Corrective verification results

The corrective checks ran on Windows with Node.js 24.14.1, npm 11.11.0, headless Chrome 159.0.8154.113, and local MongoDB 8.3.1. Database checks used `mongodb://127.0.0.1:27017/todopp_test` with the guarded fixture's fresh namespaces. The production build used `VITE_API_URL=/api`.

| Command | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| `npm.cmd --prefix frontend run lint` | Exit 0 | — | — |
| `npm.cmd --prefix frontend run build` | Exit 0 | — | — |
| `node --test "frontend/tests/*.test.mjs"` | 41 | 0 | 0 |
| `node --test docs/verification/gui-task-actions/component-check.mjs` | 1 | 0 | 0 |
| `node --test docs/verification/gui-task-actions/browser-check.mjs` | 9 | 0 | 0 |
| `node --test docs/verification/gui-task-form/browser-check.mjs` | 9 | 0 | 0 |
| `node --test docs/verification/core-frontend/browser-check.mjs` | 9 | 0 | 0 |
| `node --test docs/verification/core-demo/restart-check.mjs` (standalone rerun) | 4 | 0 | 0 |
| `npm.cmd --prefix backend test` (MongoDB enabled) | 188 | 0 | 0 |
| `git diff --check` | Exit 0 | — | — |

The initial concurrent restart run reported 3 passed, 1 failed, and 0 skipped. The persistence walkthrough hit the backend readiness timeout after restart. The standalone rerun passed reload and restart persistence, continued ID allocation, and all teardown checks.

## Original implementation shared-file changes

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
| Menu and Edit | ArrowDown, ArrowUp, Home, End, and wrapping. Escape and item activation preserve focus return. Tab and Shift+Tab leave the menu at the next and previous controls. Outside clicks and focus leaving the menu and its button close it. Menu dismissal sends zero requests. Keyboard and pointer Edit open the existing form for the right task with prefilled values. Cancel writes nothing, and Save sends the changed field only. New Task still creates. |
| Deletion | The dialog names the target and starts on Cancel. Tab and Shift+Tab stay in the dialog. Cancel and Escape write nothing and restore focus. An injected failure keeps the dialog, the safe message, and the filtered view. Repeated confirmation, Cancel, and Escape while pending send one request. The retry deletes only `/api/tasks/2`, and the counter is unchanged. |
| Refresh failures | Complete, Reopen, and Delete report success through the held list read, the failed refresh, and retry. The delete dialog closes on success and core reports **The task list may be out of date.** separately. Retry sends exactly one `GET /api/tasks` with zero writes. |
| Shared state and views | Failed completion preserves the current criteria, page, disclosure, and status. The latest attempt stays visible during pagination and Completed collapse and returns to the correct row on remount. Actions work in selected, Completed-only (page 2), priority-only grouped, and paginated views. A held TaskLang command marks all toggles and menu buttons blocked. |
| GUI and TaskLang | `show` reads GUI completion. `done` and `reopen` appear in the GUI toggle state. `show` of a GUI-deleted task returns **Task not found**. |
| Component contracts (fixture) | Without `onEdit`, the menu has only Delete. Callbacks receive `(id, status)` and the task. The status stays unchanged until the DTO changes, so there is no optimistic status. Safe messages appear for failed and throwing handlers. A pending shared operation blocks both controls while they stay focusable. The dialog blocks Cancel, Escape, and confirmation for a parent-reported or local pending deletion. Focus returns to a re-rendered opener with the same ID. |

## Original implementation results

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
- A new status attempt replaces the previous status feedback. A new status or delete submission clears the prior row-action success message. Collection retries retain the message until a subsequent action supersedes it.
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
