# Todo++ architecture

Foundation baseline · 2026-12-15

This is the canonical technical architecture. It records approved design. Implementation, dependency installation, runtime compatibility, and application tests are pending. The [offline architecture view](ARCHITECTURE.html) is a companion derived from this document.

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
| Task Service | Own task business rules for both GUI and DSL, including defaults, field validation, and normalization. Expose `createTask`, `getAllTasks`, `getTaskById`, `updateTask`, `updateTaskStatus`, `deleteTask`, and `filterTasks`. A REST patch that includes status and other fields is one task update. |
| Task Repository and models | Perform task queries, atomic task updates and deletes, and counter allocation. Mongoose models define task shape and constraints and maintain timestamps. Keep the repository task-specific and use explicit dependencies. |

The normal task path is **React → Express routes → controllers → Task Service → Task Repository → Mongoose → MongoDB**. DSL requests enter the pipeline from their controllers. The semantic lookup reaches the same repository through Task Service, and only Execute dispatches a validated command through the interpreter. The [language specification](DSL_SPEC.md) defines the pipeline artifacts and semantic rules. The [API specification](API_SPEC.md) defines the HTTP boundary.

### Analyze and Execute

- **Analyze** runs the lexer, parser, visitor, and semantic analyzer, then returns the artifacts. Its only database access is a task-existence read when needed. Keep task writes and counter allocation outside the Analyze call path.
- **Execute** reruns the same stages from the submitted text against current data. Invoke the interpreter only after all stages pass. Validate both GUI and DSL inputs before reaching any storage mutation. Use the actual result of an update or delete to detect a task lost after validation. Report failures through the API contract.
- Semantic Analysis resolves and validates the calendar date using the request’s single clock sample. Each Execute request uses its own sample. The normalized command carries `dueDate` as a `YYYY-MM-DD` string, `null` for an explicit clear, or an absent field for an omitted deadline on update. Persist deadlines as calendar strings and timestamps as MongoDB `Date` values.

### Frontend state

Keep a full task collection for overview counts and one state model for filtered or selected-task views. Keep console input, pipeline output, pending requests, and modal state in React Hooks. Use the [UI design](../DESIGN.md) for view transitions, stale-response handling, and refresh feedback.

## Storage and concurrency

**`tasks` collection.** MongoDB keeps its internal `_id` as an ObjectId. A unique index protects the positive safe-integer public `id`. Store the trimmed title, status (`pending` or `completed`), priority (`low`, `medium`, or `high`), `dueDate` as `YYYY-MM-DD` or `null`, normalized string `tags`, and `createdAt` and `updatedAt` as MongoDB `Date` values. Defaults are pending, medium, `null`, and `[]`. The API serializes the eight approved public fields. Keep service and model constraints aligned, including calendar validation.

**Shared title validation.** Use the same title rule for GUI and DSL operations, including Semantic Analysis. Require 1–200 Unicode code points after trimming. Use a custom Mongoose title validator that calls the shared rule on creates and updates, and enable update validators. The rule uses code points even when a title occupies more UTF-16 code units.

**`counters` collection.** Use one document with `_id: "taskId"` and a numeric `sequence`. Verify the unique task ID index and validate the counter before accepting requests. Read the maximum existing public task ID before reading the counter so a concurrent valid allocation cannot make an earlier counter read appear stale. When no tasks and no counter exist, seed `sequence: 0` with an insert-only operation keyed by `_id`. Concurrent initialization must preserve an existing counter. If an initialization race is detected, re-read the existing counter. An existing sequence must be a nonnegative safe integer and at least the maximum existing public task ID, if any. If the counter is missing while tasks exist, or if the sequence fails validation, fail startup and report the inconsistency. Preserve the stored counter and task data for explicit review.

**Allocation.** After a create request passes validation, allocate the ID with one atomic `$inc` on the existing counter and return the incremented sequence. Match `_id: "taskId"` and `0 <= sequence < Number.MAX_SAFE_INTEGER` in the update predicate, with upsert disabled. Treat exhaustion or a missing counter as a system failure. Use the counter for every creation, including after deletions. A failed insert after allocation can leave a gap. An invalid request allocates nothing. Verify the index, startup behavior, concurrency, and exhaustion with a dedicated test database.

## Planned repository layout

- `frontend/` holds its manifest, lockfile, Vite configuration, environment example, public assets, and `src/` for the shared API client, components, hooks, styles, `App.jsx`, and `main.jsx`.
- `backend/` holds its manifest, lockfile, environment example, scripts, and DSL, service, and integration tests. In `src/`, separate `app.js`, which assembles the Express app for tests, from `server.js`, which connects storage and starts the server. Use modules for config, routes, controllers, middleware, services, repositories, models, and `dsl/`.
- `backend/src/dsl/grammar/TaskDSL.g4` is the planned grammar file. `backend/src/dsl/generated/` holds `TaskDSLLexer.js`, `TaskDSLParser.js`, `TaskDSLVisitor.js`, and generated `.tokens` and `.interp` metadata. The authored DSL modules are `ASTUtils.js`, `ASTGeneration.js`, `SemanticAnalyzer.js`, `CodeRunner.js`, `ErrorListener.js`, and `pipeline.js`.
- `.github/` will hold CI and the pull request template. Use `docs/plans/` for task-specific plans when needed. Create directories as their work begins.

## Planned environment and verification

| Component | Proposed local setting |
| --- | --- |
| Backend | `PORT=3000`, `APP_TIMEZONE=Asia/Ho_Chi_Minh`, `FRONTEND_ORIGIN=http://localhost:5173`. Set `MONGODB_URI` to `mongodb://localhost:27017/todopp` for local MongoDB or to the private Atlas connection string for the `todopp` development database. |
| Frontend | `VITE_API_URL=/api`, with the Vite dev proxy forwarding API requests to `http://localhost:3000`. Keep browser-exposed variables public and MongoDB credentials server-side. |

- Before implementing the DSL pipeline, generate the approved draft with the lab ANTLR `4.9.2` JAR and `-Dlanguage=JavaScript -visitor -no-listener`. Verify the generated imports, parsing through EOF, visitor, and diagnostics in plain Node 24 ES Modules using the exact `antlr4@4.9.2` runtime. Keep the generator path configurable across platforms. Java and the JAR are needed for regeneration only. Report incompatible behavior for human review before changing approved technology.
- Use `node:test` for lexer/parser, AST, semantics, interpreter dispatch, service, and API checks. Connect automated database tests only to a dedicated test database separate from development, shared demo, and production databases. Check both collections for no-write cases. Use a frozen clock for date cases. The [roadmap](../TASKS.md) gives the acceptance gates.
- Plan an Ubuntu GitHub Actions run with frontend `npm ci`, lint and build, and backend `npm ci` and tests with a dedicated MongoDB service. Keep Atlas credentials out of local unit tests and CI. Verify generated-file drift in a regeneration check if feasible. Exact dependency versions beyond the ANTLR pin and final scripts will be confirmed during initialization.
- If the course requires live hosting, use Vercel for the frontend, Render for the backend, and Atlas for storage. Set the public API base URL including `/api` and configure the backend CORS origin to the frontend URL. Keep the Atlas URI in the backend host configuration. Public demo data is shared and mutable. Hosting, accounts, credentials, and CI configuration are pending.
