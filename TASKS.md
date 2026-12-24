# Todo++ implementation roadmap

The owner approved the foundation design and contract defaults. Gates 1–4 passed locally, including language-engine scenarios A01–D14 and application scenarios E01–E09. Gates 5–6 remain pending. The [team assignment plan](docs/plans/TEAM_ASSIGNMENT.md) defines task IDs, primary ownership, and integration responsibilities.

## Milestones and owners

| Milestone | Owner | Dependencies and evidence | Status |
| --- | --- | --- | --- |
| Core Demo Ready | Khôi | Gates 2–4 and the core frontend. Record a reproducible core-only baseline and verify all eight TaskLang commands, actual analysis artifacts, persistence, basic task display with pagination and Completed disclosure, and a clean local setup. Supplementary PRs follow their own integration dependencies. [Core Demo checklist](docs/plans/TEAM_ASSIGNMENT.md#core-demo-ready) | **Accepted** · CORE-15 local verification passed and independent focused follow-up returned **PASS**. [Evidence](docs/verification/core-demo/README.md) |
| UI Polish | Khôi | Console input and highlighting, Todo++ branding, and task-card presentation. | **Accepted and merged** · [PR #11](https://github.com/enemkayy/ppl-todo-app/pull/11) · [Evidence](docs/verification/ui-console-polish/README.md) |
| GUI task forms | Thái | Approved form interfaces, shared create and edit handlers, and the real API. Verify create, edit, validation, and feedback in the browser independently of the action menu. | **Accepted and merged** · FORM-01–FORM-05 entered `main` through the corrected form PR. [PR #13](https://github.com/enemkayy/ppl-todo-app/pull/13) · [Evidence](docs/verification/gui-task-form/README.md) |
| Dashboard and UX | Siêu | Approved overview, toolbar, and guide interfaces, shared task view state, and the real API for integration. Verify date, full-collection counts and progress, filters, and the guide. | **Accepted and merged** · DASH-01–DASH-06. [PR #16](https://github.com/enemkayy/ppl-todo-app/pull/16) · [Evidence](docs/verification/gui-dashboard/README.md) |
| GUI task actions | Cao | Approved action interfaces, shared status and delete handlers, and the real API. Verify complete, reopen, and delete independently of the edit form. Verify the Edit action when the form is available. | **Accepted and merged** · ACT-01–ACT-06, including menu Edit with the accepted form. [PR #15](https://github.com/enemkayy/ppl-todo-app/pull/15) · [Evidence](docs/verification/gui-task-actions/README.md) |
| CORE-16 system verification | Khôi | Cross-feature replay with the integrated GUI, TaskLang, REST, and isolated MongoDB, including browser E04 and E05. | **Accepted by Nguyen Minh Khoi** · Local verification passed. Independent review returned **PASS** with no actionable findings and reproduced all 272 passing tests with zero failures, skips, or cancellations. [CORE-16 evidence](docs/verification/core-16/README.md#independent-verification-and-owner-acceptance) |
| CORE-17 final verification | Khôi | Full MVP replay, clean setup, dedicated MongoDB CI, and the local demo. | **Implementation verification passed locally. Independent local review returned PASS** with no actionable findings and reproduced 272 passing tests with zero failures, skips, or cancellations. Nguyen Minh Khoi authorized preparation for publication. Hosted CI and final CORE-17 acceptance are pending. [CORE-17 evidence](docs/verification/core-17/README.md#independent-local-review) |
| Full MVP Ready | Khôi with Thái, Siêu, and Cao | Core Demo, all supplementary GUI milestones, and the full Gate 5–6 and product acceptance checks. Khôi verifies pagination and Completed disclosure with the integrated GUI. [Full MVP checklist](docs/plans/TEAM_ASSIGNMENT.md#full-mvp-ready) | Final acceptance remains pending. Hosted CI and human acceptance of Gates 5–6 are outstanding. |

## Dependency order and acceptance

| Gate | Depends on | Work and acceptance criteria | Status |
| --- | --- | --- | --- |
| 1. ANTLR 4.9.2 compatibility | Approved draft grammar | Confirm the lab tool and npm runtime are exactly 4.9.2. Generate JavaScript artifacts from the approved draft. In plain Node 24 ESM, import the lexer, parser, and visitor, fill tokens, parse through EOF, visit a valid command, and observe a lexical and a syntax diagnostic. Record versions and results. Escalate an evidenced incompatibility before proceeding with the pipeline or changing the pin. | **Passed** · [Gate 1 evidence](docs/verification/gate-1-antlr.md) |
| 2. Language engine | Gate 1 | Implement the visitor, semantic validation, normalization, stage reporting, and interpreter dispatch. Use `node:test` with a stubbed Task Service and a frozen clock. Run valid, lexical, syntax, and semantic scenarios A01–D14, plus the boundary checks in the [DSL specification](docs/DSL_SPEC.md#planned-tests). Verify the interpreter uses the resolved `dueDate` and preserves clear and omitted fields. | **Passed** · [Language engine evidence](#tasklang-engine) |
| 3. Task service and persistence | Gate 1 | Implement shared validation, including the Unicode title rule in Mongoose, the unique index, and guarded counter allocation. In a dedicated test database, verify startup rejects a sequence below the highest task ID without altering data. Check concurrent creates, exhaustion, gaps after failed inserts, and restart persistence. Confirm invalid requests allocate no IDs. | **Passed** · [Persistence evidence](#task-service-and-persistence) |
| 4. REST and DSL integration | Gates 2 and 3 | Wire the eight routes and run contract and integration tests, including E01–E09. Verify task and counter state, GUI/DSL parity, validation, partial analysis, database failures, and a zero-match write after a successful lookup. | **Passed locally** · [Integration evidence](#rest-and-dsl-integration) |
| 5. Frontend and UI walkthrough | Gate 4 | Build the [approved UI](DESIGN.md). Verify real console artifacts, stale input handling, task and filter transitions, the shared list and overview, and separate feedback when a save succeeds but refresh fails. Run frontend lint and build. | CORE-17 implementation verification and independent local replay passed, including lint and build. Final Gate 5 acceptance is pending. [CORE-17 acceptance matrix](docs/verification/core-17/README.md#acceptance-matrix) |
| 6. CI and local demo | Gates 4 and 5 | Verify a clean checkout, lockfile installs, test and build commands, and GitHub Actions with a dedicated MongoDB service. Update the README with the verified steps. Run the [MVP acceptance checks](PRODUCT.md#mvp-acceptance) and record results before the demo. | Clean setup, pinned ANTLR consistency, dedicated MongoDB job commands and negative checks, and the actual demo passed independent local review. The Docker engine was unavailable locally. Hosted MongoDB service orchestration and final Gate 6 acceptance are pending. [CORE-17 independent review](docs/verification/core-17/README.md#independent-local-review) · [Demo](docs/verification/core-17/DEMO.md) |

## Initialization infrastructure

- Project Foundation merged into `main` as `93de005`. [PR #1](https://github.com/enemkayy/ppl-todo-app/pull/1)
- Project Initialization merged into `main` as `62bdc4d`. The React shell, Express liveness endpoint, ANTLR generator, package lockfiles, source and test scaffolds, CI workflow, and PR template are in place. [PR #2](https://github.com/enemkayy/ppl-todo-app/pull/2)
- GitHub Actions reported success for **Frontend lint and build**, **Backend tests**, and **ANTLR generation consistency** on the initialization PR head `02b5e4d` and the push to `main` at `62bdc4d`. [PR #2 CI run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49572053726) · [Post-merge CI run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49573648639)
- Local checks ran on Windows and Ubuntu. At initialization, database integration, the dedicated MongoDB CI job, and application acceptance were pending. The initialization report is the historical record from before the hosted runs. [Initialization verification report](docs/verification/project-initialization.md)

Khôi owns Gates 1–4 and 6, and owns core frontend delivery and overall acceptance for Gate 5. At Gate 5, Thái owns create and edit forms, Siêu owns the overview, filters, and guide, and Cao owns task action controls. Each contributor owns integration and testing for their feature. The [canonical task inventory](docs/plans/TEAM_ASSIGNMENT.md#task-inventory) maps individual tasks to owners.

## Task list usability verification

Khôi owns these acceptance checks. The core-only replay passed for CORE-15. The integrated checks passed in the implementation and independent local runs for CORE-16 and CORE-17. Hosted CI and final CORE-17, Gates 5–6, and Full MVP acceptance remain pending. [Core Demo evidence](docs/verification/core-demo/README.md#acceptance-results) · [CORE-16 evidence](docs/verification/core-16/README.md) · [CORE-17 acceptance matrix](docs/verification/core-17/README.md#acceptance-matrix) · [Task view design](DESIGN.md#task-view-and-feedback)

| Area | Verification checks |
| --- | --- |
| Pagination boundaries | Use collections with 0, 1, 10, 11, 20, and 21 tasks, plus large Pending and Completed groups. Check independent page positions, accurate ranges and page counts, disabled Previous and Next at the boundaries, compact page numbers at scale, and hidden navigation for zero or one page. Traverse each unchanged result set and verify every task appears once in the existing order. |
| Completed disclosure | Check that All starts collapsed with the matching completed count. Expand, paginate, collapse, and verify that expanding again restores the same Completed page. Check priority-only grouping, direct Completed-only access and actions, no section in Pending-only, and no toggle for zero completed matches. |
| Views and statistics | Apply status and priority alone and together before pagination. Verify GUI filter changes and Return to All reset the applicable state. Verify DSL `list`, `filter`, and `show`, including direct display of a completed task outside the current page. Analyze must leave criteria, pages, disclosure, and the visible collection intact. Verify full-collection statistics across pages, filters, disclosure, and selected-task views, and retain the existing TaskLang grammar and command behavior. |
| Mutations and refresh | Exercise create, edit, complete, reopen, and delete through the DSL for Core Demo and through both GUI and DSL for Full MVP. Check success resets to All with criteria cleared, both pages at 1, Completed collapsed, and counts recalculated after refresh. Verify clamping when results shrink, state preservation after mutation failure, independent feedback when a successful mutation is followed by a failed refresh, read-only retry with page recalculation, and stale-response protection for overlapping requests. Exercise loading, empty collection, empty filter, stale-list, and error states. |
| Requests and persistence | Confirm page navigation and disclosure cause zero API requests and zero changes to tasks or counters. Confirm existing REST contracts and task and counter persistence behavior. |
| Presentation and accessibility | Check keyboard access, labels, visible focus, current-page indication, expanded state, disabled boundary controls, narrow-screen layout, and preservation of the approved visual design. For Full MVP, verify compatibility with the toolbar, overview, create and edit forms, and task actions. |

## Shared backend foundation

| Task | Verified progress |
| --- | --- |
| CORE-01 | Implemented shared error types for invalid input, a missing task, semantic rejection, and infrastructure failures. Unit tests verify safe public messages and retained internal causes. [Error tests](backend/tests/unit/errors.test.js) |
| CORE-02 | Implemented shared task field validation and Gregorian deadline utilities. Unit tests cover Unicode limits, strict request shapes, omitted and cleared fields, normalized tags, calendar boundaries, timezone midnight, and duration limits. [Task validator tests](backend/tests/unit/taskValidator.test.js) · [Date tests](backend/tests/unit/dateUtils.test.js) |

On Node.js 24.14.1, the three focused suites passed all 27 tests. `npm --prefix backend test` reported 41 passed, 0 failed, 0 skipped, 0 cancelled, and 83 TODOs, including passing results for all 11 ANTLR smoke checks and three HTTP infrastructure checks. At that milestone, helper integration, persistence checks, and application acceptance were pending.

## Task service and persistence

| Task | Verified progress |
| --- | --- |
| CORE-03 | Implemented connection readiness and cleanup, the Task and Counter models, unique index verification, atomic task writes, and guarded ID allocation. MongoDB checks verified concurrent initialization and creates, rejected readiness with unchanged documents, the final safe ID and exhaustion, ID gaps and non-reuse, and task and counter persistence after disconnect and reconnection. [MongoDB integration suite](backend/tests/integration/persistence.test.js) |
| CORE-04 | Implemented create, list, lookup, update, status updates, deletion, and filtering through shared validation and repositories. Checks covered validation before allocation, no writes on invalid requests, normalized defaults and patches, nullable missing-task results, and safe infrastructure failures. [Task Service unit suite](backend/tests/unit/taskService.test.js) |

On Windows with Node.js 24.14.1, npm 11.11.0, and local MongoDB 8.3.1, the focused suites passed 14 Task Service unit tests and 21 MongoDB integration tests. The full backend suite reported 55 passed, 21 skipped, 71 TODOs, 0 failed, and 0 cancelled with MongoDB checks disabled. With the dedicated test URI configured, it reported 76 passed, 0 skipped, 71 TODOs, 0 failed, and 0 cancelled. [Test commands and fixture isolation](README.md#mongodb-persistence-tests)

The Gate 3 restart check covered a fresh MongoDB connection and fresh repositories and service instances. Gate 4 separately verified a production process restart and mixed HTTP concurrency. The dedicated MongoDB CI job remains pending. [Gate 4 evidence](#rest-and-dsl-integration)

## TaskLang engine

Khôi owns CORE-05 through CORE-08. Step 8.3 started at main baseline `25ce1169390445c0aa39916ce8f87a072b3215d3` on `feat/tasklang-engine`.

| Task | Verified progress |
| --- | --- |
| CORE-05 | The pipeline fills the token stream through EOF and collects lexer and parser diagnostics in listener order. Failed syntax can retain ANTLR's recovered tree. A lexer or parser failure skips AST generation. [Lexical, syntax, and AST tests](backend/tests/unit/ast.test.js) |
| CORE-06 | The visitor builds all eight raw command types and preserves ordered modifiers and conditions, original case, source deadline expressions, explicit clears, and unsafe decimal text. [Lexical, syntax, and AST tests](backend/tests/unit/ast.test.js) |
| CORE-07 | SEM-01–SEM-14 validate and normalize fields using shared validators and calendar utilities. Local errors precede any existence lookup. Tests cover safe integer and duration limits, Unicode code points, Gregorian boundaries, timezone midnight, and raw AST preservation. [Semantic tests](backend/tests/unit/semantic.test.js) |
| CORE-08 | Analyze leaves simulated tasks and counters untouched. Execute reruns analysis, samples its own clock, dispatches through the shared service interface, and forwards the resolved date and explicit clears. Tests cover all eight result shapes, current-data revalidation, target loss, infrastructure failures, and stage artifacts. [Interpreter and pipeline tests](backend/tests/unit/interpreter.test.js) |

The focused suite passed all 43 approved language scenarios (A01–A16, B01–B05, C01–C08, and D01–D14) plus 40 engine boundary and failure checks. It uses independent in-memory Task Service doubles and frozen clocks. The persistence-enabled regression separately ran the 21 existing isolated MongoDB checks.

| Command run on Windows, Node.js 24.14.1, npm 11.11.0 | Passed | Failed | Skipped | Cancelled | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| `node --test backend/tests/unit/ast.test.js backend/tests/unit/semantic.test.js backend/tests/unit/interpreter.test.js` | 83 | 0 | 0 | 0 | 0 |
| `npm --prefix backend test` with `MONGODB_URI` unset | 138 | 0 | 21 | 0 | 14 |
| `npm --prefix backend test` with `MONGODB_URI=mongodb://127.0.0.1:27017/todopp_test` and MongoDB 8.3.1 | 159 | 0 | 0 | 0 | 14 |

The 14 REST integration TODOs in the Gate 2 baseline were completed in Step 8.4. [Gate 4 evidence](#rest-and-dsl-integration)

## REST and DSL integration

Khôi owns CORE-09 and CORE-10. Step 8.4 started from main at `739facaf471dd26c0a29bce589e0c48962f706f9` on `feat/core-rest-api`.

| Task | Verified progress |
| --- | --- |
| CORE-09 | Five task REST routes validate path IDs, filter criteria and write bodies, then delegate to Task Service. Tests verify the eight-field DTO, ordered filtering, safe errors, no writes on invalid requests, one service call for a mixed patch, explicit clears, and 404 on zero-match writes. [Task REST tests](backend/tests/integration/taskApi.test.js) |
| CORE-10 | Analyze and Execute preserve raw input, artifacts and stage errors. All eight TaskLang result variants were exercised through HTTP. Startup waits for MongoDB readiness, creates the shared Task Service, and releases the owned listener and connection on shutdown. All eight HTTP routes, including liveness and CORS, were verified. [DSL REST tests](backend/tests/integration/dslApi.test.js) · [Startup tests](backend/tests/integration/server.test.js) · [HTTP infrastructure tests](backend/tests/integration/health.test.js) |

| Scenario | Local MongoDB evidence |
| --- | --- |
| E01 | Analyze returned tokens, parse tree, raw AST and successful semantics for a valid edit. Task and counter snapshots matched. |
| E02 | Execute persisted task 1 with the relative deadline resolved in the injected timezone from one clock sample. The counter was 1. |
| E03 | Invalid lexical, syntax and semantic commands left tasks and counter unchanged. The tests also verified listener diagnostic order, recovered trees and ordered semantic errors. |
| E04 | A task created through Task REST was returned by TaskLang `show`. |
| E05 | A task created through TaskLang was updated through Task REST and read back through TaskLang with matching data. |
| E06 | The actual `backend/src/server.js` process wrote IDs 1 and 2, drained and exited with code 0. A second process bound the same port with the same isolated database, read both tasks, and allocated ID 3. |
| E07 | The actual server handled 24 concurrent creates across task and DSL routes. HTTP and MongoDB agreed on IDs 1–24 and the counter was 24. |
| E08 | A MongoDB `collMod` validator rejected the actual task insert with code 121 during interpretation. The HTTP 500 returned `EXECUTION_ERROR` at `execution` and retained the completed analysis. The failed insert left the approved ID gap, and the next create used ID 2. |
| E09 | Analyze passed before a task was deleted through REST. Execute resolved current data and returned `SEM-04` at `semantic` with unchanged post-delete task and counter state. |

The startup tests also verified a rejected inconsistent counter with unchanged documents and a bind failure on an occupied localhost port. The semantic lookup infrastructure error uses a controlled exception. The lost-target dispatch test interleaves an actual MongoDB deletion after the successful lookup. All 14 original REST integration TODOs were replaced by executable assertions.

Local verification used Windows, Node.js 24.14.1, npm 11.11.0 and MongoDB 8.3.1. The MongoDB-enabled rows set `MONGODB_URI=mongodb://127.0.0.1:27017/todopp_test` in PowerShell. Each database-dependent case owns a random `todopp_test_` namespace. Cleanup closes its HTTP, process and database resources and guards the database drop. [Fixture details](backend/tests/fixtures/README.md)

| Command | Passed | Failed | Skipped | Cancelled | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| `node --test backend/tests/integration/taskApi.test.js` (MongoDB enabled) | 9 | 0 | 0 | 0 | 0 |
| `node --test backend/tests/integration/dslApi.test.js backend/tests/integration/health.test.js backend/tests/integration/server.test.js` (MongoDB enabled) | 19 | 0 | 0 | 0 | 0 |
| `npm.cmd --prefix backend test` (`MONGODB_URI` unset) | 146 | 0 | 38 | 0 | 0 |
| `npm.cmd --prefix backend test` (MongoDB enabled) | 184 | 0 | 0 | 0 | 0 |

`npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build` and `git diff --check` passed at this milestone. E04 and E05 used Task REST for parity with TaskLang. CORE-16 later verified both workflows through the integrated browser GUI. Full MVP, Gates 5–6, and the dedicated MongoDB CI job remain pending. [Core Demo evidence](docs/verification/core-demo/README.md) · [CORE-16 evidence](docs/verification/core-16/README.md)

### Independent review follow-up

The initial independent review gave Step 8.4 a conditional pass. The corrections add bounded, cancellable HTTP requests and require confirmation that fixture writers are closed before dropping the isolated database. The offline architecture's status now records CORE-01 through CORE-10. Gate 4 remains passed locally, including E01–E09. The independent follow-up review passed and confirmed both findings were resolved. The owner authorized committing and pushing the feature branch and opening a pull request.

The new regression checks include a stalled response body and three child probes against MongoDB. The HTTP deadline probe observed `TimeoutError`. The `node:test` deadline probe observed a test cancellation and an HTTP `AbortError`. The ordinary assertion probe recorded the expected assertion failure and an HTTP `AbortError` during cleanup. For each child, the parent observed its exit, confirmed the listener refused connections and verified the probe namespace was gone. The deliberate child failures are assertions within the successful parent tests. [Cleanup checks](backend/tests/integration/httpCleanup.test.js)

| Command | Passed | Failed | Skipped | Cancelled | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| `node --test backend/tests/integration/httpCleanup.test.js` (MongoDB enabled) | 4 | 0 | 0 | 0 | 0 |
| `node --test backend/tests/integration/taskApi.test.js backend/tests/integration/dslApi.test.js backend/tests/integration/health.test.js backend/tests/integration/server.test.js` (MongoDB enabled) | 28 | 0 | 0 | 0 | 0 |
| `npm.cmd --prefix backend test` (`MONGODB_URI` unset) | 147 | 0 | 41 | 0 | 0 |
| `npm.cmd --prefix backend test` (MongoDB enabled) | 188 | 0 | 0 | 0 | 0 |

The owner merged [PR #8](https://github.com/enemkayy/ppl-todo-app/pull/8) at `908281a60ec861283e17828867303ea7238f7327`. GitHub Actions reported successful Frontend lint and build, Backend tests, and ANTLR generation consistency jobs on the PR head `22dadf16aa8ab7443a1acd788883ad4bf9897187` and on the merge commit. [PR #8 CI run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49876678181) · [Post-merge CI run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49877534420)

## Core frontend

Khôi owns CORE-11 through CORE-14. Step 8.5 started on `feat/core-frontend` at `908281a60ec861283e17828867303ea7238f7327`. Local `main` matched `origin/main` and contained the published PR #8 head.

| Task | Implementation |
| --- | --- |
| CORE-11 | The core dashboard renders the real task DTOs and a working Return to All control. An All or priority-only view groups tasks into independent pages and starts with Completed collapsed. Selected tasks render directly. |
| CORE-12 | The console sends raw input to Analyze and Execute, uses each request's server response, and displays safe errors. Input revisions suppress stale feedback while successful mutations still reset and refresh tasks. |
| CORE-13 | Show Details displays real tokens, the parse tree, raw AST, and semantic result with the reported stage statuses. Recovered trees and unavailable artifacts are labeled. |
| CORE-14 | Shared hooks coordinate complete criteria, collection counts and date, local pagination, GUI mutation outcomes, and stale-list retry. The seven supplementary contracts retain their approved props and callbacks. |

| Command on Windows, Node.js 24.14.1 and MongoDB 8.3.1 | Result |
| --- | --- |
| `npm.cmd --prefix frontend run lint` | Passed |
| `npm.cmd --prefix frontend run build` | Passed |
| `npm.cmd --prefix backend test` with `MONGODB_URI` unset | 147 passed, 41 skipped |
| `npm.cmd --prefix backend test` with `MONGODB_URI=mongodb://127.0.0.1:27017/todopp_test` | 188 passed, 0 skipped |

Both backend runs reported zero failures, cancellations, and TODOs. [MongoDB test setup](README.md#mongodb-persistence-tests)

The Chrome 159 check served the Vite production build with the real Express app and an owned random `todopp_test_` namespace. The run passed one browser suite over 58 API requests with zero unhandled browser exceptions. The MongoDB fixture closes its writers and drops only its guarded namespace.

| Coverage | Observed result |
| --- | --- |
| Console and viewers | All eight TaskLang commands succeeded through the console. Analyze and invalid commands left task and counter snapshots equal. Raw whitespace and empty input reached the server. The UI showed EOF, ordered diagnostics, a recovered syntax tree, and ordered semantic rule errors. A real MongoDB write rejection preserved all four passed stages and produced the approved counter gap. |
| Task views | Verified both groups at 0, 1, 10, 11, 20, and 21 matching tasks. Traversed 121 tasks per group in ascending ID order without duplicated or omitted IDs. Verified compact page numbers, ranges, keyboard focus and activation, independent page positions, Completed disclosure, status and priority criteria, and direct selected-task rendering. Full-collection statistics stayed consistent across views. |
| Writes and reads | Checked mutation resets and failure preservation. Navigation and disclosure produced zero API requests and identical task and counter snapshots. Task REST create, edit, status and delete were exercised through the approved shared hook outcomes using browser inspection bindings. |
| Controlled failures and races | Injected a semantic lookup failure to verify a failed stage with no semantic result. Controlled response timing and list failures to verify independent mutation success, read-only retry, page clamping, out-of-order response handling, duplicate submission prevention, and input revision suppression after restoring the original command. A delayed real mutation still reset and refreshed the list when its output became stale. |
| Layout | Inspected desktop and 360px browser captures. Verified visible focus, accessible labels, current-page and expanded state, and no horizontal document overflow in the narrow view. |

CORE-15 passed local verification on the recorded core-only PR #9 merge. The clean setup, browser regressions, and real Vite and backend restart are recorded in the Core Demo evidence. Independent focused follow-up returned **PASS** and confirmed the backend cleanup finding was resolved. Khôi accepted CORE-15 and the task card presentation refinement and authorized publication. Thái owns form integration, Siêu owns the overview, toolbar and full guide, and Cao owns the row actions and confirmation. Retest the shared transitions through their finished controls for Gate 5 and Full MVP acceptance. Gate 6 includes clean setup, CI and demo acceptance. [Core Demo evidence](docs/verification/core-demo/README.md) · [Team acceptance and ownership](docs/plans/TEAM_ASSIGNMENT.md#testing-and-acceptance)

### Independent review follow-up

The initial CORE-11 through CORE-14 review returned a conditional pass. The console now blocks multiline paste before the text input can remove line breaks. It preserves the previous draft and blocks both actions synchronously until an edit. The executable browser check, setup, results, and representative screenshot are in the repository. The independent static and focused logic follow-up returned **PASS** and resolved both findings. The owner authorized committing and pushing the reviewed `feat/core-frontend` branch and opening a pull request into `main`. [Browser verification and reproduction](docs/verification/core-frontend/README.md)

The browser and MongoDB results above are local implementation evidence. The independent follow-up covered the reviewed changes and focused logic. GitHub Actions records the published head's frontend lint and build, default backend tests, and ANTLR generation consistency as separate checks. Dedicated MongoDB CI and Gates 5–6 remain pending.

## Review and follow-up

- Record a verification command or scenario, outcome, and supporting PR or run when completing each gate. Keep dependency versions, runnable setup steps, CI settings, and branch protection marked pending until verified.
- Confirm course rules on AI assistance, attribution, and contribution reporting with the instructor before submission.
- Consider deployment only if required for the course demo. Hosting accounts, service configuration, and credentials are outside the local-demo gate.
- Check that the shared instructions load in the team’s agent environments, using an explicit instruction to read `AGENTS.md` where needed.
