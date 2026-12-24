# Dashboard, filtering, and DSL Guide verification

Implementation checks for DASH-01 through DASH-06 on `feat/gui-dashboard-enhancements`, first built on `86f36b3fdc1a77be91fccddce64b132bf9d43ecc` (the PR #14 merge) and then updated to `f28fee1` (the PR #15 merge, GUI task actions). The independent review returned **CONDITIONAL PASS**. Local correction evidence follows below. [Roadmap](../../../TASKS.md#milestones-and-owners) · [Task inventory](../../plans/TEAM_ASSIGNMENT.md#task-inventory)

## Delivered behavior

- **DASH-01, DASH-02.** The overview shows the shared application date, the fixed hero heading, remaining and completed counts, the percentage, and a progress bar. It reads full-collection counts only. Before the first successful read it shows a loading or unavailable message with no numbers.
- **DASH-03, DASH-04.** The toolbar has All, Pending, and Completed tabs with full-collection counts and a priority filter. It passes complete criteria to the existing `onFiltersChange`. No tab is pressed in the selected-task view. Pressing the already active tab does nothing.
- **DASH-05.** The header's **DSL Guide** button replaces the temporary Command help disclosure and opens a native modal dialog. Focus returns to the button on close.
- **New Task.** The accepted `TaskFormTrigger` now reaches the page through the toolbar's `newTaskControl` slot. `TaskList` takes a `toolbar` slot in place of `newTaskControl`. The task action menu and feedback from PR #15 are unchanged.
- **Guide mounting.** The header mounts the guide only while it is open, as the task dialogs do, so the page holds one dialog at a time.

## Reproduce the checks

Use Node.js 24, Chrome or Chromium, and a local MongoDB instance at `127.0.0.1:27017`. Install both packages with `npm ci`. Run from the repository root in PowerShell. In Git Bash, `VITE_API_URL=/api` is rewritten to a Windows path, which breaks the build's API address.

```powershell
$env:TODOPP_CHROME = '<Chrome or Chromium executable path>'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
$env:VITE_API_URL = '/api'
npm --prefix frontend run lint
npm --prefix frontend run build
node --test "frontend/tests/*.test.mjs"
npm --prefix backend test
node --test docs/verification/gui-dashboard/browser-check.mjs
node --test docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/gui-task-form/browser-check.mjs
node --test docs/verification/gui-task-actions/component-check.mjs
node --test docs/verification/gui-task-actions/browser-check.mjs
```

## Original implementation results

Windows 11, Node.js 24.21.0, npm 11.19.0, Chrome 159.0.8154.112 headless, portable MongoDB 8.3.18.

| Check | Result |
| --- | --- |
| Frontend lint and production build | Passed |
| `frontend/tests/*.test.mjs` | 44 passed, 0 failed, 0 skipped |
| Backend tests with the dedicated test URI | 188 passed, 0 failed, 0 skipped |
| [Dashboard browser check](browser-check.mjs) | 3 passed, 0 failed, 0 skipped; 15 consecutive runs passed |
| Core browser check | 9 passed, 0 failed, 0 skipped |
| GUI task form browser check, unmodified since PR #15 | 9 passed, 0 failed, 0 skipped |
| GUI task actions component check | 1 passed, 0 failed, 0 skipped |
| GUI task actions browser check | 12 passed, 0 failed, 0 skipped |
| `git diff --check` | Passed |

Results are from the merged tree. Before any DASH change, `86f36b3` passed 41 frontend unit, 188 backend, 9 core browser, and 9 form browser tests.

The dashboard and existing browser checks use the real Express app and isolated MongoDB namespaces. The failed first read is an injected response. [The component test](../../../frontend/tests/dashboardComponents.test.mjs) renders the toolbar and overview alone, without a New Task control, and is fixture-only evidence.

## Changes to existing checks

The core browser check had three interaction paths that targeted the Command help disclosure. They now open and close the DSL Guide with the same keyboard, focus, no-request, and narrow-width intent. The exact three-example text assertion was removed with the disclosure. A dialog's `close` event arrives a frame after it closes, so the checks wait two frames before the next input.

The GUI task actions browser check (PR #15) needed one harness change: its pointer click now scrolls the target into view, because the overview and toolbar push task rows below a 900 px viewport. No assertion changed.

## PR #16 review corrections

The independent review of head `ba9f72ee5cbcc6fd800d8920cf7e8db54320c93d` returned **CONDITIONAL PASS**. The corrections address the DSL Guide and its verification.

- **P2, keyboard focus.** Native modal behavior made the background inert, but sequential focus could leave the document after the guide's single button. The guide now handles Tab and Shift+Tab on the dialog and keeps focus on **Close guide** without changing the scroll position. The native dialog still handles Escape. Both closing paths restore focus to **DSL Guide**.
- **P3, edit guidance.** The old sentence grouped the ID with the reorderable modifiers. The guide now puts the ID immediately after `edit` and explains that the changes can appear in any order. It retains the canonical example and describes Unicode code points, ASCII tag identifiers, Gregorian year bounds, and positive safe JavaScript task IDs. [TaskLang specification](../../DSL_SPEC.md#semantic-rules)

With the original guide source and the strengthened keyboard assertions, the focused command below failed at `Tab press 1 at 320px focused BODY`. Chrome reported `document.hasFocus() === false` while the guide was open. The same focused command passed after rebuilding with the correction. The test sends repeated native Tab and Shift+Tab at 320, 360, and 1200 px and checks visible focus, document focus, containment, background inertness, ArrowDown and PageDown, Escape, and Close guide. Guide interactions produced zero API requests and preserved task and counter snapshots. The real Analyze endpoint accepted both modifier orders after the ID and returned `SYNTAX_ERROR` for both modifier-before-ID examples.

### Correction verification commands

Run from the repository root in PowerShell. The correction run used Windows, Node.js 24.14.1, npm 11.11.0, headless Chrome 159.0.8154.113, and MongoDB 8.3.1. The independent modal probe is an optional local file from the original review.

```powershell
$env:TODOPP_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
$env:VITE_API_URL = '/api'
$env:TODOPP_BROWSER_ARTIFACTS = Join-Path ([System.IO.Path]::GetTempPath()) 'todopp-pr16-correction-evidence'

npm --prefix frontend ci
npm --prefix backend ci
npm --prefix frontend run lint
npm --prefix frontend run build
node --test --test-name-pattern="DSL Guide" docs/verification/gui-dashboard/browser-check.mjs
node --test "frontend/tests/*.test.mjs"
npm --prefix backend test
node --test docs/verification/gui-task-actions/component-check.mjs
node --test --test-concurrency=1 docs/verification/gui-dashboard/browser-check.mjs docs/verification/core-frontend/browser-check.mjs docs/verification/gui-task-form/browser-check.mjs docs/verification/gui-task-actions/browser-check.mjs
node --test --test-name-pattern="modal Tab" "$env:TEMP/todopp-pr16-independent-review.mjs"
git diff --check
git diff --cached --exit-code
git status --short --branch
mongosh 'mongodb://127.0.0.1:27017/todopp_test' --quiet --eval 'printjson({version: db.version(), remainingFixtureDatabases: db.adminCommand({listDatabases: 1, nameOnly: true, filter: {name: /^todopp_test_/}}).databases.length})'
@(Get-ChildItem -LiteralPath ([System.IO.Path]::GetTempPath()) -Directory -Filter 'todopp-browser-*').Count
```

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Focused guide check against original source | 0 | 1 | 0 |
| Focused guide check against corrected source | 1 | 0 | 0 |
| Frontend unit and component tests | 44 | 0 | 0 |
| Backend with MongoDB enabled | 188 | 0 | 0 |
| GUI task actions component | 1 | 0 | 0 |
| Dashboard browser | 3 | 0 | 0 |
| Core frontend and UI Polish browser | 9 | 0 | 0 |
| GUI task form browser | 9 | 0 | 0 |
| GUI task actions browser | 12 | 0 | 0 |
| Previous independent modal probe, rerun locally | 1 | 0 | 0 |

Both locked installs, frontend lint and production build, and Git diff checks passed. The combined browser command reported 33 passes. Cleanup reported zero `todopp_test_` fixture databases and zero temporary Chrome profiles. The corrective files are ready for owner inspection and independent re-review.

## Original implementation screenshots

- [Desktop dashboard](dashboard-desktop.png)
- [320 px dashboard](dashboard-320.png)
- [DSL Guide](dsl-guide-1200.png)

## Limitations and pending checks

- Independent re-review, hosted CI for the corrections, and owner acceptance are pending.
- Correction checks used headless Chrome. Firefox, Safari, screen readers, forced-colors guide rendering, and physical touch devices remain unverified.
- Full MVP acceptance remains pending.
