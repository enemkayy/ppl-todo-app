# Todo++ project initialization verification

Local verification passed on December 15, 2026 on `chore/project-initialization`, based on `93de005`. Independent review approved publication as PR #2 after two minor corrections. Database integration remains pending.

## Runnable modules and implementation boundaries

| Area | Functional in this baseline | Pending |
| --- | --- | --- |
| Frontend | Vite/React shell with the application layout in `App.jsx` and dashboard composition in `src/pages/DashboardPage.jsx`, Tailwind setup, ESLint, same-origin development proxy, and Axios adapters | Shared task and DSL state coordination in `DashboardPage`, full UI, view hooks, task control and guide interactions, analysis viewers, and date display |
| Backend HTTP | Environment defaults, JSON parsing, CORS, safe transport error envelopes, localhost process startup, and `GET /api/health` | Seven other approved routes and task and DSL controller error mapping |
| Task and storage | Shared Task Service signature with seven operations, proposed module dependencies, and explicit pending errors | Shared business rules, schemas, database startup, repositories, reads and mutations, and guarded sequence allocation |
| TaskLang | Approved grammar, generated JavaScript and metadata, reproducible generator, and all 11 smoke assertions | Production diagnostics, raw AST visitor, semantic normalization, interpreter, and Analyze and Execute orchestration |
| Infrastructure | Lockfiles, environment examples, LF configuration, authoring standards, PR template, and CI definition | First hosted CI run and a MongoDB integration job with real tests |

