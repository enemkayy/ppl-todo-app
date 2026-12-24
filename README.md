# Todo++

**Beyond the ordinary to-do list.**

**Todo++: A DSL-Driven Task Management Web Application** is a Principles of Programming Languages (PPL) final project in the `ppl-todo-app` repository. Its interactive console runs TaskLang 1.0 on the server and displays tokens, the parse tree, the raw AST, and semantic results alongside the persistent task list.

## Project status

Gates 1–4 passed locally, and Khôi accepted CORE-15. UI Polish, GUI forms, task actions, and dashboard enhancements were accepted and merged. Nguyen Minh Khoi accepted CORE-16 after independent review reproduced 272 passing tests with zero failures, skips, or cancellations. [Core Demo evidence and walkthrough](docs/verification/core-demo/README.md) · [CORE-16 verification](docs/verification/core-16/README.md#independent-verification-and-owner-acceptance)

**Gates 1–6 are complete.** Nguyen Minh Khoi accepted CORE-17, Gates 5–6, and Full MVP Ready on December 25, 2026. The independent local review returned **PASS** with no actionable findings and reproduced 272 passing tests with zero failures, skips, or cancellations. All four hosted CI jobs passed on PR #17 head `af7c5734e650fe53d7e0356098bc7fbd9725135c`. [CORE-17 evidence and acceptance](docs/verification/core-17/README.md) · [Hosted CI run](https://github.com/enemkayy/ppl-todo-app/actions/runs/51630835243) · [Full MVP local demo](docs/verification/core-17/DEMO.md)

## Prerequisites

- Git, Node.js 24 LTS, and npm. Local verification used Git `2.53.0.windows.2`, Node.js `24.14.1`, and npm `11.11.0`.
- To regenerate TaskLang artifacts, install Java and obtain the ANTLR Tool **4.9.2** complete JAR. Windows and Ubuntu verification used Java `25.0.2` LTS. [Get the pinned JAR](https://www.antlr.org/download/antlr-4.9.2-complete.jar).
- Backend startup requires a configured, reachable MongoDB instance. CORE-17 used MongoDB `8.3.1`. The default backend test suite runs its database-independent tests with `MONGODB_URI` unset.

## Run locally

Start MongoDB and set `MONGODB_URI` in the backend environment. For a local instance, copy `backend/.env.example` to `backend/.env` if the file is absent, then check the URI in the copy. The frontend defaults to `/api`. If you want explicit frontend configuration, copy `frontend/.env.example` to `frontend/.env` if the file is absent. Install each package from its lockfile in separate terminals.

```sh
cd backend
npm ci
npm run dev
```

```sh
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The backend verifies the unique task ID index and counter before opening the localhost listener. After startup, both `http://localhost:3000/api/health` and the Vite proxy at `http://localhost:5173/api/health` should return `{"ok":true,"data":{"status":"ok"}}`. A request to `http://localhost:5173/api/tasks` checks REST connectivity through the proxy. Run `npm start` from `backend/` to start the server without watch mode. Stop the servers with Ctrl+C. If the default ports are occupied, set `PORT` and use a Vite config that forwards `/api` to that port. [Alternate-port example](docs/verification/core-17/DEMO.md#when-the-default-web-ports-are-in-use)

In the TaskLang console, try `list`, then run `add "Study PPL" @high in 3d #school` with **Analyze** to open the stage details. **Execute** runs the command and refreshes the list after a successful write. Use `show` with the numeric task ID, or try `filter pending @high`. **Return to All** clears a filter or selected view. A list refresh failure offers a read-only retry. [TaskLang commands](docs/DSL_SPEC.md#commands)

## Environment

Use the package's `.env.example` as a template. The backend reads its optional `.env` file and honors variables already set in the process environment.

| Package | Variables |
| --- | --- |
| Backend | Defaults are `PORT=3000`, `FRONTEND_ORIGIN=http://localhost:5173`, and `APP_TIMEZONE=Asia/Ho_Chi_Minh`. Set `MONGODB_URI` to `mongodb://localhost:27017/todopp` for the local development database or supply a private MongoDB URI. |
| Frontend | `VITE_API_URL=/api`. In development, Vite forwards `/api` to `http://localhost:3000`. Keep secrets out of browser configuration. |

## Test, build, and regenerate

From the repository root, after installing both packages, run the checks below with `MONGODB_URI` unset in the shell.

```sh
npm --prefix backend test
node --test 'frontend/tests/*.test.mjs'
npm --prefix frontend run lint
npm --prefix frontend run build
```

### MongoDB persistence tests

With MongoDB listening on `127.0.0.1:27017`, set the exact dedicated test URI in the shell. Each persistence or application integration case uses a fresh database with a `todopp_test_` prefix and a random suffix. Cleanup verifies the target and drops only that case's database. Database-dependent cases are skipped when `MONGODB_URI` is unset. A disallowed or unreachable configured target fails the checks.

```powershell
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
npm --prefix backend test
Remove-Item Env:MONGODB_URI
```

```sh
MONGODB_URI=mongodb://127.0.0.1:27017/todopp_test npm --prefix backend test
```

The full suite includes Task Service persistence, REST, TaskLang, and production process scenarios. The dedicated CI job uses `mongo:8.3.1` on an isolated runner, checks readiness, and requires zero skipped tests or TODOs. The corrected hosted MongoDB job passed all 188 tests. The default backend job passed 147 tests with 41 expected MongoDB-dependent skips. [Test fixtures](backend/tests/fixtures/README.md) · [Hosted verification](docs/verification/core-17/README.md#successful-hosted-verification)

### Regenerate TaskLang artifacts

Set `ANTLR_JAR` in the shell before regenerating. The script checks the tool version and writes seven artifacts under `backend/src/dsl/generated/`.

```powershell
$env:ANTLR_JAR = 'C:/antlr/antlr4-4.9.2-complete.jar'
npm --prefix backend run generate:antlr
```

```sh
ANTLR_JAR=/path/to/antlr-4.9.2-complete.jar npm --prefix backend run generate:antlr
```

The [Gate 1 evidence](docs/verification/gate-1-antlr.md) includes the checksum and test inputs. The [initialization verification report](docs/verification/project-initialization.md) records the complete file tree and actual checks.

## Repository layout and dependencies

| Directory | Responsibility |
| --- | --- |
| `frontend/` | Vite, React, Tailwind CSS, the dashboard, core task and TaskLang components, shared Axios adapters, and task and console hooks |
| `backend/` | Express startup and routes, shared Task Service and storage, TaskLang grammar and artifacts, and tests |
| `.github/` | CI workflow and pull request template |
| `docs/` | Specifications, UI reference, plans, and verification records |

`DashboardPage` composes the overview, TaskLang console, toolbar, task list, and task dialogs. The console and GUI share the collection and mutation handlers in `useTasks`. The header opens the full DSL Guide. [Frontend state architecture](docs/ARCHITECTURE.md#frontend-state)

| Package | Direct dependencies pinned in the manifests |
| --- | --- |
| Frontend runtime | React and React DOM `19.3.1`, Lucide React `1.92.0`, Axios `1.22.0` |
| Frontend tooling | Vite `8.4.3`, React Vite plugin `6.3.1`, Tailwind CSS and its Vite plugin `4.3.5`, ESLint `10.17.0`, `@eslint/js` `10.0.1`, React Hooks plugin `7.1.1`, React Refresh plugin `0.5.8`, `globals` `17.15.0` |
| Backend runtime | Express `5.3.0`, Mongoose `9.13.5`, CORS `2.8.6`, ANTLR runtime `4.9.2` |

## Project documents

| Read | For |
| --- | --- |
| [Product brief](PRODUCT.md) | Scope, objectives, and MVP acceptance |
| [UI design](DESIGN.md) and [visual reference](docs/references/ui-reference.png) | Layout, branding, and interaction states |
| [Architecture](docs/ARCHITECTURE.md) and [offline visual companion](docs/ARCHITECTURE.html) | Components, data flow, and persistence |
| [TaskLang specification](docs/DSL_SPEC.md) | Commands, grammar, semantics, and planned language tests |
| [API specification](docs/API_SPEC.md) | REST request, response, and error contracts |
| [Roadmap](TASKS.md) | Implementation gates and acceptance status |
| [Core Demo verification](docs/verification/core-demo/README.md) | Core-only baseline, acceptance evidence, and demo walkthrough |
| [CORE-16 verification](docs/verification/core-16/README.md) | Integrated browser, REST, and MongoDB coverage and reproduction commands |
| [CORE-17 verification](docs/verification/core-17/README.md) and [local demo](docs/verification/core-17/DEMO.md) | Full MVP acceptance evidence, dedicated MongoDB CI, clean setup, and the presentation walkthrough |
| [Team assignment plan](docs/plans/TEAM_ASSIGNMENT.md) | Contributor tasks, file ownership, and approved frontend integration contracts |
| [Shared contributor instructions](AGENTS.md) | Development, testing, and pull request workflow |
