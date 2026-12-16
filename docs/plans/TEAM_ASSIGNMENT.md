# Todo++ team assignment and collaboration plan

Khôi approved Core-First Development with Feature Ownership and Self-Integration. This plan supersedes earlier module assignments, exclusive file ownership proposals, and leader-only integration proposals. The seven internal frontend component contracts and integration choices are approved following independent documentation review. The [roadmap](../../TASKS.md) tracks gate and milestone progress.

## Core-first delivery

Khôi owns the complete path from TaskLang input through persistent storage and back to the browser. Thái, Siêu, and Cao own supplementary GUI features and integrate them into the application as each feature becomes ready. The core uses the existing React hooks and REST adapters, the approved Express and ANTLR pipeline, one shared Task Service, and one MongoDB database. Supplementary UI consumes those interfaces. [Architecture](../ARCHITECTURE.md) · [Offline architecture view](../ARCHITECTURE.html)

Khôi owns delivery of client-side pagination and Completed disclosure, including composition, controls, state and logic, resets and clamping, accessibility, responsive presentation, and integration and verification with GUI criteria, TaskLang transitions, mutations, and collection refresh.

### Core Demo Ready

Verify this milestone from a clean checkout of the recorded core-only baseline with MongoDB.

- Run all eight commands through the DSL Console against persistent data. Use `add` to create, `list` to list, `show` to retrieve, `edit` to change fields, `done` to complete, `reopen` to restore pending status, `remove` to delete, and `filter` to select by status, priority, or both. Verify the list and numeric IDs after reload and backend restart. [TaskLang commands](../DSL_SPEC.md#commands)
- Exercise lexical and syntax analysis, parse tree generation, AST generation, semantic analysis, and interpreter dispatch. In the working Analyze and Execute console, inspect actual Tokens, Parse Tree, AST, and Semantics for valid and invalid input, including stage status, diagnostics, and any recovered tree. Verify Execute checks current data and Analyze and invalid requests leave both tasks and counters unchanged. [Pipeline and interpretation](../DSL_SPEC.md#pipeline-and-interpretation)
- Exercise all eight REST routes through the real backend. Verify that the DSL and task routes use the same validation, Task Service, Mongoose repositories, and persistent data. Test successful and failed requests, including a successful mutation followed by a failed list read. [REST routes](../API_SPEC.md#routes)
- Show a basic real task list with Pending and Completed groups, IDs, titles, status, priority, deadlines, and tags as applicable. Include minimal command guidance, a visible return to All from a selected task, and distinct loading, failure, empty collection, and empty filter states. Use shared task and console state for DSL view transitions, stale console input, refresh, and list retry. Display only working controls. Keep the approved browser title `Todo++ - Command-Driven Task Management`. [UI design](../../DESIGN.md)
- Verify independently paginated groups and the collapsed Completed section with real task data. Exercise pagination boundaries, disclosure, DSL-driven filters and direct selection, mutation resets, stale refresh and retry, and keyboard and narrow-screen checks on the core-only baseline. Use TaskLang and the core controls supplied by Khôi so this acceptance remains independent of supplementary GUI delivery. [Pending task list checks](../../TASKS.md#task-list-usability-verification)
- Record Gate 2–4 evidence, core browser checks, backend tests, frontend lint and build, and a reproducible local setup from lockfiles with an isolated database. A REST-level parity check can verify the backend before supplementary GUI integration. The actual GUI workflows in E04 and E05 remain pending until exercised in the browser. [Roadmap](../../TASKS.md#dependency-order-and-acceptance)
- Record the exact core-only commit tested. If supplementary changes have already reached `main`, use a separate worktree starting from a known core-only commit, apply the remaining core commits in dependency order, and record the starting SHA and ordered commit list so the same baseline can be reproduced.

### Full MVP Ready

Verify the Core Demo and the complete approved GUI, including create and edit forms, completion and reopening, deletion with confirmation, task action controls, status and priority filters, the current date and full-collection progress overview, and the full DSL Guide. Walk through the approved interactions, including GUI-to-DSL and DSL-to-GUI changes on the same list, persistence after reload and restart, and independent mutation and refresh feedback. Complete Gates 5 and 6, all applicable application and boundary checks, hosted CI with an isolated MongoDB service, and clean-checkout setup verification before recording Full MVP acceptance. A successful Core Demo leaves outstanding GUI requirements pending. [Product acceptance](../../PRODUCT.md#mvp-acceptance) · [UI design](../../DESIGN.md) · [Language](../DSL_SPEC.md) · [REST API](../API_SPEC.md) · [Architecture](../ARCHITECTURE.md)

Khôi verifies pagination and Completed disclosure with the full GUI, including status and priority filters, all GUI and TaskLang mutations, full-collection statistics, and compatibility with the integrated supplementary controls. [Pending task list checks](../../TASKS.md#task-list-usability-verification)

## Task inventory

The 34 assigned tasks comprise 17 for Khôi, 5 for Thái, 6 for Siêu, and 6 for Cao. Implementation and acceptance status belongs in the [roadmap](../../TASKS.md).

| Task ID | Owner | Deliverable |
| --- | --- | --- |
| CORE-01 | Khôi | Shared error types and contracts for services, pipeline, and HTTP mapping |
| CORE-02 | Khôi | Shared task and title validation, and calendar utilities |
| CORE-03 | Khôi | MongoDB lifecycle, Mongoose models, and task and counter repositories |
| CORE-04 | Khôi | Task Service operations and guarded atomic numeric ID allocation |
| CORE-05 | Khôi | ANTLR lexical and syntax analysis, diagnostics, and parse tree serialization |
| CORE-06 | Khôi | Raw AST generation with the ANTLR visitor |
| CORE-07 | Khôi | Semantic validation and command normalization |
| CORE-08 | Khôi | Interpreter dispatch and Analyze and Execute pipelines |
| CORE-09 | Khôi | Five task REST routes and their contract tests |
| CORE-10 | Khôi | DSL REST routes, startup wiring, and backend integration |
| CORE-11 | Khôi | Core layout, task-list composition, pagination controls, collapsible Completed presentation, and minimal command guidance |
| CORE-12 | Khôi | DSL Console with Analyze, Execute, and command feedback |
| CORE-13 | Khôi | Token, Parse Tree, AST, and Semantic viewers |
| CORE-14 | Khôi | Shared React task and console state, REST adapters, component integration interfaces, pagination logic and state, page resets and clamping, and disclosure state integrated with shared task and DSL handlers |
| CORE-15 | Khôi | Independent Core Demo verification, including pagination and Completed disclosure, and reproducible setup |
| CORE-16 | Khôi | Cross-feature integration coordination, system verification, and corrective work |
| CORE-17 | Khôi | Full MVP verification and acceptance, including pagination and Completed disclosure in the integrated GUI, CI, and local demo preparation |
| FORM-01 | Thái | New Task button and modal opening and closing |
| FORM-02 | Thái | Create form for title, priority, deadline, and tags |
| FORM-03 | Thái | Edit form with existing values and submissions limited to intended changes |
| FORM-04 | Thái | Field validation, error feedback, and submission, loading, and cancel behavior |
| FORM-05 | Thái | Component checks, real create and edit integration, and handoff |
| DASH-01 | Siêu | Current date in the application timezone and dashboard overview |
| DASH-02 | Siêu | Full-collection pending and completed counts and progress |
| DASH-03 | Siêu | All, Pending, and Completed tabs using shared view state |
| DASH-04 | Siêu | Priority filter composed with status in the same view state |
| DASH-05 | Siêu | DSL Guide with canonical commands, modifiers, examples, and stages |
| DASH-06 | Siêu | Component checks, real dashboard integration, and handoff |
| ACT-01 | Cao | Task completion checkbox or equivalent accessible control |
| ACT-02 | Cao | Reopen completed tasks using the same shared task operations |
| ACT-03 | Cao | Task action menu with Edit delegation when the form handler is available |
| ACT-04 | Cao | Delete confirmation, cancellation, and confirmed deletion |
| ACT-05 | Cao | Pending and error feedback for task actions |
| ACT-06 | Cao | Component checks, real task action integration, and handoff |

Khôi leads technical decisions, reviews every PR, and coordinates system integration and final verification. Thái, Siêu, and Cao deliver their features through their own PRs. Each owner supplies working application wiring and evidence for their [acceptance checks](#testing-and-acceptance).

## File ownership

**Primary ownership** assigns implementation and maintenance responsibility. Contributors may make limited edits to another owner's files for routine integration without prior approval from Khôi. Use the initialized tree below when planning scope. [Repository tree](../verification/project-initialization.md#complete-repository-tree) · [Contributor instructions](../../AGENTS.md#file-ownership-and-collaboration)

| Files or area | Primary owner | Permitted limited integration | Requires prior approval from Khôi |
| --- | --- | --- | --- |
| `backend/**`, including the grammar, generated artifacts, tests, package files, and environment example | Khôi | GUI contributors consume the approved REST API and report backend dependencies. | Changes to routes or wire contracts, TaskLang rules, shared validation or service logic, models, repositories, persistence, counters, or backend infrastructure. |
| `frontend/src/api/**`, `frontend/src/hooks/**`, and `frontend/src/utils/**` | Khôi | Call or pass through existing adapters, hooks, handlers, and display utilities at the composition point. | Changes to shared adapter signatures, task and DSL state transitions, refresh and error semantics, or shared validation. |
| `frontend/src/pages/**`, `frontend/src/App.jsx`, `frontend/src/components/layout/{Header,Footer}.jsx`, and `frontend/src/components/tasks/{TaskList,TaskCard}.jsx` | Khôi | Thái wires the create trigger, form, and independent Edit control. Siêu wires the overview, toolbar, and guide. Cao wires row actions and confirmation. Use the preferred composition points below or equivalent focused integration changes. | Shared state redesign, material layout changes, or changes to behavior outside the assigned feature. |
| Task pagination and Completed disclosure, including any future `frontend/src/components/tasks/{TaskPagination,CompletedTaskSection}.jsx` | Khôi | Integrate supplementary controls at the existing task-list and card composition points through approved props and callbacks. | Changes to shared pagination or Completed disclosure behavior and state transitions. |
| `frontend/src/components/dsl/{DSLConsole,AnalysisViewer,TokenViewer,ParseTreeViewer,ASTViewer,SemanticViewer}.jsx` | Khôi | Connect existing public UI handlers where needed for the assigned feature. | Pipeline presentation, stale-response handling, or console state changes outside the assigned feature. |
| `frontend/src/components/tasks/TaskFormModal.jsx` and proposed `TaskFormTrigger.jsx` in the same directory | Thái | Siêu may render the supplied New Task control in the toolbar. Cao may call the supplied Edit handler from the menu. | Material changes to the agreed form contract. Coordinate changes to form behavior with Thái. |
| `frontend/src/components/overview/TaskOverview.jsx`, `frontend/src/components/tasks/TaskToolbar.jsx`, and `frontend/src/components/dsl/DSLGuide.jsx` | Siêu | Pass existing collection summaries, view controls, the optional New Task control, and guide visibility through the agreed composition points. | Material changes to the agreed overview, toolbar, or guide contracts. Coordinate changes to their behavior with Siêu. |
| Proposed `frontend/src/components/tasks/{TaskCardActions,DeleteTaskDialog}.jsx` | Cao | Pass shared status, edit, and delete handlers or render the supplied controls at the agreed composition points. | Material changes to the agreed task action contracts. Coordinate changes to action behavior with Cao. |
| `frontend/src/main.jsx`, `frontend/src/index.css`, `frontend/index.html`, and `frontend/public/**` | Khôi | Keep styling local where practical. Limit shared styles or layout edits to the assigned control's integration. | Changes to global styling, layout or branding decisions, or frontend startup. Preserve the approved browser title. |
| `.github/**`, `.gitattributes`, `.gitignore`, and frontend tooling, package manifests, lockfiles, and environment example | Khôi | Use the existing CI workflow, PR template, and development configuration. | Dependencies or versions, manifests, lockfiles, CI, tooling, environment configuration, and other shared infrastructure. |
| `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `DESIGN.md`, `README.md`, `TASKS.md`, and `docs/**` | Khôi | Update directly related integration notes, verification evidence, and comments within scope. | Changes to approved requirements, UI, architecture, language, wire contracts, contributor policy, or ownership. Preserve the approved UI image byte-for-byte. |

Supplementary contributors may keep small helpers alongside their primary components and put fixtures and checks beside those components or in a component-local test directory. Follow the existing architecture. Keep development-only data out of production imports.

Routine integration includes imports, component rendering, props and callbacks, calls to existing shared handlers, event wiring, component-local state, limited layout adjustments, and focused tests or documentation. Keep these edits necessary and reviewable. Ask Khôi to approve material changes to an agreed interface or protected logic before implementing them. Describe the dependency and proposed solution in the relevant PR or issue.

The core protects task rules and defaults, Unicode title and calendar validation, DSL grammar and semantics, error and API contracts, schema and ID allocation, and shared task and console state. Coordinate before taking on another contributor's feature. Preserve working behavior, keep fabricated data and successful responses out of production, and regenerate ANTLR artifacts with the pinned tool when an approved grammar change requires it. Keep unrelated refactors out of feature branches and respect required checks and human merge authority. [Architecture boundaries](../ARCHITECTURE.md#request-paths-and-module-boundaries) · [Coding and verification](../../AGENTS.md#coding-and-verification)

## Approved frontend component contracts

The initialization stubs accept no props. `DashboardPage` currently renders overview, console, and task-list regions, `App` owns the header and footer, and `useTasks` and `useDSL` are pending. The Axios task adapter already exposes `list`, `get`, `create`, `update`, and `remove`. The DSL adapter exposes `analyze` and `execute`. Khôi will implement the shared hooks and feature owners will integrate against the approved signatures below. Future material changes to protected contracts or core logic require prior approval from Khôi. [Frontend state](../ARCHITECTURE.md#frontend-state) · [Task DTO and requests](../API_SPEC.md#task-dto-and-requests)

### Shared data and outcomes

- Use the approved `Task` DTO and numeric IDs. Filters have optional `status` (`pending` or `completed`) and `priority` (`low`, `medium`, or `high`). Omit a criterion for its All choice. The shared view distinguishes All, filtered results, and a selected task. The full collection supplies `total`, `pending`, and `completed` counts, even when the active view shows a subset.
- Khôi owns API calls, the full collection, active view, filters, shared request state, async task and DSL handlers, page positions, and Completed disclosure through the existing hooks and page. Supplementary components own their local drafts, focus, menu or guide visibility, and confirmation presentation. Use real adapter calls in production and pass the results through the shared handlers.
- Mutation callbacks below return a promise with `{ok: true, data}` for the committed mutation or `{ok: false, error: {code, message}}` for a failed mutation. Core converts Axios and safe API errors to this internal outcome and supplies pending state. The originating control shows failed mutations near the control. Form drafts and delete confirmation remain available on failure. Components may show local input feedback, while the backend validates the request authoritatively.
- A successful GUI or DSL mutation resets the active view to All, clears criteria, returns both pages to 1, and collapses Completed. Core refreshes the full collection and retains the mutation success if the refresh fails. Core shows a separate stale-list message and a retry that only rereads the list. Core uses shared pending state to prevent duplicate submissions and handles stale responses when requests overlap. An outdated response cannot overwrite a newer collection, criteria, view, pagination, or disclosure state or clear a newer request's pending state. When a DSL input revision changes, suppress stale command feedback and artifacts while completing any refresh owed by a successful mutation. [Task view and feedback](../../DESIGN.md#task-view-and-feedback) · [Console and analysis](../../DESIGN.md#console-and-analysis)

Use the preferred composition points below. Feature owners may make equivalent, focused integration changes under the same ownership and self-integration rules.

| Component | Preferred composition | Approved props and callbacks | Responsibilities |
| --- | --- | --- | --- |
| `TaskFormModal` | `DashboardPage` | `mode` (`create` or `edit`), `task` (the DTO for edit), `isSubmitting`, `onSubmit(fields)`, `onClose()`. The parent mounts the modal for each form session and binds the edit ID to the callback. | Create sends the approved create body. Edit starts from the task and submits only changed, editable fields. Clear the deadline with `null` and tags with `[]`. Show a safe failure message at the relevant field when identifiable, otherwise at form level. |
| `TaskFormTrigger` | Task-list heading or `TaskToolbar` | `onOpenCreate()`, `disabled` when the parent cannot open the form. | Render the New Task button at either composition point and use the same create handler. |
| `TaskOverview` | `DashboardPage` | `today` as a calendar date supplied by core in `Asia/Ho_Chi_Minh`, `counts` from the full collection or `null` before the first successful read, `isLoading`. | Present the supplied date, heading, remaining and completed counts, and completion progress. Derive progress from completed and total and use zero progress for a loaded empty list. Core owns list failure and retry. |
| `TaskToolbar` | `DashboardPage` or task-list composition | `criteria`, `viewKind` (`all`, `filtered`, or `selected`), full-collection `counts` or `null`, `onFiltersChange(nextCriteria)`, optional `newTaskControl` React node. | Render status tabs and priority, passing the complete next criteria when one changes. Applying a toolbar filter exits the selected-task view. The existing visible return to All clears both criteria. Render the optional New Task control when provided. Core owns filter results and list loading and error feedback. |
| `DSLGuide` | `Header` | `open`, `onClose()`. | Header owns the entry point, opening state, and focus return. Show all eight commands, modifiers, canonical examples, and analysis stages from the approved language spec. [TaskLang commands](../DSL_SPEC.md#commands) |
| `TaskCardActions` | `TaskCard` | `task`, `isPending` for that task, `onSetStatus(id, status)`, `onRequestDelete(task)`, optional `onEdit(task)`. | Show completion or reopening from the actual task status and present status feedback near the control. Open confirmation on Delete. Render Edit only when the core-managed form handler is supplied, and delegate to it. |
| `DeleteTaskDialog` | `DashboardPage` | `task` while open, `isDeleting`, `onConfirm(id)`, `onCancel()`. | Show the target and confirm through the shared delete handler. Present deletion failures in the dialog. |

Core determines the calendar date in the approved `Asia/Ho_Chi_Minh` timezone and supplies it as `TaskOverview.today`. The overview formats that value. Use the existing architecture without adding an API endpoint, environment variable, or dependency for this purpose.

In the shared view, DSL `filter` replaces both criteria using the returned filters, clearing omitted criteria. DSL `list` returns to All, and `show` enters the selected-task view with a visible return to All. Analyze changes only the console and viewers. While add-ons are pending, the core page can keep the initialized heading and render its own working list heading, return-to-All control, and minimal guide. Plug in completed components through existing composition and optional props. No additional feature-flag framework or state library is needed.

`TaskToolbar` continues to pass complete criteria via `onFiltersChange`. The forms continue to submit through the approved shared mutation callbacks, and task action controls use the same status and delete callbacks. Core handles view transitions, page resets and clamping, and disclosure without adding props to the seven approved contracts. [Proposed core composition](../ARCHITECTURE.md#frontend-state)

### Independent Edit integration

Thái integrates Create and Edit in the real application independently of the action menu. If the menu is unavailable, wire a simple Edit control in `TaskCard` or another suitable composition point to the core-managed Edit handler. When the menu lands, connect its Edit item to the same handler and remove the duplicate control in a focused integration change. If the menu lands first, omit its Edit item until the handler is available and complete the wiring in a focused follow-up. Use one form, shared update logic, and shared task state throughout.

### Dialog behavior

For both `TaskFormModal` and `DeleteTaskDialog`, cancel and close before submission leave tasks unchanged. While the mutation is pending, prevent repeat submissions and block cancellation and closing. On mutation success, close the dialog even if the list refresh fails. Core reports a stale list separately and offers a read-only retry. On mutation failure, keep the dialog and relevant input and show the operation error. Restore focus to the initiating control when it remains available.

## Parallel development and PR sequence

Khôi prioritizes the critical path. Each supplementary owner can build concurrently with contract-compatible fixtures and callbacks in an isolated context. Report blockers with the missing interface, keep production intact, and continue work that can be verified independently. Once the relevant core interfaces are available, the owner connects the real endpoints and shared state and verifies the feature. Fixture-only evidence leaves integration pending.

| Suggested branch | Owner and focus | Implementation or merge dependency |
| --- | --- | --- |
| `feat/core-validation` | Khôi · errors, shared validation, calendar rules | Gate 1 baseline |
| `feat/core-persistence` | Khôi · models, repositories, Task Service, and counter tests | Shared validation and errors |
| `feat/tasklang-engine` | Khôi · all analysis stages, interpreter, and pipeline tests | Shared validation and errors. A stubbed Task Service lets the engine proceed alongside persistence. |
| `feat/core-rest-api` | Khôi · task and DSL routes and isolated database integration tests | Language engine and persistent Task Service |
| `feat/core-frontend` | Khôi · core UI with pagination and Completed disclosure, console, viewers, hooks, and approved component interfaces | Real integration requires the REST routes. |
| `test/core-demo` | Khôi · clean setup, walkthrough evidence, and any focused fixes | Core frontend and real backend. Supplementary PRs are independent of this milestone. |
| `feat/gui-task-form` | Thái · create and edit form integration and verification | Real integration requires core create and update callbacks. Use the independent Edit control if the menu is pending. |
| `feat/gui-dashboard-enhancements` | Siêu · overview, toolbar, and guide integration and verification | Real integration requires core collection and view state. The toolbar can land without the New Task trigger. |
| `feat/gui-task-actions` | Cao · status and delete controls and verification | Real integration requires core status and remove callbacks. Wire Edit in the same PR if the form is ready, or in a focused follow-up. |
| `test/full-mvp` | Khôi · team integration verification, CI, final acceptance, and demo evidence | Core Demo and integrated GUI requirements from all three contributors |

Merge shared validation first, persistence and language engine in either order when independently validated, then REST and the core frontend. Verify the Core Demo using the recorded core-only baseline. Supplementary PRs can merge in any safe order as soon as their own integration dependencies and acceptance checks pass, including before `test/core-demo` merges. Cao and Thái coordinate the menu's Edit handoff and keep that menu interaction pending until verified. Split an oversized PR by working, testable scope. Preserve the approved Gate 1–6 dependencies and acceptance criteria. [Gate tracker](../../TASKS.md#dependency-order-and-acceptance)

The likely conflict points are `DashboardPage.jsx`, `TaskList.jsx`, `TaskCard.jsx`, and `Header.jsx` or `App.jsx`. Agree on mount points early, limit edits to imports and focused wiring, and identify shared-file edits in the PR. Use a separate Git worktree for concurrent work. Synchronize with the latest `main` before final review and again as needed before merge. Preserve both core behavior and completed features when resolving conflicts, and rerun the affected checks. Coordinate before any shared branch history rewrite.

## Contributor workflow and handoff

1. Read [AGENTS.md](../../AGENTS.md) and this plan. Identify the contributor, task IDs, owning specifications, and assigned scope. Synchronize with `main`, work on the appropriate non-main branch, and plan against approved contracts.
2. Implement, integrate, and test the assigned feature when dependencies are available. Use meaningful English module comments and JSDoc, run relevant component and browser checks, and check for core regressions.
3. Obtain independent review outside the implementation session, address findings, and inspect the complete changed-file inventory. With authorization, commit and push the branch and open a PR targeting `main`.
4. In the PR, record owner and task IDs, scope, spec links, shared-file edits and why they were needed, actual commands and outcomes, browser scenarios, pending checks, dependencies, and known limitations. Identify fixture-only checks and distinguish them from real application evidence.
5. Address GitHub Actions failures and human review findings. Hand off any remaining work with the last verified commit and a reproducible check. Wait for the authorized human merge decision.

The workflow applies regardless of development tool. Use GitHub as the shared record. Keep direct pushes to `main` out of the workflow.

### Team leader review and corrective commits

Khôi reviews each PR for assigned scope, completeness, correct integration, shared-file edits, architecture and spec compliance, readability and comments, test evidence, regression risks, credential handling, and GitHub Actions results. Independent review remains required for Khôi's own implementation. Human reviewers own PR approval, and Khôi retains the final merge decision.

For a minor in-scope fix, Khôi may coordinate with the contributor and add an ordinary corrective commit to the existing PR branch. This can cover integration, bugs, edge cases, tests, documentation, or a small missing requirement within the feature. Coordinate who is editing before pushing. Test and review the updated branch and require GitHub Actions checks to pass again. Request changes from the contributor for complex defects or material scope changes. Prefer the standard GitHub merge commit to preserve individual authorship. Record actual reviews and approvals.

## Testing and acceptance

| Owner | Evidence required |
| --- | --- |
| Khôi | Shared validation and calendar tests, Task Service and isolated MongoDB checks, ANTLR smoke suite, lexical and syntax diagnostics, AST, semantics and interpreter tests, REST integration, all 52 original application scenarios and pending boundary checks, core frontend walkthrough, Core Demo, system regression, CI, and Full MVP acceptance. Verify task and counter state for Analyze and invalid requests, guarded allocation under concurrency and exhaustion, and persistence after restart. Own all pending pagination and Completed disclosure checks. [Task list usability verification](../../TASKS.md#task-list-usability-verification) |
| Thái | Create and edit forms with title, priority, deadline, and tags. Verify real browser create and edit independently of the menu and toolbar, with the expected refresh. Exercise edit changes, cleared values, and preserved omitted fields. |
| Siêu | Current date and correct full-collection counts and progress for empty, filtered, selected, and populated views. Verify status and priority filters together, DSL-driven view transitions and selected-view exit, and guide content and interactions against TaskLang. Verify toolbar behavior without a New Task trigger. |
| Cao | Complete and reopen with the real API, menu behavior, confirm and cancel deletion, duplicate-action prevention, and loading and error feedback. Test task actions without the form and verify Edit delegation when it becomes available. |

Retain all original scenarios and boundary checks, including the Unicode title and deadline cases. Replace each TODO with real assertions when its behavior is implemented. Use backend `node:test` with an isolated database where applicable, frontend lint and build, and focused component or browser checks and documented walkthroughs. Add a frontend test framework only with separate approval. Exercise mutation failure, mutation success with a failed refresh, and overlapping requests that could expose stale collection, view, or pending state. For the form and delete dialogs, verify cancel and close before submission, blocked closing and duplicate submissions while pending, preserved input or confirmation on failure, and focus return when possible. Check the resulting view and confirm retry only reads the list. [Planned tests](../DSL_SPEC.md#planned-tests) · [Additional boundary checks](../DSL_SPEC.md#additional-pending-boundary-checks) · [Initialization test inventory](../verification/project-initialization.md#verification-run)

### Definition of Done

- The feature meets its approved requirements and component contract, stays within assigned scope, and preserves core behavior.
- Its real application wiring works when dependencies are available. Loading, failure, and empty states are verified where applicable. Fixture-only work is recorded as independently implemented with integration pending.
- Comments and JSDoc explain the relevant interfaces and non-obvious decisions. The changed-file inventory is focused and contains no credentials or temporary production behavior.
- Relevant checks and regressions pass. The PR records actual evidence and pending items. Independent review is complete, findings are resolved, and required CI checks pass on the updated head.
- Human approval is obtained and Khôi makes the final merge decision.

## Deadline fallback and workload

Protect the independent Core Demo first. If a supplementary feature is late, keep working controls available, use the fallback below, and record the missing GUI acceptance and actual limitations in the final report and presentation. Khôi may help finish outstanding work after coordinating ownership with the assigned contributor. Retain every approved Full MVP requirement in the roadmap.

| Contributor | Delayed GUI feature | Working Core Demo fallback |
| --- | --- | --- |
| Thái | Create and edit forms | `add` and `edit` |
| Siêu | Enhanced overview, graphical filtering, and full guide | `list`, `show`, and `filter`, basic task display, and minimal command guidance |
| Cao | Completion, reopening, and deletion controls | `done`, `reopen`, and `remove` |

Khôi carries the largest implementation and review load, including several serial dependencies and database verification. Keep core PRs narrow, settle frontend contracts early, and schedule independent checks and focused reviews before the demo. Shared frontend edits and a delayed edit handoff are the main cross-feature risks. Keep task actions and toolbar integration independently mergeable and track the Edit interaction explicitly. Allocate database and clean-checkout verification time early since the initialization CI has no executable MongoDB integration job.

## Team credit and contribution record

| Member | Proposed agreed team credit |
| --- | ---: |
| Khôi | 25% |
| Thái | 25% |
| Siêu | 25% |
| Cao | 25% |
| Total | 100% |

Confirm the proposed credit with the team and against course requirements. The percentages express agreed team credit and do not measure lines of code, commit counts, authorship, or workload. Record actual completed implementation, verification, documentation, integration assistance, report work, and presentation work with supporting evidence where available. Preserve individual Git authorship, credit completed work accurately, and confirm course rules for AI assistance, attribution, and contribution reporting before submission.
