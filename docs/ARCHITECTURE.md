# Todo++ architecture

This is the canonical technical architecture. CORE-01 through CORE-04 implement shared errors, task validation, calendar utilities, MongoDB readiness, models and repositories, and the shared Task Service. CORE-05 through CORE-08 implement the TaskLang engine. CORE-09 and CORE-10 implement the task and DSL REST endpoints and compose production startup. CORE-11 through CORE-14 implement the core dashboard, TaskLang console, analysis viewers, and shared frontend state. [Offline architecture view](ARCHITECTURE.html) · [Core frontend evidence](../TASKS.md#core-frontend)

## Three tiers

| Tier | Approved stack and purpose |
| --- | --- |
| Presentation | React, Vite, Tailwind CSS, Lucide React, Axios, JavaScript ES Modules, and React Hooks. A shared Axios client calls the REST API. One page with local React state covers the MVP. |
| Application | Node.js 24 LTS, Express, REST/JSON, and JavaScript ES Modules. The backend is a modular monolith. TaskLang runs server-side with the ANTLR JavaScript target. The tool and npm runtime are both pinned to `4.9.2`. |
| Persistence | MongoDB through Mongoose. Local development and the local demo can use a local MongoDB instance or MongoDB Atlas through `MONGODB_URI`. Atlas is the proposed database for optional cloud deployment. |

## Request paths and module boundaries

| Module | Responsibility |
| --- | --- |
| Routes and controllers | Accept REST requests, validate transport input, call the task service or DSL pipeline, and map outcomes to API envelopes. GUI task requests go directly to the shared service after request validation. |
| DSL pipeline | Feed raw text to the generated lexer and parser. The custom visitor builds the raw AST and retains relative and absolute deadline expressions. Semantic Analysis validates and normalizes the command, including resolving deadlines. A custom error listener collects lexer and parser diagnostics. The semantic analyzer uses a read-only task lookup through Task Service. |
| Interpreter (`CodeRunner`) | Dispatch a successfully validated Execute command to Task Service. Forward the normalized `dueDate` without recalculating it, preserving a clear or omitted field on update. |
| Task Service | Own task business rules for both GUI and DSL, including defaults, field validation, and normalization. Implements `createTask`, `getAllTasks`, `getTaskById`, `updateTask`, `updateTaskStatus`, `deleteTask`, and `filterTasks`. Lists and matching filter results use ascending public ID as the approved deterministic order. A REST patch that includes status and other fields is one task update. |
| Task Repository and models | Perform task queries, atomic task updates and deletes, and counter allocation. Mongoose models define task shape and constraints and maintain timestamps. Keep the repository task-specific and use explicit dependencies. |

The normal task path is **React → Express routes → controllers → Task Service → Task Repository → Mongoose → MongoDB**. DSL requests enter the pipeline from their controllers. The semantic lookup reaches the same repository through Task Service, and only Execute dispatches a validated command through the interpreter. The [language specification](DSL_SPEC.md) defines the pipeline artifacts and semantic rules. The [API specification](API_SPEC.md) defines the HTTP boundary.

### Analyze and Execute

- **Analyze** runs the lexer, parser, visitor, and semantic analyzer, then returns the artifacts. Its only database access is a task-existence read when needed. Keep task writes and counter allocation outside the Analyze call path.
- **Execute** reruns the same stages from the submitted text against current data. Invoke the interpreter only after all stages pass. Validate both GUI and DSL inputs before reaching any storage mutation. Use the actual result of an update or delete to detect a task lost after validation. Report failures through the API contract.
- Semantic Analysis resolves and validates the calendar date using the request’s single clock sample. Each Execute request uses its own sample. The normalized command carries `dueDate` as a `YYYY-MM-DD` string, `null` for an explicit clear, or an absent field for an omitted deadline on update. Persist deadlines as calendar strings and timestamps as MongoDB `Date` values.

### Frontend state

`App.jsx` owns the header, footer, and main layout. `DashboardPage.jsx` composes the overview heading, TaskLang console, and task list. It passes `today` in `Asia/Ho_Chi_Minh`, full-collection `counts`, and `isLoading` to the overview. It connects `useDSL` to `useTasks.executeWithTasks`, which processes the server's Execute result.

`useTasks` owns the collection, full-collection counts and completion percentage, and one active view. The data flow is **complete collection or complete matching results → active task view → status grouping → client-side pagination → visible task cards**. `TaskList` renders `TaskCard` and `TaskPagination` using the resulting group pages. A selected task from `show` renders directly and bypasses grouping and pagination.

The Axios adapters keep the approved wire shapes. Unfiltered task-list reads and TaskLang `list` return the full collection. Task-list GET uses the pinned Axios Fetch adapter with `cache: 'no-store'` so a post-mutation refresh gets its own response even with a list read already in flight. TaskLang `filter` supplies complete matching results and replaces both criteria. The shared view applies the same local predicate to GUI filter changes and subsequent full-list reads, preserving ascending IDs. Page changes and Completed toggles operate in memory with zero network requests or persistent writes. [REST routes](API_SPEC.md#routes)

`useTasks` tracks two page positions and Completed disclosure. The reducer applies list reads to the current view and clamps pages when result counts shrink. A list request sequence protects newer collection reads. A presentation revision protects later filters, page changes, and disclosure from older Execute reads. A shared operation lock serializes Execute and GUI writes while list reads can overlap. Every successful mutation resets to All and starts a full refresh. Read failure exposes the stale-list state and read-only retry while the originating mutation retains its successful outcome. [Task view and feedback](../DESIGN.md#task-view-and-feedback)

`useDSL` owns raw command input, console pending state, feedback, and Show Details. An input revision invalidates old feedback and artifacts even when the same text is restored. Successful in-flight writes still complete the shared task reset and refresh. Analyze updates the console and viewers only. Viewers render server-reported stage statuses and artifacts, including a recovered parse tree when syntax fails. [Console design](../DESIGN.md#console-and-analysis)

Supplementary owners integrate through the seven approved component contracts. In `DashboardPage`, bind `createTask` and `updateTask` to the form, `deleteTask` to confirmation, and `onFiltersChange`, `criteria`, `viewKind`, and `counts` to the toolbar. Pass the optional form trigger at the heading or through the toolbar. The task list accepts a `renderTaskActions(task)` callback for the card action slot. Derive the task-specific pending prop from `pendingOperation` and bind `setTaskStatus` and the local Edit and Delete handlers there. The header is the guide composition point. GUI mutation promises resolve to the approved success or failure envelope. [Frontend component contracts](plans/TEAM_ASSIGNMENT.md#approved-frontend-component-contracts)

## Storage and concurrency

**Connection readiness.** `connectDatabase(uri)` opens a Mongoose connection, registers the Task and Counter models, verifies the unique public task ID index, and initializes or validates the task ID counter before returning. It closes the connection on failure. The server entry point uses the ready connection's models to construct the repositories and one shared Task Service, then binds to localhost. A readiness failure prevents the listener from opening. A bind failure releases the ready database connection. On shutdown, the server stops accepting requests, finishes active HTTP responses, and closes the connection.

**`tasks` collection.** MongoDB keeps its internal `_id` as an ObjectId. A unique index protects the positive safe-integer public `id`. Store the trimmed title, status (`pending` or `completed`), priority (`low`, `medium`, or `high`), `dueDate` as `YYYY-MM-DD` or `null`, normalized string `tags`, and `createdAt` and `updatedAt` as MongoDB `Date` values. Defaults are pending, medium, `null`, and `[]`. The API serializes the eight approved public fields. Keep service and model constraints aligned, including calendar validation.

**Shared title validation.** Use the same title rule for GUI and DSL operations, including Semantic Analysis. Require 1–200 Unicode code points after trimming. Use a custom Mongoose title validator that calls the shared rule on creates and updates, and enable update validators. The rule uses code points even when a title occupies more UTF-16 code units.

**`counters` collection.** Use one document with `_id: "taskId"` and a numeric `sequence`. Verify the unique task ID index and validate the counter before accepting requests. Read the maximum existing public task ID before reading the counter so a concurrent valid allocation cannot make an earlier counter read appear stale. When no tasks and no counter exist, seed `sequence: 0` with an insert-only operation keyed by `_id`. Concurrent initialization must preserve an existing counter. If an initialization race is detected, re-read the existing counter. An existing sequence must be a nonnegative safe integer and at least the maximum existing public task ID, if any. If the counter is missing while tasks exist, or if the sequence fails validation, fail startup and report the inconsistency. Preserve the stored counter and task data for explicit review.

**Allocation.** After a create request passes validation, allocate the ID with one atomic `$inc` on the existing counter and return the incremented sequence. Match `_id: "taskId"` and `0 <= sequence < Number.MAX_SAFE_INTEGER` in the update predicate, with upsert disabled. Treat exhaustion or a missing counter as a system failure. Use the counter for every creation, including after deletions. A failed insert after allocation can leave a gap. An invalid request allocates nothing. Verify the index, startup behavior, concurrency, and exhaustion with a dedicated test database.

## Initialized repository layout

| Directory | Responsibility and status |
| --- | --- |
| `frontend/src/App.jsx`, `frontend/src/pages/` | Application layout and dashboard composition using the shared task and console hooks. |
| `frontend/src/api/` | One Axios client, task and DSL adapters, and a shared reader for safe API errors and partial DSL analysis. |
| `frontend/src/components/`, `frontend/src/hooks/`, `frontend/src/utils/` | Core list, console and analysis components, request and view state, pagination derivation, and calendar display helpers. |
| `backend/src/config/`, `backend/src/app.js`, `backend/src/server.js` | Read local settings, provide reusable MongoDB readiness, assemble Express separately from startup, and bind and close the local HTTP listener. |
| `backend/src/routes/`, `backend/src/controllers/`, `backend/src/middleware/` | Task, DSL and liveness route registration, transport validation, response mapping, and safe error envelopes. |
| `backend/src/services/`, `backend/src/validators/`, `backend/src/utils/` | Shared task rules, field validation, calendar helpers, and backend errors. The Task Service factory implements all seven operations with explicit repository dependencies. |
| `backend/src/repositories/`, `backend/src/models/` | Implemented Task and Counter models and repositories, with explicit connection or model dependencies. |
| `backend/src/dsl/` | Approved grammar under `grammar/`, ANTLR output under `generated/`, and the implemented diagnostic listener, AST visitor, semantic analyzer, interpreter, and pipeline. |
| `backend/scripts/`, `backend/tests/` | Reproducible grammar generation, executable smoke, HTTP, unit, and opt-in MongoDB persistence and application integration tests. |
| `.github/`, `docs/` | CI and PR workflow, specifications, plans, verification records, and the approved UI reference. |

`createApp({frontendOrigin, appTimezone, taskService, clock})` takes explicit dependencies. The optional clock defaults to the current time. The factory assembles CORS, JSON parsing, routes and error handling without opening a listener or database connection. Analyze receives a read-only task lookup, the clock and timezone. Execute receives the same Task Service as the Task REST controller and uses its lookup for fresh semantic validation. The DSL controller maps the pipeline's stage and dispatch outcomes to HTTP and exposes only its approved public fields. Logs retain the failed stage and a numeric database error code when available. [REST contract](API_SPEC.md) · [Language specification](DSL_SPEC.md)

## Environment and verification

| Component | Local setting |
| --- | --- |
| Backend | `PORT=3000`, `APP_TIMEZONE=Asia/Ho_Chi_Minh`, `FRONTEND_ORIGIN=http://localhost:5173`. The server binds to localhost. Set `MONGODB_URI=mongodb://localhost:27017/todopp` for local development or provide a private MongoDB URI. |
| Frontend | `VITE_API_URL=/api`. The Vite development server forwards `/api` to `http://localhost:3000`. Keep credentials in the server environment. |

- Run the backend checks with `node:test` through `npm test`. [Gate 1](verification/gate-1-antlr.md) recorded compatibility with the exact tool and runtime pins. Java and `ANTLR_JAR` are needed for regeneration. The generation script uses a relative grammar input and LF output, verified on Windows and Ubuntu.
- The GitHub Actions workflow targets Linux with Node.js 24. Frontend lint and build, backend tests, and ANTLR generation consistency passed on the hosted initialization PR and the post-merge build. [Initialization CI evidence](../TASKS.md#initialization-infrastructure)
- Gate 2 passed all 43 language scenarios and the additional engine boundary checks using an isolated Task Service double and frozen clocks. [Gate 2 evidence](../TASKS.md#tasklang-engine)
- Gate 3 passed against a dedicated local MongoDB server. The dedicated MongoDB CI job remains pending. For that job, use a pinned MongoDB service image with port `27017` published to the runner and a readiness check such as `mongosh --eval 'db.adminCommand({ ping: 1 })'`. Scope `MONGODB_URI=mongodb://127.0.0.1:27017/todopp_test` to that job. The suite uses isolated fixtures and checks both tasks and counters for no-write cases. [Gate 3 evidence](../TASKS.md#task-service-and-persistence) · [Test commands](../README.md#mongodb-persistence-tests)
- Gate 4 passed local HTTP contract and application scenarios E01–E09, including restart of the production entry point, shared ID allocation, and a rejected MongoDB write with complete analysis. [Gate 4 evidence](../TASKS.md#rest-and-dsl-integration)
- CORE-15 passed local verification from the core-only baseline. The browser regression used the production frontend build, Express routes, and isolated MongoDB. A separate walkthrough used Vite's development proxy and the actual backend entry point to verify persistence across reload and restart. The independent focused follow-up passed and Khôi accepted CORE-15 and the task card refinement. Supplementary GUI integration and Gates 5–6 remain pending. [Core Demo evidence](verification/core-demo/README.md)
- If the course requires live hosting, use Vercel for the frontend, Render for the backend, and Atlas for storage. Set the public API base URL including `/api` and configure the backend CORS origin to the frontend URL. Store the Atlas URI in the backend host configuration. Public demo data is shared and mutable. Hosting, accounts, and credentials are pending.
