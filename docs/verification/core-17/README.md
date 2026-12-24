# CORE-17 Full MVP verification

**Implementation verification passed locally.** The implementation replay matched the 272 passing tests accepted in CORE-16 and passed the clean setup, dedicated MongoDB job commands, and Full MVP demo. [Accepted CORE-16 evidence](../core-16/README.md#independent-verification-and-owner-acceptance) · [Implementation results](#commands-and-measured-results)

**Independent local review returned PASS** with no actionable findings and reproduced 272 passing tests with zero failures, skips, or cancellations. Nguyen Minh Khoi authorized preparation for publication. After all four hosted jobs passed on the corrected PR head, he accepted CORE-17, Gates 5–6, and the Full MVP. [Independent review](#independent-local-review) · [Final owner acceptance](#final-owner-acceptance) · [Full MVP checklist](../../plans/TEAM_ASSIGNMENT.md#full-mvp-ready)

## Candidate and plan

Khôi owns CORE-17 on `test/full-mvp`. The branch started clean at `7fe918bac131565c44f2af1de291ba0bf6fac48b`. The accepted main baseline `502b66f7c72e7f04d9a9526690b032589fabaaa4` is an ancestor. Gates 1–4, the Core Demo, supplementary GUI delivery, and the independent CORE-16 pass supplied the accepted prerequisites. Gate 5 depends on Gate 4. Gate 6 depends on Gates 4 and 5 and includes hosted MongoDB CI. [Roadmap](../../../TASKS.md#dependency-order-and-acceptance) · [Team task inventory](../../plans/TEAM_ASSIGNMENT.md#task-inventory)

The plan was to add the database job, replay the accepted language, REST, storage, and integrated browser suites from clean locked installs, verify the real startup and demo, then record local evidence against the product and gate requirements. Existing executable suites covered the product scenarios. A separate local browser replay exercised the actual setup and demo commands.

Verification ran on Windows 11 26H2 build `26300.10251` with PowerShell, Git `2.53.0.windows.2`, Node.js `24.14.1`, npm `11.11.0`, Chrome `159.0.8154.113` headless, MongoDB `8.3.1`, Java `25.0.2`, and `actionlint 1.7.12`. The application timezone was `Asia/Ho_Chi_Minh`.

## Acceptance matrix

| Requirement | Local evidence | Result |
| --- | --- | --- |
| PPL language pipeline and all eight commands | Replayed A01–A16, B01–B05, C01–C08, D01–D14, and E01–E09. The engine suites covered ANTLR import and EOF, diagnostics, raw AST, semantics, normalization, and interpreter dispatch. All eight commands also passed through real Express and MongoDB and through the rendered console. [Planned cases](../../DSL_SPEC.md#planned-tests) · [Backend suites](../../../backend/tests) · [Browser walkthrough](../core-frontend/browser-check.mjs) | Pass |
| Language and data boundaries | Verified CR/LF, adjacency and trailing input, escapes, duplicate tags and singleton modifiers, safe integer IDs, week-to-day limits, Gregorian year and leap-day limits, timezone midnight, and resolved deadline, omission, and explicit clear through dispatch. Verified 200/201 Unicode title cases in the language and task paths, GUI, and Mongoose create/update. [DSL boundaries](../../DSL_SPEC.md#additional-boundary-checks) · [REST tests](../../../backend/tests/integration/taskApi.test.js) · [Persistence tests](../../../backend/tests/integration/persistence.test.js) · [Form browser](../gui-task-form/browser-check.mjs) | Pass |
| Four real analysis stages, diagnostics, and read-only Analyze | Browser and REST compared stage statuses and artifacts for valid, lexical, syntax, and semantic cases, including EOF, recovered parse trees, partial artifacts, and ordered diagnostics. Valid Analyze and invalid DSL or task requests preserved raw task and counter snapshots. Stale Analyze data was rejected on Execute against current data. E08 confirmed a real MongoDB insert failure retains the four passed stages and the designed ID gap. [DSL REST tests](../../../backend/tests/integration/dslApi.test.js) · [Browser walkthrough](../core-frontend/browser-check.mjs) · [Restart browser](../core-demo/restart-check.mjs) | Pass |
| REST contract, shared service, and persistence | Verified all eight routes, DTO shape including timestamps, statuses, CORS and input and error envelopes, masked infrastructure failure, and actual zero-match writes. Verified unique IDs and counter readiness, invalid request no-writes, concurrent allocation, exhaustion, and post-failure gaps. Verified task data, ID continuity, and no reuse after browser reload and real backend restart using MongoDB. [API contract](../../API_SPEC.md) · [Architecture](../../ARCHITECTURE.md#storage-and-concurrency) · [Backend integration](../../../backend/tests/integration) · [Restart browser](../core-demo/restart-check.mjs) | Pass |
| Integrated Create and Edit, Complete and Reopen, and Delete | Replayed FORM-01–05 and ACT-01–06. Verified defaults, changed fields, explicit clears, validation, focus management and native input, status-only updates, menu keyboard behavior, delete Cancel and Escape without writes, and confirmed deletion of the intended ID. [Forms](../gui-task-form/browser-check.mjs) · [Actions](../gui-task-actions/browser-check.mjs) · [Action component](../gui-task-actions/component-check.mjs) | Pass |
| E04/E05 and shared view and write transitions | GUI create appeared in TaskLang `show`. GUI Edit updated the same TaskLang-created ID and normalized data. View resets applied to both mutation surfaces. Committed success remained visible through request failure and GET-only retry. Failed mutations kept view, criteria, pages, and disclosure. Delayed collection, filter, or console responses could not supersede newer state. [E04/E05 browser](../gui-task-form/browser-check.mjs) · [Core state replay](../core-frontend/browser-check.mjs) · [Dashboard](../gui-dashboard/browser-check.mjs) · [Actions](../gui-task-actions/browser-check.mjs) | Pass |
| Overview, current date, and guide | Replayed DASH-01–06. Verified the Vietnam midnight boundary, full-collection date/count/progress presentation, loading and unavailable states, status and priority filters, guide coverage and accepted examples using real Analyze, and keyboard dismissal with focus return. [Dashboard and guide](../gui-dashboard/browser-check.mjs) · [Deadline browser](../core-frontend/browser-check.mjs) | Pass |
| Pagination boundaries and ordering | Tested 0, 1, 10, 11, 20, and 21 and 121 tasks per group. Traversed ascending IDs with every task exactly once. Verified independent pages, accurate ranges and counts, compact controls, Previous/Next disabled at bounds, and zero- or one-page navigation hidden. [Browser walkthrough](../core-frontend/browser-check.mjs) | Pass |
| Completed disclosure and direct access | Verified initial collapse, matching count, retained page after collapse and reopen, All and priority-only grouping, no interactive toggle for zero completed matches, no group in Pending-only, and direct Completed-only and `show` views with action controls. [Core views](../core-frontend/browser-check.mjs) · [Action views](../gui-task-actions/browser-check.mjs) | Pass |
| Filtering, overview invariants, and request safety | Status and priority criteria applied before pagination. GUI changes, `list`, `filter`, `show`, and Return to All used the same view state. Full-collection statistics stayed stable on pages, filters, disclosure, and selected tasks. Navigation and disclosure sent zero requests and preserved tasks and counters. Analyze preserved visible IDs, criteria, pages, and disclosure. [Core views](../core-frontend/browser-check.mjs) · [Dashboard](../gui-dashboard/browser-check.mjs) | Pass |
| Loading, empty, stale and error states, and page clamping | Verified loading, initial load failure and retry, empty collection and filter, same-view read/retry clamping, and successful reset to All with pages at 1 and Completed collapsed. Verified separate mutation success and failed-refresh feedback, and request overlap and duplicate suppression. [Core views](../core-frontend/browser-check.mjs) · [Forms](../gui-task-form/browser-check.mjs) · [Actions](../gui-task-actions/browser-check.mjs) | Pass |
| Approved UI and accessibility | Browser exercised native keyboard operation, visible focus, accessible group and page names, current and expanded states, modal focus, hidden content, status and error cues, and 1200, 360, and 320 CSS pixels where applicable. Core console polish covered caret, Unicode, paste, IME, and contrast. The reference image matched its original bytes. Frontend lint and build passed. [UI design](../../../DESIGN.md) · [Core browser](../core-frontend/browser-check.mjs) · [Action layouts](../gui-task-actions/browser-check.mjs) · [Guide layouts](../gui-dashboard/browser-check.mjs) | Pass |
| Gate 6 setup, generation, and demo | Clean lockfile installs, README environment examples, backend dev and production scripts, Vite proxy, direct and proxied health, real browser REST, all regression suites, verified ANTLR JAR and generated artifacts, and the disposable Full MVP demo passed. [Commands](#commands-and-measured-results) · [Demo](DEMO.md) | Pass locally |
| Gate 6 hosted CI and final acceptance | Independent local review returned PASS. All four jobs passed on the corrected PR head after the initial MongoDB service failure. Nguyen Minh Khoi accepted CORE-17, Gates 5–6, and the Full MVP. [Hosted verification](#successful-hosted-verification) · [Final owner acceptance](#final-owner-acceptance) | Accepted |

## MongoDB CI

`Backend tests with MongoDB` runs separately on `ubuntu-22.04` with the official `mongo:8.3.1` service. That tag matches the verification server and is compatible with the project's Mongoose 9 pin. The service only publishes its port on runner loopback. The container health check uses `mongosh` and the runner uses Mongoose to ping the exact guarded test URI after `npm ci`. Both runner steps require the exact URI, and `npm test` runs the existing full backend glob with its guarded REST and persistence fixtures. Explicit Bash propagates a failed `npm test` through the TAP output filter. The filter requires a nonempty test summary with zero skips and TODOs. The job uses the service without credentials or repository secrets. The `main` PR/push triggers, default backend job, frontend checks, Node.js 24, and the ANTLR 4.9.2 job are preserved. [Workflow](../../../.github/workflows/ci.yml) · [Official image tag](https://hub.docker.com/layers/library/mongo/8.3.1/images/sha256-b023c269febdad6a67431d3faff91b88f2000f466f1d4aae303445fb724a785b) · [Mongoose compatibility](https://mongoosejs.com/docs/compatibility.html) · [Fixture safeguards](../../../backend/tests/fixtures/README.md)

Ran `actionlint -color=false .github/workflows/ci.yml` with `actionlint 1.7.12` and obtained exit 0. Used Git Bash to check and run the two complete `run:` blocks extracted from the MongoDB job. The native 8.3.1 service returned `ok:1` for the same `mongosh` health expression, the runner-side Mongoose ping passed, and the strict test command passed 188 tests. Missing and disallowed URIs exited 1. A local readiness probe redirected to unused loopback port `27019` exited 1 with `ECONNREFUSED`. The original TAP filter rejected the default run's 41 skips and a missing summary. A failing upstream process with a passing TAP summary also exited 1 under `pipefail`.

Docker Desktop's Linux engine was unavailable during implementation verification. Those checks covered static workflow validation and native MongoDB execution.

### Hosted failure and runner correction

On December 24, 2026, PR #17's initial hosted run on `e36f86e4ae810b6f486d9f2f5ccf038b7d08392c` passed Frontend lint and build, Backend tests, and ANTLR generation consistency. The MongoDB job pulled `mongo:8.3.1` successfully and failed at **Initialize containers**, before checkout, the readiness step, or any tests. The container log recorded fatal startup message `12257600` and identified the Linux 6.19+ incompatibility. [Initial workflow run](https://github.com/enemkayy/ppl-todo-app/actions/runs/51627935215) · [Failed job log](https://github.com/enemkayy/ppl-todo-app/actions/runs/51627935215/job/159579775673)

The job log identifies `ubuntu-latest` as Ubuntu 26.04 image `20261214.36.1`. Its published image manifest lists Linux 7.0.0. MongoDB 8.3.1 belongs to the 8.3.0–8.3.8 range that exits on Linux 6.19 and later because of the vendored TCMalloc compatibility issue. The Ubuntu 22.04 image `20261213.390.1` lists kernel `6.8.0-1077-azure`, below that cutoff. The correction pins only `backend-mongodb` to `ubuntu-22.04` and retains `mongo:8.3.1` and its startup safeguards. [Failing runner image](https://github.com/actions/runner-images/blob/ubuntu26/20261214.36/images/ubuntu/Ubuntu2604-Readme.md) · [Ubuntu 22.04 runner image](https://github.com/actions/runner-images/releases/tag/ubuntu22%2F20261213.390) · [SERVER-121912](https://jira.mongodb.org/browse/SERVER-121912) · [MongoDB production notes](https://www.mongodb.com/docs/manual/administration/production-notes/#platform-support-notes)

The pin is temporary. GitHub began deprecating Ubuntu 22.04 on September 17, 2026, has scheduled brownouts starting March 23, 2027, and plans to retire the runner on April 17, 2027. Move the job to a supported runner and MongoDB combination before the brownouts. [GitHub runner deprecation schedule](https://github.com/actions/runner-images/issues/14254)

For the correction, `actionlint -color=false .github/workflows/ci.yml` passed with version 1.7.12. A clean checkout with the corrected workflow passed the locked backend install, the exact `mongosh` health expression, and both MongoDB `run:` blocks against native MongoDB 8.3.1. The strict run reported **188 passed, 0 failed, 0 skipped, 0 cancelled, 0 TODOs**. The separate default `npm test` run reported 147 passed and the expected 41 skips. Missing or disallowed URIs, an unreachable MongoDB instance, unexpected skips or TODOs, and missing or empty TAP summaries all failed as intended. An upstream failure still propagated its exit code through a passing-looking summary. Docker Desktop's Linux engine was unavailable locally. The subsequent hosted run verified service startup on the corrected PR head. [Hosted verification](#successful-hosted-verification)

### Successful hosted verification

All four jobs in PR #17's corrected hosted run passed on the verified head `af7c5734e650fe53d7e0356098bc7fbd9725135c`. [GitHub Actions run](https://github.com/enemkayy/ppl-todo-app/actions/runs/51630835243) · [PR #17](https://github.com/enemkayy/ppl-todo-app/pull/17)

| Hosted job | Result |
| --- | --- |
| Frontend lint and build | Passed. |
| Backend tests | 147 passed, 41 expected MongoDB-dependent skips, zero failures, cancellations, or TODOs. [Job log](https://github.com/enemkayy/ppl-todo-app/actions/runs/51630835243/job/159589437864) |
| Backend tests with MongoDB | The `mongo:8.3.1` service initialized and reported healthy on Ubuntu 22.04. Runner-side readiness passed. The suite reported **188 passed, 0 failed, 0 skipped, 0 cancelled, 0 TODOs**. [Job log](https://github.com/enemkayy/ppl-todo-app/actions/runs/51630835243/job/159589437435) |
| ANTLR generation consistency | Passed. |

The hosted counts are separate from the independent local replay of 272 comparable tests. The Ubuntu 22.04 pin remains temporary under the deprecation schedule above.

## Commands and measured results

The detached checkout was created from the starting SHA and received the candidate workflow before testing. Both packages were installed from their committed lockfiles. The checkout initially had neither package's `.env`, `node_modules`, nor a frontend build. The frontend environment example was copied before lint and build. The backend example was copied for the startup walkthrough after the default and MongoDB backend suite runs. Startup used the documented MongoDB, origin, port, timezone, and API URL variables.

From the repository root in PowerShell, create the isolation worktree and copy the candidate workflow. Run the install and regression commands from the isolated checkout. `$verificationTree` and `$run` are temporary paths. The captured Bash file contains the two MongoDB job `run:` blocks, in order and without YAML indentation.

```powershell
git worktree add --detach $verificationTree 7fe918bac131565c44f2af1de291ba0bf6fac48b
Copy-Item .github/workflows/ci.yml (Join-Path $verificationTree '.github/workflows/ci.yml')
Set-Location $verificationTree
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
Copy-Item frontend/.env.example frontend/.env
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
node --test --test-reporter=tap 'frontend/tests/*.test.mjs'
Remove-Item Env:MONGODB_URI -ErrorAction SilentlyContinue
npm.cmd --prefix backend test
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
mongosh --quiet --eval 'quit(db.adminCommand({ ping: 1 }).ok === 1 ? 0 : 1)'
Push-Location backend
& 'C:/Program Files/Git/bin/bash.exe' --noprofile --norc -e -o pipefail -n "$run/mongo-ci.sh"
& 'C:/Program Files/Git/bin/bash.exe' --noprofile --norc -e -o pipefail "$run/mongo-ci.sh"
Pop-Location
$env:TODOPP_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:TODOPP_BROWSER_ARTIFACTS = Join-Path $run 'browser-artifacts'
$browserChecks = @(
  'docs/verification/core-frontend/browser-check.mjs'
  'docs/verification/gui-task-form/browser-check.mjs'
  'docs/verification/gui-dashboard/browser-check.mjs'
  'docs/verification/gui-task-actions/component-check.mjs'
  'docs/verification/gui-task-actions/browser-check.mjs'
  'docs/verification/core-demo/restart-check.mjs'
)
node --test --test-concurrency=2 --test-reporter=tap @browserChecks
```

| Suite | Passed | Failed | Skipped | Cancelled | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| Default backend (separate database-independent run) | 147 | 0 | 41 | 0 | 0 |
| Full backend with MongoDB | 188 | 0 | 0 | 0 | 0 |
| Frontend unit and component | 44 | 0 | 0 | 0 | 0 |
| Core frontend and UI Polish browser | 9 | 0 | 0 | 0 | 0 |
| GUI forms browser, including E04 and E05 | 11 | 0 | 0 | 0 | 0 |
| Dashboard and DSL Guide browser | 3 | 0 | 0 | 0 | 0 |
| GUI task actions component browser | 1 | 0 | 0 | 0 | 0 |
| GUI task actions browser with MongoDB | 12 | 0 | 0 | 0 | 0 |
| Real Vite, reload, backend restart, and teardown | 4 | 0 | 0 | 0 | 0 |
| **Comparable CORE-16/CORE-17 total** | **272** | **0** | **0** | **0** | **0** |

The 272 comparable results match the accepted CORE-16 counts with no test changes. The database-independent run intentionally skipped the 41 MongoDB-dependent cases. The dedicated job's local replay ran all 41. Both `npm ci` commands returned exit 0 with zero reported vulnerabilities, lint exited 0, and Vite 8.4.3 built the frontend. The core walkthrough logged zero runtime exceptions across 62 API requests. The browser group checked actual Express routes and isolated MongoDB. Controlled delays and fault injection were used where needed for error and race scenarios. The 320 px dashboard and 360 px pagination captures were inspected.

### Pinned ANTLR generation

```powershell
$env:ANTLR_JAR = Join-Path $run 'antlr-4.9.2-complete.jar'
curl.exe --fail --silent --show-error --location --retry 3 --proto '=https' `
  https://www.antlr.org/download/antlr-4.9.2-complete.jar --output $env:ANTLR_JAR
Get-FileHash -Algorithm SHA256 -LiteralPath $env:ANTLR_JAR
npm.cmd --prefix backend run generate:antlr
git diff --exit-code -- backend/src/dsl/generated
git status --porcelain -- backend/src/dsl/generated
```

The computed SHA-256 was `bb117b1476691dc2915a318efd36f8957c0ad93447fb1dac01107eb15fe137cd`, matching the pinned CI checksum. The generator reported tool version **4.9.2** and wrote **seven artifacts**. Both Git checks showed no generated changes. The committed runtime remained pinned to `4.9.2` and passed its smoke tests.

### README startup and demo

The standalone `mongod --bind_ip 127.0.0.1 --port 27018 --dbpath $demoData` used a new data directory and `mongodb://127.0.0.1:27018/todopp_demo`. The default application ports were already occupied. The replay used backend `13000` and Vite `15173` with the checked-in Vite config imported through a temporary config that set the proxy destination. Existing localhost listeners were left running. `npm.cmd run dev` and `npm.cmd start` from `backend/`, and `npm.cmd run dev -- --config $demoViteConfig` from `frontend/`, started successfully. Direct and proxied `/api/health` matched the expected JSON, `/api/tasks` started empty through the proxy, and Chrome loaded the dashboard and used the live REST endpoints.

The walkthrough exercised all eight commands, valid Analyze with all stages passed, lexical/syntax/semantic Analyze errors with equal raw task and counter snapshots, and GUI/TaskLang edits and status changes. The 23-task seeded view showed independent pages and retained Completed disclosure position. Browser reload and a fresh backend process preserved data and IDs. The demo ended with one TaskLang remove and one confirmed GUI delete. This replay is additional setup evidence outside the 272 automated regression count. [Reproduce the Full MVP demo](DEMO.md)

## Findings, snapshot integrity, and cleanup

No actionable application defect surfaced. The scoped changes are CI and evidence. Application logic, the API and language specifications, TaskLang grammar and generated files, package manifests, lockfiles, and the approved UI reference match the starting commit. The reference Git blob is `3f1fb80c86d1f1428056a4d1c71e977b189b9c9f`.

The 173 tracked files in the test checkout had matching before/after SHA-256 manifests, including the candidate workflow. After overlaying the final documentation, the 175-file candidate inventory matched the working tree. Of those files, 174 matched byte-for-byte. `CLAUDE.md` matched after CRLF-to-LF normalization under `.gitattributes`. Source, configuration, and executable checks matched throughout. The browser and HTTP fixture teardown probes confirmed owned listeners and processes exited. Preflight and post-run checks found zero `^todopp_test_[0-9a-f]{32}$` MongoDB namespaces and zero `todopp-browser-*` profiles. The demo MongoDB data directory was removed and the owned ports were clear. The temporary checkout was removed after the comparisons.

### Changed files

| File | Purpose |
| --- | --- |
| [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) | Adds the isolated, readiness-checked MongoDB job and strict backend result check. |
| [`README.md`](../../../README.md) | Updates verified setup, test and CI instructions, and CORE-17 status. |
| [`TASKS.md`](../../../TASKS.md) | Records local Gate 5–6 evidence and outstanding acceptance. |
| [`docs/verification/core-17/README.md`](README.md) | Records acceptance coverage, commands, results, and handoff. |
| [`docs/verification/core-17/DEMO.md`](DEMO.md) | Provides a repeatable presentation walkthrough with a disposable database. |

## Independent local review

The independent local review returned **PASS** with no actionable findings. The reviewer inspected the five-file candidate on `test/full-mvp` at `7fe918bac131565c44f2af1de291ba0bf6fac48b` and reran verification from a separate checkout using fresh lockfile installs.

| Independent check | Result |
| --- | --- |
| Comparable CORE-16 regression | 188 MongoDB-enabled backend, 44 frontend unit and component, and 40 browser, restart, and teardown checks passed. Total **272 passed, 0 failed, 0 skipped, 0 cancelled**. |
| Separate default backend run | **147 passed**, with the expected **41 MongoDB-dependent skips** and zero failures or cancellations. |
| Dedicated MongoDB CI commands | `actionlint` 1.7.12 passed. The service health expression, runner-side readiness check, and full backend command passed against native MongoDB 8.3.1. Missing and disallowed URIs, unreachable MongoDB, unexpected skips, nonzero TODOs, and missing or empty TAP summaries were rejected. A failing test process propagated its exit status despite a passing-looking summary. |
| Clean checkout and pinned generation | Locked installs, lint, build, backend development and production startup, Vite proxy, direct and proxied health checks, and browser REST connectivity passed. The downloaded JAR matched the pinned SHA-256, reported ANTLR 4.9.2, and regenerated all seven artifacts with an empty Git diff. |
| Actual Full MVP demo | Ran on disposable MongoDB using the documented alternate web ports. Verified live analysis and diagnostics, task and counter no-write snapshots, both GUI/TaskLang directions, the 23-task seed and independent pages, overview invariants, persistence after reload and backend restart, and both deletion paths. [Walkthrough](DEMO.md) |
| Snapshot, scope, and cleanup | The 175-file SHA-256 inventories were stable before and after review. `CLAUDE.md` matched across checkouts after newline normalization. Protected application, contract, grammar, generated, dependency, and historical evidence files matched CORE-16. The approved UI reference matched its original bytes. Cleanup found zero guarded fixture databases and browser profiles and removed the demo data, temporary Vite config, owned processes, and review checkout. |

The local Docker engine was unavailable. The review verified the native MongoDB command path and the published Linux image manifest. The subsequent hosted run verified the corrected job. [Hosted verification](#successful-hosted-verification)

## Final owner acceptance

On December 25, 2026, Nguyen Minh Khoi accepted **CORE-17, Gates 5–6, and Full MVP Ready** against the approved project requirements at verified PR #17 head `af7c5734e650fe53d7e0356098bc7fbd9725135c`. Gates 1–6 are complete. [Approved MVP requirements](../../../PRODUCT.md#mvp-acceptance) · [Independent review](#independent-local-review) · [Hosted verification](#successful-hosted-verification)

Browser coverage is headless Chrome on Windows, including narrow viewport and simulated IME checks. Firefox, Safari, physical mobile devices, OS IME candidate windows, and screen-reader speech were outside the local runs.
