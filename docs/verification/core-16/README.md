# CORE-16 cross-feature system verification

Nguyen Minh Khoi accepted CORE-16 after local verification passed and the independent review returned **PASS** with no actionable findings. `test/full-mvp` started clean at `502b66f7c72e7f04d9a9526690b032589fabaaa4` in `enemkayy/ppl-todo-app`. Local `main` and `origin/main` pointed to the same PR #16 merge. The accepted baseline includes CORE-01–CORE-15, UI Polish in PR #11, FORM-01–FORM-05 via the corrected form PR #13, ACT-01–ACT-06 in PR #15, and DASH-01–DASH-06 in PR #16. [Roadmap](../../../TASKS.md) · [Ownership](../../plans/TEAM_ASSIGNMENT.md#task-inventory)

## Integration audit and results

The header owns the DSL Guide and its focus return. `DashboardPage` connects the console, overview, toolbar, task list, form and delete dialogs, and row actions. `useDSL` owns command revisions and output. `useTasks` owns the shared collection, view, page positions, disclosure, request order, and operation lock. The REST task routes and both TaskLang endpoints use the same task service. The overview and toolbar consume counts from the full collection. [Architecture](../../ARCHITECTURE.md#frontend-state) · [UI design](../../../DESIGN.md#task-view-and-feedback) · [REST API](../../API_SPEC.md) · [TaskLang E01–E09](../../DSL_SPEC.md#planned-tests)

| Area | Existing executable coverage | CORE-16 result |
| --- | --- | --- |
| GUI and TaskLang interoperability | Gate 4 E04/E05 used Task REST. The form suite exercised GUI create and edit, and the action suite checked `show` after GUI completion or deletion and GUI state after TaskLang `done` and `reopen`. The core walkthrough executed all eight commands. [Forms](../gui-task-form/browser-check.mjs) · [Actions](../gui-task-actions/browser-check.mjs) · [Core](../core-frontend/browser-check.mjs) | Independent browser fixtures passed E04 and E05. E04 created a trimmed Unicode title with priority, deadline and normalized tags through New Task, then selected the same ID and fields with `show`. The form and TaskLang rejected a whitespace-only title and left both collections unchanged. E05 created and completed a task in TaskLang, edited it from the selected row’s GUI menu, cleared the optional fields, preserved status and counter, and showed the updated DTO through TaskLang. GUI and DSL each exercised create, edit, complete, reopen and delete across the replay. |
| Groups and pagination | The core walkthrough exercised 0, 1, 10, 11, 20 and 21 results per group and traversed 121 per group. The dashboard and action suites exercised filtered pages, selected views and completed rows with the integrated controls. [Core](../core-frontend/browser-check.mjs) · [Dashboard](../gui-dashboard/browser-check.mjs) · [Actions](../gui-task-actions/browser-check.mjs) | Both group pages, ordered IDs, ranges, compact controls, `aria-current`, disabled boundaries and matching counts passed. Completed started collapsed, retained its page across a disclosure cycle, showed a static zero count with pending matches, and rendered directly in Completed-only and selected views. Pagination and disclosure generated zero API requests and left tasks and counters unchanged. |
| Criteria, Analyze and counts | The dashboard checks covered status and priority combinations, Return to All, and DSL `list`, `filter` and `show`. The core walkthrough checked Analyze alongside pagination. [Dashboard](../gui-dashboard/browser-check.mjs) · [Core](../core-frontend/browser-check.mjs) | Criteria, page positions, disclosure and visible IDs survived Analyze with exactly one Analyze request and identical MongoDB snapshots. The toolbar and overview retained full-collection counts across views, pages and disclosure, and recalculated after mutations. Successful writes through both interfaces used the shared All reset and full read. |
| Loading, errors and overlapping requests | The core suite covered initial load failure and retry, empty collection and filter states, clamping after shrinkage, delayed reads, and stale command drafts. Forms and actions covered field errors, failed writes, retries, pending protection and duplicate submissions. [Core](../core-frontend/browser-check.mjs) · [Forms](../gui-task-form/browser-check.mjs) · [Actions](../gui-task-actions/browser-check.mjs) | Failed mutations preserved view state and showed feedback at the originating control. Committed forms and actions kept success visible through a separate failed refresh. Retry sent one `GET /api/tasks` and left tasks and counters unchanged. A held DSL filter response reported its own result while preserving a newer real toolbar selection and its pending page. The core replay also passed out-of-order list responses and stale-input suppression. |
| Presentation and accessibility | The core, dashboard and feature suites covered browser layout, keyboard interactions, modal focus, console polish, and the Vietnam calendar boundary. [UI Polish](../ui-console-polish/README.md) · [Dashboard](../gui-dashboard/browser-check.mjs) · [Forms](../gui-task-form/browser-check.mjs) · [Actions](../gui-task-actions/browser-check.mjs) | Guide commands and examples were checked against real Analyze, with keyboard dismissal and focus return. Rendered layouts passed at 1200, 360 and 320 CSS pixels as applicable. The replay covered visible focus, accessible names and states, console input and Chromium IME, deadline urgency colors, priority alignment, and Vietnam-midnight rollover with zero requests or writes. Desktop and 320 px dashboard captures were inspected. |
| Persistence | The backend suite covered E06 and the browser restart suite matched task cards, stored DTOs and the counter after a browser reload and real backend restart. [Restart](../core-demo/restart-check.mjs) · [Backend persistence](../../../backend/tests/integration/persistence.test.js) | The browser restart replay included one TaskLang-created and one GUI-created task. Both survived reload and production backend restart with the same metadata. `show` read the GUI-created task after restart. IDs continued through 3 and 4 and did not reuse deleted ID 2. |

## Findings and corrections

- The baseline closed a committed create or edit form but displayed no success text alongside a failed collection refresh. Form saves now use the same list-level live status region as completion and deletion, with the committed ID. The stale-list warning and retry retain their own feedback. The held create and edit checks reproduced the missing message on the baseline and passed with the correction.
- A successful edit from the selected view left focus on the document body when the All reset hid its completed task’s action menu. The form now restores focus to the opener when available and falls back to the existing **My Tasks** heading. E05 reproduced the lost focus and verified the fallback while the refresh was held. Existing form checks still verify return to a rendered opener.

The new assertions extend the established native Chrome driver, Express fixture servers and guarded MongoDB fixtures. The backend, contracts, grammar, generated parser, manifests, lockfiles, CI workflow and approved visual reference match the baseline. The approved reference Git blob is `3f1fb80c86d1f1428056a4d1c71e977b189b9c9f`.

## Commands and results

This section records the original implementation verification. The independent results are recorded below.

Verification used Windows 11 Home 26H2 (`26300.10251`), PowerShell, Git `2.53.0.windows.2`, Node `24.14.1`, npm `11.11.0`, Chrome `159.0.8154.113` headless, and local MongoDB `8.3.1`. The Express fixtures used `Asia/Ho_Chi_Minh`. Browser evidence was written to a temporary directory outside the repository.

`git worktree add --detach $verificationTree 502b66f7c72e7f04d9a9526690b032589fabaaa4` created a temporary checkout for the locked installs and test runs. The initial in-place frontend `npm ci` hit `EPERM` on a native module held by the running Vite process. Both installs succeeded in the temporary checkout. The existing Vite process was left running, and missing ignored dependency files were restored from the locked install. `npm.cmd --prefix frontend ls --depth=0` then passed in the main workspace. The source and test changes were applied to `test/full-mvp` and copied into the test checkout for the final replay.

The commands below ran from the repository root with the dedicated local MongoDB service running.

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix backend ci
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
node --test 'frontend/tests/*.test.mjs'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
npm.cmd --prefix backend test
$env:TODOPP_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:TODOPP_BROWSER_ARTIFACTS = Join-Path (Split-Path (Get-Location)) 'final-artifacts'
$browserChecks = @(
  'docs/verification/core-frontend/browser-check.mjs'
  'docs/verification/gui-task-form/browser-check.mjs'
  'docs/verification/gui-dashboard/browser-check.mjs'
  'docs/verification/gui-task-actions/component-check.mjs'
  'docs/verification/gui-task-actions/browser-check.mjs'
  'docs/verification/core-demo/restart-check.mjs'
)
node --test --test-concurrency=2 --test-reporter=tap @browserChecks
git diff --check
git diff --exit-code HEAD -- .github backend frontend/package.json frontend/package-lock.json docs/references/ui-reference.png
git hash-object docs/references/ui-reference.png
git rev-parse HEAD:docs/references/ui-reference.png
git diff --cached --name-only
git status --porcelain=v1 --untracked-files=all
```

| Final suite | Passed | Failed | Skipped | Cancelled |
| --- | ---: | ---: | ---: | ---: |
| Frontend unit and component tests | 44 | 0 | 0 | 0 |
| Full backend `node:test`, including MongoDB and production process cases | 188 | 0 | 0 | 0 |
| Core frontend and UI Polish browser | 9 | 0 | 0 | 0 |
| GUI task form browser, including CORE-16 E04 and E05 | 11 | 0 | 0 | 0 |
| GUI dashboard and DSL Guide browser | 3 | 0 | 0 | 0 |
| GUI task actions component browser | 1 | 0 | 0 | 0 |
| GUI task actions browser with MongoDB | 12 | 0 | 0 | 0 |
| Browser reload, restart and fixture teardown | 4 | 0 | 0 | 0 |
| **Total** | **272** | **0** | **0** | **0** |

Both clean `npm ci` installs, frontend lint and production build, whitespace and protected-file checks, and the empty-index check passed. The core walkthrough reported zero browser runtime exceptions across 62 API requests. The MongoDB preflight and post-run `listDatabases` checks found zero namespaces matching `^todopp_test_[0-9a-f]{32}$`. The temp directory held zero `todopp-browser-*` profiles before and after the run. The restart and teardown suites confirmed owned listeners and processes shut down before fixture removal.

The same six-script browser command on the baseline, with the default reporter and an isolated artifact directory, passed 38, with zero failed, skipped, or cancelled. Two focused invocations exercised the new checks before and after the fixes.

```powershell
node --test --test-name-pattern='CORE-16|GUI task form validation, failures, and locking' docs/verification/gui-task-form/browser-check.mjs
node --test --test-name-pattern='CORE-16|GUI task form validation, failures, and locking|Dashboard toolbar' docs/verification/gui-task-form/browser-check.mjs docs/verification/gui-dashboard/browser-check.mjs
```

- Baseline build with new assertions yielded 0 passed and 3 failed. E05 and the create failure case exposed the form feedback and focus gaps. E04's initial assertion expected server wording for client validation. The assertion now checks each surface’s actual title message.
- The second command after the corrections yielded 4 passed and 0 failed.
- The first combined run after the corrections yielded 31 passed and 1 failed. A duplicate `analyzeStart` declaration prevented the core browser file from loading. Renaming the new request offset passed `node --check docs/verification/core-frontend/browser-check.mjs`, and the full rerun passed all 40 browser checks. These diagnostic runs had zero skipped or cancelled tests.

## Independent verification and owner acceptance

The independent review returned **PASS** with no actionable findings. It reproduced all **272 passing tests** with zero failures, skips, or cancellations. The total covers 188 backend, 44 frontend unit and component, and 40 browser and teardown tests. The separate reviewer-authored browser probes verified the following corrections.

| Original defect reproduced on the baseline | Resolution independently verified |
| --- | --- |
| Create and Edit committed successfully, but the form success message was absent when the collection refresh failed. | Both forms displayed the committed task ID. Success feedback remained visible during the held refresh, through the separate stale-list warning, and after the GET-only retry. Retry preserved task and counter state. |
| A successful edit from the selected view left focus on `BODY` when the All reset hid the completed task’s Edit opener. | Focus moved to the connected **My Tasks** heading when the opener disappeared. Focus also returned to an opener that remained rendered or to its replacement. |

Snapshot integrity and cleanup passed. SHA-256 comparison matched all 173 tracked or unignored files in the isolated test checkout to the reviewed working tree before and after the run. Protected files and the approved visual reference matched the baseline. Cleanup checks found zero guarded MongoDB fixture databases and zero temporary Chrome profiles. Nguyen Minh Khoi accepted CORE-16 following this review.

## Changed files

| File | Purpose |
| --- | --- |
| [`frontend/src/pages/DashboardPage.jsx`](../../../frontend/src/pages/DashboardPage.jsx) | Announces committed form saves through the existing action feedback region. |
| [`frontend/src/components/tasks/TaskFormModal.jsx`](../../../frontend/src/components/tasks/TaskFormModal.jsx) | Restores focus to the existing list heading when the form opener disappears. |
| [`docs/verification/gui-task-form/browser-check.mjs`](../gui-task-form/browser-check.mjs) | Browser E04 and E05, create and edit refresh failure feedback, focus fallback, validator and counter checks. |
| [`docs/verification/gui-dashboard/browser-check.mjs`](../gui-dashboard/browser-check.mjs) | Holds a DSL filter response while real toolbar and page actions supersede it. |
| [`docs/verification/core-frontend/browser-check.mjs`](../core-frontend/browser-check.mjs) | Checks Analyze against visible IDs, active criteria and raw storage snapshots in a paginated grouped view. |
| [`docs/verification/core-demo/restart-check.mjs`](../core-demo/restart-check.mjs) | Includes a GUI-created task and reads it through TaskLang after restart. |
| [`docs/verification/gui-task-form/README.md`](../gui-task-form/README.md) | Records the accepted form merge and resolved focus limitation. |
| [`docs/DSL_SPEC.md`](../../DSL_SPEC.md) | Records the browser evidence for E04/E05 and relevant boundaries. |
| [`TASKS.md`](../../../TASKS.md) | Records accepted supplementary PRs and CORE-16 verification and acceptance. |
| [`README.md`](../../../README.md) | Updates project status, production composition and verification links. |
| [`docs/verification/core-16/README.md`](README.md) | Records the integrated audit, commands, outcomes and handoff. |

## Remaining verification

CORE-17, dedicated hosted MongoDB CI, final Gates 5–6 acceptance, Full MVP acceptance, and demo preparation remain pending. ANTLR regeneration was outside this replay because the grammar and generated output matched the baseline. Browser evidence is from headless Chrome on Windows. Firefox, Safari, physical mobile devices, OS IME candidate windows, and screen-reader speech were outside this run. The index is empty and the branch remains at the starting commit with local worktree changes.
