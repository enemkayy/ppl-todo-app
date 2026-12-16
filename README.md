# Todo++

**Beyond the ordinary to-do list.**

**Todo++: A DSL-Driven Task Management Web Application** is a Principles of Programming Languages (PPL) final project in the `ppl-todo-app` repository. The app is designed to combine a graphical task list with TaskLang 1.0, an interpreted command language. Its console will expose tokens, parse trees, ASTs, and semantic validation.

## Project status

The TaskLang engine passed all 43 language scenarios A01–D14. The Task REST and TaskLang endpoints share one MongoDB-backed Task Service. Local Gate 4 verification passed application scenarios E01–E09, including an actual server restart. The frontend is a React shell. Browser acceptance, Core Demo and Full MVP verification remain pending. [Roadmap and verification](TASKS.md)

## Prerequisites

- Git, Node.js 24 LTS, and npm. Local verification used Git `2.53.0.windows.2`, Node.js `24.14.1`, and npm `11.11.0`.
- To regenerate TaskLang artifacts, install Java and obtain the ANTLR Tool **4.9.2** complete JAR. Windows and Ubuntu verification used Java `25.0.2` LTS. [Get the pinned JAR](https://www.antlr.org/download/antlr-4.9.2-complete.jar).
- Backend startup requires a configured, reachable MongoDB instance. The default backend test suite runs its database-independent tests with `MONGODB_URI` unset.

## Run locally

Start MongoDB and set `MONGODB_URI` in the backend environment. For a local instance, copy `backend/.env.example` to `backend/.env` if the file is absent, then check the URI in the copy. Install each package from its lockfile in separate terminals.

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

Open `http://localhost:5173`. The backend verifies the unique task ID index and counter before opening the localhost listener. After startup, both `http://localhost:3000/api/health` and the Vite proxy at `http://localhost:5173/api/health` should return `{"ok":true,"data":{"status":"ok"}}`. Health reports process liveness. Run `npm start` from `backend/` to start the server without watch mode. Stop the servers with Ctrl+C.

## Environment

Use the package's `.env.example` as a template. The backend reads its optional `.env` file and honors variables already set in the process environment.

| Package | Variables |
| --- | --- |
| Backend | Defaults are `PORT=3000`, `FRONTEND_ORIGIN=http://localhost:5173`, and `APP_TIMEZONE=Asia/Ho_Chi_Minh`. Set `MONGODB_URI` to `mongodb://localhost:27017/todopp` for the local development database or supply a private MongoDB URI. |
| Frontend | `VITE_API_URL=/api`. In development, Vite forwards `/api` to `http://localhost:3000`. Keep secrets out of browser configuration. |

## Test, build, and regenerate

From the repository root, after installing both packages, run the checks below.

```sh
npm --prefix backend test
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

The full suite includes the Task Service persistence tests and the REST, TaskLang and production process scenarios. The dedicated MongoDB CI job is pending. [Gate 4 evidence](TASKS.md#rest-and-dsl-integration) · [Test fixtures](backend/tests/fixtures/README.md)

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
| `frontend/` | Vite, React, Tailwind CSS, the application layout in `src/App.jsx`, the page in `src/pages/DashboardPage.jsx`, and shared Axios adapters and hook scaffolds |
| `backend/` | Express startup and routes, shared Task Service and storage, TaskLang grammar and artifacts, and tests |
| `.github/` | CI workflow and pull request template |
| `docs/` | Specifications, UI reference, plans, and verification records |

`DashboardPage` composes the overview, TaskLang console, and task list. It will coordinate shared task and DSL state as those interactions are implemented. [Frontend state architecture](docs/ARCHITECTURE.md#frontend-state)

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
| [Roadmap](TASKS.md) | Implementation gates and pending verification |
| [Team assignment plan](docs/plans/TEAM_ASSIGNMENT.md) | Contributor tasks, file ownership, and approved frontend integration contracts |
| [Shared contributor instructions](AGENTS.md) | Development, testing, and pull request workflow |
