# CORE-15 Core Demo verification

**CORE-15 and the task card refinement are accepted.** The original local core verification passed on 2026-12-17. Independent focused follow-up returned **PASS** after the P2 backend cleanup correction. Khôi accepted the work and authorized publishing Step 8.6 for human PR review. Merge authorization remains pending. [Core Demo Ready checklist](../../plans/TEAM_ASSIGNMENT.md#core-demo-ready)

## Baseline and setup

| Item | Observed |
| --- | --- |
| Core-only merge | `a4e301844bc9e145ce5b817804054e53f671dd15` |
| PR #9 head | `2ff824e2d5cce28405e863a19ea309108ee38d97`. Git confirmed ancestry and recorded it as the merge's second parent. [PR #9](https://github.com/enemkayy/ppl-todo-app/pull/9) |
| Initial status | `main` was clean and current with `origin/main` after fetch and fast-forward-only synchronization. A separate sibling worktree, `../ppl-todo-app-core-demo`, started clean on `test/core-demo`. Both packages started without `node_modules`, and the worktree had no local environment files or frontend build. |
| Tools | Windows 11 Home, Git 2.53.0.windows.2, Node.js 24.14.1, npm 11.11.0, MongoDB server 8.3.1, mongosh 2.8.3, Chrome 159.0.8154.60, Java 25.0.2 LTS, ANTLR Tool and JavaScript runtime 4.9.2 |
| Local startup | Both lockfile installs passed. Startup used example-based settings and the frontend's `/api` base. `npm.cmd run dev` in the backend launched the watch entry point. The frontend's `npm.cmd run dev` launched Vite using the checked-in config with a temporary port and proxy destination override because the usual ports already had development listeners. Direct and proxied `/api/health` returned `{"ok":true,"data":{"status":"ok"}}`. Chrome displayed the approved browser title and the core page. [Local setup](../../../README.md#run-locally) |
| Hosted checks | Frontend lint and build, Backend tests, and ANTLR generation consistency each succeeded on both the PR head and merge commit. [PR run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49889837369) · [Post-merge run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49890403358) |

## Reproduce the checks

The plan was to establish the clean baseline, run the locked installs and regressions, replay the production-build browser check, verify the real startup and restart path, then audit cleanup and record the results. Starting from an up-to-date repository with `test/core-demo` available as a new branch name, create the worktree and install the locked packages.

```powershell
git worktree add -b test/core-demo ../ppl-todo-app-core-demo a4e301844bc9e145ce5b817804054e53f671dd15
Set-Location ../ppl-todo-app-core-demo
git status --short --branch
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
Copy-Item frontend/.env.example frontend/.env
```

The baseline contains the original browser regression. Run that script directly to replay the original two cases. Run the same commands from a worktree containing the CORE-15 verification changes to use the strengthened assertions and run [the restart check](restart-check.mjs). The backend fixture requires exactly the dedicated URI below as its input and chooses fresh guarded namespaces. The restart check reads the backend example, overrides its URI with the fixture's owned namespace, and sets loopback ports without relying on a local backend `.env`.

```powershell
Remove-Item Env:MONGODB_URI -ErrorAction SilentlyContinue
npm.cmd --prefix backend test
npm.cmd --prefix frontend run lint
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run build

$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
$env:TODOPP_CHROME = '<path to your Chrome or Chromium executable>'
npm.cmd --prefix backend test
node --test docs/verification/core-frontend/browser-check.mjs
node --test docs/verification/core-demo/restart-check.mjs
Remove-Item Env:MONGODB_URI

$env:ANTLR_JAR = '<path to the ANTLR 4.9.2 complete JAR>'
npm.cmd --prefix backend run generate:antlr
git diff --exit-code HEAD -- backend/src/dsl/grammar backend/src/dsl/generated docs/references/ui-reference.png
git diff --check
```

To repeat the npm startup walkthrough on free default ports, follow the root README's two `npm run dev` commands with a separate disposable demo database you own. Before starting the backend, replace the example URI with that database's URI. With occupied default ports, use an isolated backend port in the copied example and pass `-- --config <temporary-config>` to the frontend's `npm run dev`. Import the checked-in Vite config in that temporary config, preserve its settings, and override `server.port` and the `server.proxy['/api']` destination. The repeatable restart check selects its own ports and uses the same Vite config with these inline overrides. Browser PNGs are written to ignored build directories by default. Set `TODOPP_BROWSER_ARTIFACTS` to redirect them. [Browser setup](../core-frontend/README.md#reproduce-the-checks)

## Acceptance results

| Check | Status | Observed evidence |
| --- | --- | --- |
| Clean checkout and app startup | Pass | Clean worktree, independent `npm ci` installs, documented npm dev startup, direct and proxy health, approved browser title, core page and task console. |
| Backend and contract regression | Pass | Default suite **147 passed, 41 skipped**. MongoDB suite **188 passed, 0 skipped**. Both had zero failures, cancellations, and TODOs. All 43 A01–D14 and nine E01–E09 scenario IDs were present and passed with MongoDB enabled. All eight HTTP routes were exercised. Coverage included shared validation and Task Service behavior, actual analysis artifacts, concurrent allocation, counter exhaustion and non-reuse, restart, and failure snapshots. [Routes](../../API_SPEC.md#routes) · [Scenario inventory](../../DSL_SPEC.md#planned-tests) |
| Lint, build, generation, and diff checks | Pass | Frontend lint and production build passed. The ANTLR 4.9.2 JAR matched SHA-256 `bb117b1476691dc2915a318efd36f8957c0ad93447fb1dac01107eb15fe137cd`. Regeneration produced all seven artifacts with no tracked diff. `git diff --check` passed. |
| TaskLang and analysis in Chrome | Pass | Both original browser cases passed on the clean baseline. The strengthened replay also passed both cases. Its main walkthrough made 62 API requests and had zero runtime exceptions. All eight console commands, all four real analysis stages, lexical/syntax/semantic diagnostics, a recovered tree, unavailable artifacts, and MongoDB execution failure were exercised. Analyze and invalid inputs preserved task and counter snapshots. Multiline LF, CRLF and CR paste was rejected. An exact valid command with whitespace, Unicode and escapes reached both endpoints. |
| Core list, filters and accessibility | Pass | Both groups at 0, 1, 10, 11, 20 and 21 tasks. Exact ascending traversal of all 121 IDs in each group over 13 pages. Ten-task limits, matching ranges, compact controls, disabled boundaries and independent positions. Completed collapsed initially and restored its page when reopened. Zero completed used a static label. DSL status, priority and combined criteria, direct selection and Return to All passed. Core state kept full-collection counts under filtering and selection. Keyboard operation, visible focus, accessible labels, current page, expanded state and the 360px layout passed. Navigation and disclosure made zero API requests and left tasks and counters unchanged. |
| Mutation, refresh and stale responses | Pass | All five TaskLang mutations reset the task view after success. Failed commands preserved it. The walkthrough distinguished initial loading, empty collection, empty filter, selected view, load failure, and stale list. A successful mutation with a failed refresh retained success. Read-only retry issued one GET and clamped both pages after the result set shrank. Duplicate submissions, restored text with stale revisions, delayed reads, and a successful mutation with stale console output were exercised. |
| Real browser reload and backend restart | Pass | Two Chrome cards survived both a reload and a new process with identical MongoDB snapshots. `#1` Review Core Demo was completed/high, due 2027-01-20, tagged school/demo. `#2` Prepare slides was pending/low, with no deadline and tag slides. The supervised backend closed via IPC, exited with code 0 and no signal, and its listener refused connections before restart. The next create received `#3`. After removal of `#2`, a create received `#4`; the stored counter was 4 and IDs were 1, 3, 4. Analyze of `done 3` passed. A separate real REST deletion then removed `#3`, and browser Execute rejected the unchanged command without further changes to tasks or counters. |
| Resource cleanup | Pass | Normal exit, failed Chrome launch, aborted browser polling, and a closed page DevTools target were exercised. Backend cancellation cases also covered a stalled HTTP body and both test timeout and assertion failure. See the cleanup notes below. |
| CORE-15 acceptance | Pass | Independent focused follow-up returned **PASS**. Khôi accepted CORE-15 and the task card presentation refinement. |
| Full MVP | Pending | E04/E05 passed at Task REST and TaskLang parity. Full browser GUI workflows and integrated form, overview, toolbar, guide, row actions and deletion confirmation remain pending. The finished GUI needs its own pagination/disclosure and shared-state checks. Dedicated MongoDB CI, CORE-16, CORE-17, and Gates 5–6 remain pending. |

The production-build walkthrough serves the Vite bundle and real Express routes with MongoDB. It deliberately gates or replaces list responses for failures and ordering, injects one semantic lookup exception, and dispatches synthetic clipboard events. A real MongoDB collection validator rejected a write with code 121 after ID allocation, which left the expected counter gap. The supplementary callback checks use browser inspection bindings for REST integration. The restart walkthrough uses Vite's actual development server and proxy, the production Express entry point in a child process, and MongoDB throughout.

### Cleanup and corrections

- The browser driver verifies process close, DevTools port refusal, and deletion of its owned profile. The MongoDB fixture closes its HTTP listeners and writers before dropping each owned namespace and checks that no collections remain. Both application server runs exited gracefully. The Vite listener closed. The npm watch smoke used process-tree cleanup limited to the two launched command trees.
- During harness development, comparison of a nested error object misread a confirmed `ECONNREFUSED` as an assertion failure. The fixture preserved three namespaces. The comparison now checks the error code. The named profiles and namespaces were removed after verifying process exit and listener refusal. A second harness issue came from matching untrimmed button text. The walkthrough now waits for the enabled control and matches its trimmed label. All affected checks passed again. No product defect was found.
- The closed-page probe exercised cleanup through the browser-level DevTools connection. Browser process forced-termination and unconfirmable shutdown paths are outside the exercised cases. The fixture retains the namespace if writer shutdown cannot be confirmed.

## Demo walkthrough

Use a fresh disposable database and start both apps with the [local setup instructions](../../../README.md#run-locally). Open the core page in Chrome.

1. Enter `add "Review Core Demo" @high due 2027-01-20 #school #demo`. Click **Analyze** and read Tokens, Parse Tree, Abstract Syntax Tree, and Semantic Analysis. Verify the task list is still empty. Click **Execute** to create task 1.
2. Execute `add "Prepare slides" @low #slides`, `list`, and `show 1`. Use **Return to All** from the selected card. Execute `edit 1 "Present Core Demo"`, then `done 1` and verify the Completed count. Expand, collapse, and expand **Completed tasks**. Execute `filter completed @high` to show the task directly.
3. For pagination, execute `add "Practice task"` ten times, waiting for each submission to finish. The original pending task plus these ten give two Pending pages. Execute `list`, use **Next** and **Previous**, and toggle Completed while on Pending page 2. The automated walkthrough demonstrates independent multipage traversal in both groups.
4. Try `list;` for a lexical error, Analyze a blank command for a syntax error and recovered tree, and try `add "" @urgent` for semantic diagnostics. The task data stays the same.
5. Reload the page, stop the owned backend, then start it with the same URI and reload again. Execute `show 1` to confirm its ID, title and metadata. Execute `reopen 1`, `remove 2`, and another `add "After restart"`. In this walkthrough the new task is #13, which confirms the counter continued after deletion and restart.

### Screenshots with synthetic data

- [Four analysis stages after Analyze](desktop-tasklang-details.png)
- [Rejected multiline paste preserves the previous draft](multiline-paste-rejected.png)
- [Pagination and expanded Completed at 360px](narrow-core-pagination.png)
- [Task IDs and metadata after a real backend restart](after-backend-restart.png)

## Task card presentation follow-up

The baseline results and screenshots above predate the task card refinement. The follow-up ran on the local `test/core-demo` working tree based on `a4e301844bc9e145ce5b817804054e53f671dd15`. It gives each tag its own tinted badge and adds a decorative calendar beside the existing deadline text. The task card retains its numeric ID, title, status, priority badge, and supplementary action slot.

| Refined frontend check | Result |
| --- | --- |
| `npm.cmd --prefix frontend run lint` and `npm.cmd --prefix frontend run build` | Both passed. |
| `node --test docs/verification/core-frontend/browser-check.mjs` | 2 passed. The main walkthrough made 62 API requests and reported zero runtime exceptions. Both groups traversed all 121 IDs in order. Local navigation and Completed disclosure made zero API requests and left tasks and counters unchanged. |
| `node --test docs/verification/core-demo/restart-check.mjs` | 3 passed, including the real browser reload and backend restart, Chrome startup failure, and interrupted check with a closed page. |
| Focused card check in Chrome | 1 passed against the production build and isolated MongoDB. Checked separate badges, cards with and without deadlines or tags, a completed card, calendar accessibility, and priority and status labels. A single 61-character tag body fit on one line at 1200px and wrapped to three lines at 360px and 320px. No tag clipping, horizontal overflow, or runtime exceptions were observed. |

To reproduce the card sample, execute the following lines individually in the console on a fresh isolated database. Expand **Completed tasks**, then inspect at 1200px, 360px, and 320px.

```text
add "Prepare project presentation" @high due 2027-01-20 #school #demo #interdisciplinarypresentationrehearsalchecklistforthedemoteam
add "Select demo examples" @medium #tasklang #slides
add "Check the projector"
add "Review ANTLR documentation" @low due 2027-01-18
done 4
```

- [Refined task cards at 1200px](task-card-desktop.png)
- [Refined task cards at 360px](task-card-narrow.png)

Visual checks used Chrome 159 on Windows at the stated viewport widths. Supplementary row controls and cross-browser visual checks remain pending.

## Independent review follow-up

The initial independent review returned a conditional pass and identified one P2 issue in backend process cleanup. The focused follow-up returned **PASS** and confirmed the finding was resolved. The browser, restart, and full backend suite results below were produced by local verification runs.

The restart check now shares one bounded shutdown attempt with fixture teardown. It requests IPC shutdown and waits up to eight seconds for process exit and both output streams. On timeout it sends `SIGKILL` only to the still-running child it started, then waits up to another eight seconds. The MongoDB fixture can drop its owned namespace after the process and streams finish and the health listener refuses connections. If the harness cannot confirm those conditions, teardown releases its local handles and reports failure so the namespace is preserved. The real restart still requires an IPC-requested exit with code 0 and no signal.

The focused probe uses an owned child that holds a real MongoDB connection and an HTTP listener open after IPC disconnection. It verified the recorded `SIGKILL` exit, the missing process, and the closed listener. The probe also verified that `stop()` rejected the forced exit as a graceful restart. In an earlier run, a combined child-process `close` wait timed out on Windows and the fixture retained the probe namespace. The final harness observes process exit and each output stream independently. The retained namespace was removed after confirming the owned writer and listener were gone.

| Command or check | Rerun result |
| --- | --- |
| `node --test --test-name-pattern='backend teardown terminates' docs/verification/core-demo/restart-check.mjs` | 1 passed |
| `node --test docs/verification/core-demo/restart-check.mjs` | 4 passed, including the real graceful restart and stalled-child probe |
| `node --test docs/verification/core-frontend/browser-check.mjs` | 2 passed, with 62 API requests and zero runtime exceptions in the main walkthrough |
| `npm.cmd --prefix backend test` with `MONGODB_URI` unset | 147 passed, 41 skipped |
| `npm.cmd --prefix backend test` with the dedicated test URI | 188 passed, zero skipped |
| `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build`, and `git diff --check` | Passed |

After the reruns, no owned verification processes, Chrome profiles, or guarded MongoDB namespaces remained. CORE-16, CORE-17, supplementary GUI acceptance, dedicated MongoDB CI, and Gates 5–6 remain pending.

## Publication candidate

`frontend/vite.config.js` matched the core-only baseline byte for byte. A local Chrome smoke check used the approved Vite port `5173` and its configured proxy to `http://localhost:3000`. Direct and proxied health passed, and Chrome displayed a task from the guarded MongoDB namespace through the default proxy. The smoke check used IPv4 loopback so the existing IPv6 development listener could stay running.

The publication candidate passed local frontend lint and build, both backend suites (147 passed with 41 skipped by default and 188 passed with MongoDB), both core browser cases, and ANTLR 4.9.2 regeneration with byte-identical artifacts. The first restart-suite run timed out waiting for the initial page. Two standalone reruns passed all four cases without harness changes. These local results are separate from the independent focused PASS and the PR's hosted checks.
