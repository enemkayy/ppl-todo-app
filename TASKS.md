# Todo++ implementation roadmap

The owner approved the foundation design and contract defaults. Gates 1–3 passed, including language-engine scenarios A01–D14. Gates 4–6 and application-level scenarios E01–E09 remain pending. Use evidence from actual runs to mark a gate complete. The [team assignment plan](docs/plans/TEAM_ASSIGNMENT.md) defines task IDs, primary ownership, and integration responsibilities.

## Milestones and owners

| Milestone | Owner | Dependencies and evidence | Status |
| --- | --- | --- | --- |
| Core Demo Ready | Khôi | Gates 2–4 and the core frontend. Record a reproducible core-only baseline and verify all eight TaskLang commands, actual analysis artifacts, persistence, basic task display with pagination and Completed disclosure, and a clean local setup. Supplementary PRs follow their own integration dependencies. [Core Demo checklist](docs/plans/TEAM_ASSIGNMENT.md#core-demo-ready) | Pending |
| GUI task forms | Thái | Approved form interfaces, shared create and edit handlers, and the real API. Verify create, edit, validation, and feedback in the browser independently of the action menu. | Pending |
| Dashboard and UX | Siêu | Approved overview, toolbar, and guide interfaces, shared task view state, and the real API for integration. Verify date, full-collection counts and progress, filters, and the guide. | Pending |
| GUI task actions | Cao | Approved action interfaces, shared status and delete handlers, and the real API. Verify complete, reopen, and delete independently of the edit form. Verify the Edit action when the form is available. | Pending |
| Full MVP Ready | Khôi with Thái, Siêu, and Cao | Core Demo, all supplementary GUI milestones, and the full Gate 5–6 and product acceptance checks. Khôi verifies pagination and Completed disclosure with the integrated GUI. [Full MVP checklist](docs/plans/TEAM_ASSIGNMENT.md#full-mvp-ready) | Pending |

## Dependency order and acceptance

| Gate | Depends on | Work and acceptance criteria | Status |
| --- | --- | --- | --- |
| 1. ANTLR 4.9.2 compatibility | Approved draft grammar | Confirm the lab tool and npm runtime are exactly 4.9.2. Generate JavaScript artifacts from the approved draft. In plain Node 24 ESM, import the lexer, parser, and visitor, fill tokens, parse through EOF, visit a valid command, and observe a lexical and a syntax diagnostic. Record versions and results. Escalate an evidenced incompatibility before proceeding with the pipeline or changing the pin. | **Passed** · [Gate 1 evidence](docs/verification/gate-1-antlr.md) |
| 2. Language engine | Gate 1 | Implement the visitor, semantic validation, normalization, stage reporting, and interpreter dispatch. Use `node:test` with a stubbed Task Service and a frozen clock. Run valid, lexical, syntax, and semantic scenarios A01–D14, plus the boundary checks in the [DSL specification](docs/DSL_SPEC.md#planned-tests). Verify the interpreter uses the resolved `dueDate` and preserves clear and omitted fields. | **Passed** · [Language engine evidence](#tasklang-engine) |
| 3. Task service and persistence | Gate 1 | Implement shared validation, including the Unicode title rule in Mongoose, the unique index, and guarded counter allocation. In a dedicated test database, verify startup rejects a sequence below the highest task ID without altering data. Check concurrent creates, exhaustion, gaps after failed inserts, and restart persistence. Confirm invalid requests allocate no IDs. | **Passed** · [Persistence evidence](#task-service-and-persistence) |
| 4. REST and DSL integration | Gates 2 and 3 | Wire the eight routes and run contract and integration tests, including E01–E09. Verify task and counter state, GUI/DSL parity, validation, partial analysis, database failures, and a zero-match write after a successful lookup. | Pending |
| 5. Frontend and UI walkthrough | Gate 4 | Build the [approved UI](DESIGN.md). Verify real console artifacts, stale input handling, task and filter transitions, the shared list and overview, and separate feedback when a save succeeds but refresh fails. Run frontend lint and build. | Pending |
| 6. CI and local demo | Gates 4 and 5 | Verify a clean checkout, lockfile installs, test and build commands, and GitHub Actions with a dedicated MongoDB service. Update the README with the verified steps. Run the [MVP acceptance checks](PRODUCT.md#mvp-acceptance) and record results before the demo. | Pending |

## Initialization infrastructure

- Project Foundation merged into `main` as `93de005`. [PR #1](https://github.com/enemkayy/ppl-todo-app/pull/1)
- Project Initialization merged into `main` as `62bdc4d`. The React shell, Express liveness endpoint, ANTLR generator, package lockfiles, source and test scaffolds, CI workflow, and PR template are in place. [PR #2](https://github.com/enemkayy/ppl-todo-app/pull/2)
- GitHub Actions reported success for **Frontend lint and build**, **Backend tests**, and **ANTLR generation consistency** on the initialization PR head `02b5e4d` and the push to `main` at `62bdc4d`. [PR #2 CI run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49572053726) · [Post-merge CI run](https://github.com/enemkayy/ppl-todo-app/actions/runs/49573648639)
- Local checks ran on Windows and Ubuntu. At initialization, database integration, the dedicated MongoDB CI job, and application acceptance were pending. The initialization report is the historical record from before the hosted runs. [Initialization verification report](docs/verification/project-initialization.md)

Khôi owns Gates 1–4 and 6, and owns core frontend delivery and overall acceptance for Gate 5. At Gate 5, Thái owns create and edit forms, Siêu owns the overview, filters, and guide, and Cao owns task action controls. Each contributor owns integration and testing for their feature. The [canonical task inventory](docs/plans/TEAM_ASSIGNMENT.md#task-inventory) maps individual tasks to owners.

## Task list usability verification

Khôi owns these additional pending checks. Use the core-only baseline for Core Demo checks through TaskLang and available core controls. Repeat the relevant checks with the integrated GUI, real APIs, and an isolated database for Gate 5 and Full MVP acceptance. Record actual browser, API request, and persistence evidence as applicable. [Task view design](DESIGN.md#task-view-and-feedback)

| Area | Pending checks |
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

The restart check covered a fresh MongoDB connection and fresh repositories and service instances. The production process restart case E06, the application-level concurrency case E07, task and DSL routes, startup composition, and the dedicated MongoDB CI job remain pending at their integration gates.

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

The 14 test TODOs belong to future REST and DSL integration. Application scenarios E01–E09, production route and startup wiring, GUI API parity and browser checks, hosted CI on this change, and independent review remain pending. [Isolated database setup](README.md#mongodb-persistence-tests)

## Review and follow-up

- Record a verification command or scenario, outcome, and supporting PR or run when completing each gate. Keep dependency versions, runnable setup steps, CI settings, and branch protection marked pending until verified.
- Confirm course rules on AI assistance, attribution, and contribution reporting with the instructor before submission.
- Consider deployment only if required for the course demo. Hosting accounts, service configuration, and credentials are outside the local-demo gate.
- Check that the shared instructions load in the team’s agent environments, using an explicit instruction to read `AGENTS.md` where needed.