Only the liveness router is mounted in the Express app. The HTTP test probes all seven pending endpoints and sees 404. Neither process startup nor the active route imports the task service, persistence, or DSL pipeline. The `createTaskService` interface exposes `createTask`, `getAllTasks`, `getTaskById`, `updateTask`, `updateTaskStatus`, `deleteTask`, and `filterTasks` to future HTTP and DSL callers. The Analyze interface receives a read-only lookup, and Execute receives the shared service. Both take an explicit clock and timezone. See the [architecture](../ARCHITECTURE.md#initialized-repository-layout) for the dependency boundaries and the [README](../../README.md#repository-layout-and-dependencies) for direct dependency versions.

The [contributor instructions](../../AGENTS.md#coding-and-commenting-standards) now require module descriptions, JSDoc for important exports, input and return expectations, side effects and exceptions, specific TODOs, and comments that explain non-obvious rules. `CLAUDE.md` continues to import `AGENTS.md`.

## Verification run

| Check | Command or method | Result |
| --- | --- | --- |
| Clean dependency installs | `npm ci --no-fund` in each package on Windows and `npm ci` in fresh package directories on Ubuntu 24.04 | Passed with both lockfiles |
| Frontend lint and build | `npm run lint` and `npm run build` in `frontend/` on Windows and Ubuntu | Passed |
| Frontend development | `npm run dev` in `frontend/`, plus HTTP GETs for `/` and `/src/main.jsx` | Vite started and served both with HTTP 200 |
| Backend development and regular startup | `npm run dev` and `npm start` in `backend/` | Both started with no local environment file or database credentials |
| Direct and proxied liveness | GET `http://localhost:3000/api/health` and `http://localhost:5173/api/health` | HTTP 200 and exact `{"ok":true,"data":{"status":"ok"}}` at both URLs |
| Backend suite | `npm test` in `backend/` on Windows and Ubuntu | 14 passed, 0 failed, 0 skipped, 0 cancelled, 83 TODO |
| Grammar consistency | `npm --prefix backend run generate:antlr` with the checksummed JAR and byte comparison on Windows and Ubuntu | Grammar and all seven generated artifacts matched across platforms |
| Authored source and TODO inventory | Frontend ESLint, backend `node --check`, and scenario IDs checked against `DSL_SPEC.md` | All 37 backend JavaScript files checked passed. All 52 original IDs occur once among the TODOs, plus 31 additional checks |
| Inactive backend modules | Import backend modules without starting the server, then call the pending Task Service and pipeline operations | Imports left Mongoose disconnected. Every attempted operation failed explicitly without reading its dependencies |
| CI workflow | `go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/ci.yml` | Passed locally |
| Documentation and Git scope | Relative links and anchors, `git diff --check`, ignored-path checks, and comparisons to the foundation commit | All 66 local links and anchors resolved. Approved UI PNG SHA-256 remains `3a27e6f14e505152627623daff6a4d5af599440dab18c69570320cd0545b27e0` |
| Process cleanup | Terminated the development and start sessions and checked ports 3000 and 5173 | Both ports were free |

The 14 passing assertions comprise 11 ANTLR smoke checks and three HTTP infrastructure checks for health and CORS, unavailable task and DSL routes, and malformed JSON handling. The [Gate 1 report](gate-1-antlr.md) records the diagnostics and the recovered-tree display limitation. All 52 application scenarios remain pending.

### Dashboard page refinement

`App.jsx` keeps the header, footer, and main layout. `DashboardPage` renders the three existing dashboard regions and will coordinate the task and DSL hooks. On Windows, `npm run lint` and `npm run build` passed in `frontend/`. React static markup and the production CSS matched byte-for-byte before and after the move.

### Grammar documentation refinement

The owner's comments in [TaskDSL.g4](../../backend/src/dsl/grammar/TaskDSL.g4) are mirrored in the [formal grammar](../DSL_SPEC.md#formal-grammar). A comparison against the foundation specification and the original review ZIP found all 39 active grammar lines identical and in the same order. The owner added 44 comment lines and 31 blank lines. A final LF was added to the grammar to match the fenced block exactly. The smoke-test equality assertion stayed intact.

With `ANTLR_JAR=C:/antlr/antlr4-4.9.2-complete.jar`, `npm --prefix backend run generate:antlr` used ANTLR Tool 4.9.2. All seven generated files matched the original review ZIP byte-for-byte, including the lexer, parser, visitor, and four metadata files. On Windows, `npm --prefix backend test` reported **14 passed, 0 failed, 0 skipped, 83 TODO** and `git diff --check` passed.

The [historical Gate 1 run](gate-1-antlr.md) used the original uncommented grammar. The archived Gate 1 hash and evidence still describe that run. The commented grammar has SHA-256 `05d1d672ff59e680542d2f6e678427f887dca9b5e0ea6503f3082702bec7af03`.

### Independent review

The reviewer approved publication with no blocking or critical findings. The reviewed baseline contained 95 project files, comprising 83 new files, seven modified tracked files, and five unchanged tracked files.

- Verified ZIP integrity and SHA-256 for all 95 project files. The basic credential-pattern scan found no matches.
- Verified all 39 active grammar lines in their original order, exact equality with the specification, and all seven generated artifacts byte-for-byte against the previous review package.
- Verified all 52 original scenario IDs and 83 TODO tests, backend source syntax, and all 70 existing documentation links and anchors.
- Verified that all seven Task Service stubs and both pipeline stubs fail explicitly without accessing dependencies.

The reviewer used Node 22 and had insufficient cached dependencies to rerun the full Node 24 suite. The executable test results above come from the implementation session. GitHub-hosted CI was pending at the time of review.

Both minor findings were addressed. The modified-file inventory now includes `docs/DSL_SPEC.md`, and `DESIGN.md` records the existing browser title `Todo++ - Command-Driven Task Management` with the owner-approved hyphen.

### Generated whitespace verification

The first staged whitespace check flagged 29 cases of mixed space-tab indentation in the ANTLR 4.9.2 generated parser. The scoped attribute rule adds `-space-before-tab` only under `backend/src/dsl/generated/`, alongside the existing generated-file whitespace exceptions and LF enforcement. `git check-attr` confirmed the rule, and a test with the same indentation confirmed Git still flags it in handwritten source.

ANTLR regeneration produced seven byte-for-byte identical artifacts. Both `git diff --check` and `git diff --cached --check` passed after the correction. The staged file inventory and credential-pattern scan were verified again. The backend rerun reported 14 passed, 0 failed, and 83 TODO, and frontend lint and build passed.

## CI and publication

The workflow is configured for pull requests targeting `main` and pushes to `main`. The three jobs are **Frontend lint and build**, **Backend tests**, and **ANTLR generation consistency**. The grammar job checks the official JAR checksum and generator version before checking for artifact drift. The [dedicated MongoDB service plan](../ARCHITECTURE.md#environment-and-verification) will be activated with executable persistence tests. No GitHub-hosted result is available yet.

The publication inventory contains 95 project files, comprising 83 new files, eight modified tracked files, and four unchanged tracked files. This gives 91 changed files relative to `main`. The PR introduces `.gitattributes` as one of the 83 new files. The modified foundation files are `.gitignore`, `AGENTS.md`, `DESIGN.md`, `README.md`, `TASKS.md`, `docs/ARCHITECTURE.md`, `docs/ARCHITECTURE.html`, and `docs/DSL_SPEC.md`.

## Complete repository tree

```text
ppl-todo-app/
├── .gitattributes
├── .github/
│   ├── pull_request_template.md
│   └── workflows/
│       └── ci.yml
├── .gitignore
├── AGENTS.md
├── backend/
│   ├── .env.example
│   ├── package-lock.json
│   ├── package.json
│   ├── scripts/
│   │   └── generate-antlr.mjs
│   ├── src/
│   │   ├── app.js
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   └── env.js
│   │   ├── controllers/
│   │   │   ├── dslController.js
│   │   │   └── taskController.js
│   │   ├── dsl/
│   │   │   ├── ASTGeneration.js
│   │   │   ├── ASTUtils.js
│   │   │   ├── CodeRunner.js
│   │   │   ├── ErrorListener.js
│   │   │   ├── generated/
│   │   │   │   ├── TaskDSL.interp
│   │   │   │   ├── TaskDSL.tokens
│   │   │   │   ├── TaskDSLLexer.interp
│   │   │   │   ├── TaskDSLLexer.js
│   │   │   │   ├── TaskDSLLexer.tokens
│   │   │   │   ├── TaskDSLParser.js
│   │   │   │   └── TaskDSLVisitor.js
│   │   │   ├── grammar/
│   │   │   │   └── TaskDSL.g4
│   │   │   ├── pipeline.js
│   │   │   └── SemanticAnalyzer.js
│   │   ├── middleware/
│   │   │   └── errorHandler.js
│   │   ├── models/
│   │   │   ├── counterModel.js
│   │   │   └── taskModel.js
│   │   ├── repositories/
│   │   │   ├── counterRepository.js
│   │   │   └── taskRepository.js
│   │   ├── routes/
│   │   │   ├── dslRoutes.js
│   │   │   ├── healthRoutes.js
│   │   │   └── taskRoutes.js
│   │   ├── server.js
│   │   ├── services/
│   │   │   └── taskService.js
│   │   ├── utils/
│   │   │   ├── dateUtils.js
│   │   │   └── errors.js
│   │   └── validators/
│   │       └── taskValidator.js
│   └── tests/
│       ├── fixtures/
│       │   └── README.md
│       ├── integration/
│       │   ├── dslApi.test.js
│       │   ├── health.test.js
│       │   ├── persistence.test.js
│       │   └── taskApi.test.js
│       └── unit/
│           ├── antlr-smoke.test.js
│           ├── ast.test.js
│           ├── interpreter.test.js
│           ├── semantic.test.js
│           └── taskService.test.js
├── CLAUDE.md
├── DESIGN.md
├── docs/
│   ├── API_SPEC.md
│   ├── ARCHITECTURE.html
│   ├── ARCHITECTURE.md
│   ├── DSL_SPEC.md
│   ├── plans/
│   │   └── .gitkeep
│   ├── references/
│   │   └── ui-reference.png
│   └── verification/
│       ├── gate-1-antlr.md
│       └── project-initialization.md
├── frontend/
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── public/
│   │   └── .gitkeep
│   ├── src/
│   │   ├── api/
│   │   │   ├── axiosClient.js
│   │   │   ├── dslApi.js
│   │   │   └── taskApi.js
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── dsl/
│   │   │   │   ├── AnalysisViewer.jsx
│   │   │   │   ├── ASTViewer.jsx
│   │   │   │   ├── DSLConsole.jsx
│   │   │   │   ├── DSLGuide.jsx
│   │   │   │   ├── ParseTreeViewer.jsx
│   │   │   │   ├── SemanticViewer.jsx
│   │   │   │   └── TokenViewer.jsx
│   │   │   ├── layout/
│   │   │   │   ├── Footer.jsx
│   │   │   │   └── Header.jsx
│   │   │   ├── overview/
│   │   │   │   └── TaskOverview.jsx
│   │   │   └── tasks/
│   │   │       ├── TaskCard.jsx
│   │   │       ├── TaskFormModal.jsx
│   │   │       ├── TaskList.jsx
│   │   │       └── TaskToolbar.jsx
│   │   ├── hooks/
│   │   │   ├── useDSL.js
│   │   │   └── useTasks.js
│   │   ├── index.css
│   │   ├── main.jsx
│   │   ├── pages/
│   │   │   └── DashboardPage.jsx
│   │   └── utils/
│   │       └── formatDate.js
│   └── vite.config.js
├── PRODUCT.md
├── README.md
└── TASKS.md
```
