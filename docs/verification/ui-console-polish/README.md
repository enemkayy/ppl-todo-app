# Todo++ UI console polish verification

The check started on clean `main` at `eb17af8d1eb27e069a11058b575315d14aff5d6d` (PR #10). Local `origin/main` and the branch advertised by the remote matched. The existing local `feat/ui-console-polish` pointed at the same commit. After confirming its registered directory was missing and Git's prune dry run listed only that entry, the stale worktree registration was cleared and the branch was checked out in the original repository.

Verification used Windows, Node.js 24.14.1, npm 11.11.0, Chrome 159.0.8154.60, and MongoDB 8.3.1. The approved visual reference retained SHA-256 `3a27e6f14e505152627623daff6a4d5af599440dab18c69570320cd0545b27e0`.

## Reproduce

In PowerShell at the repository root, use the packages installed from the existing lockfiles. Install them with `npm.cmd --prefix frontend ci` and `npm.cmd --prefix backend ci` if needed. Have the local MongoDB test service listening at `127.0.0.1:27017`. The dedicated test URI below opts into guarded, randomly named `todopp_test_` databases. The fixture closes its owned connections and drops only those databases.

```powershell
npm.cmd --prefix frontend run lint
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run build
node --test frontend/tests/highlightCommand.test.mjs

Remove-Item Env:MONGODB_URI -ErrorAction SilentlyContinue
npm.cmd --prefix backend test

$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
$env:TODOPP_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
npm.cmd --prefix backend test
node --test --test-name-pattern='TaskLang console polish' docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-demo/restart-check.mjs
git diff --check
```

Set `TODOPP_CHROME` to your installed Chrome or Chromium executable. Screenshots are written to `frontend/dist/browser-evidence` by default. The focused case seeds two example tasks and captures the three screenshots linked below. The checked-in screenshots came from the full core browser run. Use `TODOPP_BROWSER_ARTIFACTS` to choose another output directory.

## Results

| Check | Result | Evidence |
| --- | --- | --- |
| Frontend lint and production build | Passed | Existing frontend scripts passed using the installed packages. The frontend manifest and lockfile matched the baseline. |
| Focused frontend unit tests | 7 passed | All eight commands, priorities, relative and absolute deadlines, tags, statuses, IDs, clear modifiers, partial and unknown fragments, quoted keywords, escapes, Unicode, whitespace, and exact source reconstruction. The tests also check that recognized fragments still receive colors in invalid commands. |
| Default backend suite | 147 passed, 41 skipped | Database-dependent checks skipped with `MONGODB_URI` unset. |
| Isolated MongoDB backend suite | 188 passed | Real application, persistence, and contract checks. |
| Focused Chrome check with Express and isolated MongoDB | 1 passed | All seven rendered colors, empty placeholder, heading, Command Help anchor, accessible input name and description, keyboard focus, pointer caret positioning, native selection and replacement, long command scroll synchronization, Chromium IME composition and Unicode commit, contrast fallbacks, and 1200px, 360px, and 320px layouts. Typing sent zero requests. Analyze and Enter-to-Execute sent the exact draft, including whitespace and Unicode. Actual server syntax and semantic rejections left tasks and the counter unchanged. A successful Analyze also left both unchanged. |
| Full core browser script with Express and isolated MongoDB | 3 passed | Includes the focused check, LF/CRLF/CR paste rejection and feedback, and the existing 62-request core walkthrough with zero browser runtime exceptions. Real Analyze and Execute, stage rendering, exact raw paste submission, revision protection, list refresh, pagination, and Completed disclosure passed. The walkthrough injects selected failures and response ordering into the real application harness. Clipboard paste events use synthetic clipboard data. |
| Vite and backend restart browser suite with isolated MongoDB | 4 passed | Browser reload, graceful restart of the real backend entry point, preserved tasks and IDs, and existing browser/process cleanup checks passed. |
| Diff and protected-file checks | Passed | `git diff --check` passed. The backend, dependencies, grammar, generated files, approved reference, roadmap, and historical verification screenshots matched the baseline. The two existing browser scripts use the new heading assertion. |

The unit suite exercised the frontend fragment highlighter directly. The browser suites used the real Express app and MongoDB with synthetic task data in the isolated fixtures. All completed runs reported zero failing tests. Cleanup left zero guarded test databases and zero temporary browser profiles.

## Screenshots

- [Desktop, empty command input at 1200px](desktop-empty-command.png)
- [Desktop, highlighted command at 1200px](desktop-highlighted-command.png)
- [Narrow screen, highlighted console at 360px](narrow-highlighted-command.png)

## Independent review follow-up

Reproduced both findings on the original UI in Chrome 159.0.8154.60. Clicking inside the displayed priority in `مرحبا @high` put the native caret at offset 11 instead of 8. A capture of selected text also changed when the overlay was hidden, confirming that the colored overlay was painting over the native selection.

The overlay now follows the input's inherited base direction and paints underneath the input. The native control draws the caret and the selection, including dark ink on the existing pale selection background. Highlighting remains visible outside the selection and in valid commands with mixed-direction titles.

Using the same PowerShell setup and isolated MongoDB URI from [Reproduce](#reproduce), run the follow-up checks after building the frontend.

```powershell
node --test --test-name-pattern='TaskLang console polish review regressions' docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-demo/restart-check.mjs
```

| Rerun | Actual result |
| --- | --- |
| `npm.cmd --prefix frontend run lint` and `npm.cmd --prefix frontend run build` | Both passed. The production build used `VITE_API_URL=/api`. |
| `node --test frontend/tests/highlightCommand.test.mjs` | 7 passed. |
| Focused Chrome review case | Both subtests passed. Pointer clicks landed at the expected input offsets in Arabic- and Hebrew-leading drafts, an unfinished quoted title, and valid mixed-direction titles. The selected-text capture matched with the overlay visible and hidden. Clearing the selection restored the expected caret and highlighting, and replacing a selected priority preserved the rest of the draft. |
| Full core browser suite with Express and isolated MongoDB | 6 passed, including the review case and its two subtests. The original core walkthrough again reported zero browser exceptions across 62 API requests. The paste regression passed. |
| Vite and backend restart browser suite with isolated MongoDB | 4 passed. |
| `git diff --check` | Passed. |

All final reruns reported zero failures or skips. The standalone backend suites in the initial results table were from the original polish verification. Bidirectional layout and selection paint were exercised in Chrome. Other browser engines and the OS clipboard remain outside this follow-up's coverage.

## Branding, command guidance, and completed tasks

The supplied 1624 × 1624 transparent PNG was resized proportionally to a 96 × 96 lossless WebP (9,176 bytes). The header displays it at 28 × 28 CSS pixels beside **Todo++**. The browser favicon links to the same file. The built asset matched the source asset byte for byte. The historical visual reference matched its baseline.

**Press Enter to execute.** is the inline guidance and the input's accessible description. The header's native **Command help** disclosure contains the three existing examples until the full DSL Guide is integrated. Completed rows use status-scoped colors for their surface, text, badges, and status icon. The computed text contrast ranges from 4.52:1 for the title to 6.32:1 for the high-priority badge. Each row keeps full opacity, and reopening restores the pending palette.

With the same PowerShell setup and isolated MongoDB URI from [Reproduce](#reproduce), the following checks cover this update.

```powershell
npm.cmd --prefix frontend run lint
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run build
node --test frontend/tests/highlightCommand.test.mjs
node --test --test-name-pattern='TaskLang console polish|Todo\+\+ completed task presentation' docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-demo/restart-check.mjs
git diff --check
```

| Check | Actual result |
| --- | --- |
| Frontend lint, production build, and diff check | Passed. The frontend manifest and lockfile matched the baseline. |
| Highlighting unit tests | 7 passed. |
| Focused Chrome regressions | 5 passed. The browser decoded the transparent logo at 1200px, 360px, and 320px and confirmed the favicon URL refers to that same image. Command Help opened with Enter and closed with Space, retained focus, exposed its expanded state, and fit inside the 320px viewport. The input's accessible name and description and prior console behavior passed. |
| Full core browser suite with Express and isolated MongoDB | 7 passed. Verified the exact pending palette, all three completed priority palettes, completion and reopening through real TaskLang commands, and row styling in grouped, priority-filtered, status-filtered, paginated, and selected views. The replay also covered the earlier RTL and selection fixes, paste, server feedback, pagination, and Completed disclosure. The existing core walkthrough made 62 API requests with zero browser runtime exceptions. |
| Vite and backend restart suite with isolated MongoDB | 4 passed. |

The first focused run used a geometry assertion for the closed help panel. Chromium still reported its box while suppressing its rendering. The test now checks visibility and the expanded accessibility state. The final focused and full runs reported zero failures or skips.

- [Desktop at 1200px with the new header, console, and both task states](branding-task-states-desktop.png)
- [Narrow layout at 360px with Command Help open and both task states](branding-task-states-narrow.png)

The browser tests verify the favicon declaration and shared image in Chrome. The visible tab-strip favicon and cross-browser appearance remain outside the headless captures.

## Task indicators, priority alignment, and deadline urgency

The completed indicator uses a filled emerald circle and white check in the existing 19px footprint. The actual status supplies the visible **Pending** or **Completed** badge and the decorative indicator. The existing priority pills are centered vertically in each row and horizontally in a shared trailing column. The existing optional action slot follows the priority, so Cao's controls can use the same composition point when integrated. The overview still receives the same application date for Siêu's integration.

Deadline tones use calendar-day numbers derived from the persisted dates and the shared `Asia/Ho_Chi_Minh` date. The shared date clock schedules one timeout for the next application midnight and refreshes on visibility changes. A completed deadline inherits the muted metadata color and shows its absolute date. A pending deadline shows **Tomorrow**, **Today**, or **Overdue** beside its absolute date when applicable.

With the same Chrome and isolated MongoDB setup from [Reproduce](#reproduce), run these checks.

```powershell
npm.cmd --prefix frontend run lint
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run build
node --test frontend/tests/highlightCommand.test.mjs frontend/tests/deadlinePresentation.test.mjs
node --test --test-name-pattern='Todo\+\+ (completed task|deadline and priority) presentation' docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-demo/restart-check.mjs
git diff --check
```

| Check | Actual result |
| --- | --- |
| Frontend lint and production build | Passed. |
| Syntax highlighting and deadline unit tests | 11 passed, including 4 deadline tests covering null and completed deadlines, overdue through 4+ days remaining, month and year rollover, leap days, and the millisecond before and at Vietnam midnight. |
| Focused Chrome task presentation checks with isolated MongoDB | 2 passed. Verified status and deadline colors, matching icon and text tones, absolute dates, urgency labels, grouped and direct views, and real TaskLang completion and reopening. Priority centers and intrinsic pill widths passed at 1200, 360, and 320 CSS pixels, including wrapped titles and tags, with zero horizontal overflow. |
| Shared date rollover | The focused browser check used a deterministic page clock, invoked the scheduled midnight callback, and verified Today → Overdue, Tomorrow → Today, and the next day → Tomorrow. HTTP traffic and MongoDB task and counter snapshots matched before and after the clock change. |
| Full core browser suite with Express and isolated MongoDB | 8 passed, including earlier branding, guidance, highlighting, RTL caret alignment, selection contrast, pagination, disclosure, and server feedback. The existing walkthrough reported zero browser runtime exceptions across 62 API requests. |
| Vite and backend restart suite with isolated MongoDB | 4 passed. The rendered-card check now expects the exact title-case status labels and still compares stored task DTOs. |
| Contrast and diff checks | Passed. The new status badge text measured 5.36:1 and 6.26:1. The pending deadline text measured 4.76:1 to 8.31:1. The completed title and metadata measured 4.52:1 and 4.54:1. The historical reference matched its baseline byte for byte. |

The final runs reported zero test failures. The standalone backend suite was outside this round because the backend files matched the baseline. The prior evidence above is retained. Layout checks used Chrome on Windows. Other engines, a suspended tab resuming across real midnight, and the future action controls in the trailing column remain pending.

- [Desktop, pending urgency states and centered priority pills](deadline-priority-desktop.png)
- [Expanded Completed group and muted deadlines](deadline-completed-expanded.png)
- [360px narrow layout with wrapped titles and tags](deadline-priority-narrow.png)

## Final review corrections

- **P1, Enter during IME composition.** The prior composition handlers controlled overlay visibility, and the form could execute while a candidate was still being composed. Before the correction, the new Chromium regression reproduced a `POST /api/dsl/execute` when Enter was pressed during `add "日本語"`. The console now tracks composition synchronously and checks native keyboard composition information, including key code 229. The form blocks submission during the composition lifecycle and during the corresponding Enter press, including when a composition-end notification precedes Enter. The key's default behavior remains available for candidate confirmation.
- **P3, compact clear modifiers.** The display tokenizer treated `1no` as a single uncolored fragment in the valid command `edit 1no due`. The new display boundary separates a numeric ID from a following complete `no due` or `no tags`. Tests cover compact and spaced variants, incomplete and unknown fragments, and exact reconstruction of each draft.

With the Chrome and guarded MongoDB setup in [Reproduce](#reproduce), run these checks. Use a temporary `TODOPP_BROWSER_ARTIFACTS` directory for the captures.

```powershell
npm.cmd --prefix frontend run lint
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run build
node --test frontend/tests/highlightCommand.test.mjs frontend/tests/deadlinePresentation.test.mjs
node --test --test-name-pattern='TaskLang (IME Enter regression|console polish|paste regression)' docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-demo/restart-check.mjs
git diff --check
```

| Check | Actual result |
| --- | --- |
| Frontend lint and production build | Passed. |
| Syntax highlighting and deadline unit tests | 12 passed, including the new compact boundary regression. |
| Focused Chrome console and IME checks | 6 passed against Express and isolated MongoDB. Enter with `isComposing: true`, direct form submission during composition, commit, and cancellation generated zero Analyze or Execute requests and preserved task and counter snapshots. A separate Enter sent the exact Unicode command once, created one task, and advanced the counter once. Ordinary Enter subsequently executed `list`. |
| Full core browser suite | 9 passed against Express and isolated MongoDB. Includes the earlier raw paste, Unicode, RTL caret, selection, request locking, stale input, pagination, and disclosure checks. |
| Vite and backend restart suite | 4 passed against isolated MongoDB. |
| Diff and protected-file checks | Passed. The backend, grammar, approved reference, and existing screenshot evidence matched their starting versions. |

The standalone backend suite was skipped because no backend files were affected. The IME case uses Chromium DevTools composition and native keyboard events. A simulated early composition-end notification exercises event ordering, and cancellation is verified by its lifecycle event and restored draft. The replay does not exercise a physical OS IME candidate window or verify behavior in other browser engines.

## Owner acceptance and independent re-review

The owner accepted all three UI polish rounds and authorized publication. The final independent re-review returned **PASS**, closed **P1** (IME submission) and **P3** (compact syntax highlighting), and reported no new actionable findings.

| Independent check | Actual result |
| --- | --- |
| Frontend lint and production build | Passed. |
| Frontend unit tests | 12 passed. |
| Focused Chrome console regressions | 6 passed with Express and guarded MongoDB. |
| Full core Chrome browser suite | 9 passed with Express and guarded MongoDB. |
| Independent IME and grammar probes | Reproduced the original write with the hash-verified pre-fix console. On the corrected build, composing Enter, direct submission, early composition end, key code 229, and held-key repeats produced zero command requests or writes. A separate Enter submitted the exact Unicode draft once. The compact and spaced edit forms matched the server's Analyze tokens and preserved the exact draft. |
| Git diff and scope check | Passed. The five correction files matched the reviewed scope, and the other reviewed files and historical screenshots matched their prior hashes. |

The re-review reused the earlier **188 passing backend tests** and **4 passing Vite and backend restart checks**. Chromium DevTools exercised the composition and keyboard paths. Physical OS IME candidate windows and other browser engines remain unverified.

## Pending checks

- Chrome DevTools exercised the browser's composition path. Physical IME, OS clipboard, and other browser and device combinations were outside this run.
- Siêu's full DSL Guide can replace the temporary header disclosure when integrated. The console already displays the approved keyboard guidance.
- Hosted CI and the owner's final merge decision are pending. Local ANTLR regeneration was skipped. The grammar and generated artifacts matched the baseline.
