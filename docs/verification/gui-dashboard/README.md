# Dashboard, filtering, and DSL Guide verification

Implementation checks for DASH-01 through DASH-06 on `feat/gui-dashboard-enhancements`, first built on `86f36b3fdc1a77be91fccddce64b132bf9d43ecc` (the PR #14 merge) and then updated to `f28fee1` (the PR #15 merge, GUI task actions). Independent review and owner acceptance are pending. [Roadmap](../../../TASKS.md#milestones-and-owners) · [Task inventory](../../plans/TEAM_ASSIGNMENT.md#task-inventory)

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

## Results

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

## Screenshots

- [Desktop dashboard](dashboard-desktop.png)
- [320 px dashboard](dashboard-320.png)
- [DSL Guide](dsl-guide-1200.png)

## Limitations and pending checks

- Independent review, hosted CI, and owner acceptance.
- Checks ran in Chrome only. Firefox, Safari, screen readers, forced-colors rendering, and real touch devices were not tried.
- Full MVP acceptance is not claimed.
