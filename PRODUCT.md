# Todo++

**Academic project title** · Todo++: A DSL-Driven Task Management Web Application

**Tagline** · Beyond the ordinary to-do list.

Todo++ is a single-page, single-user task manager built from scratch for the Principles of Programming Languages (PPL) final project. It uses a graphical interface and TaskLang 1.0, a small imperative, interpreted command language, to work with the same persistent task list. The academic objective is to demonstrate lexical and syntax analysis, parse trees, AST generation, semantic validation, and interpretation through an interactive console.

## MVP requirements

| Capability | Expected behavior |
| --- | --- |
| Task management | Create, list, view, edit, complete, reopen, remove, and filter tasks through TaskLang. The GUI exposes CRUD, completion and reopening, and status and priority filters. |
| Task list usability | Paginate matching tasks in the browser, up to 10 per page in each visible group. In All and priority-only views, show pending tasks first and let users expand the completed section, which starts collapsed and displays its matching count. Pending-only and Completed-only views show their matching tasks directly. |
| Task data | Tasks have numeric IDs, a title, status, priority, an optional deadline, and optional tags. The system maintains creation and update timestamps. |
| Command console | Provide a syntax guide, Analyze and Execute actions, and clear result and error messages. The collapsible viewer displays actual tokens, parse tree, AST, and semantic results. |
| Shared persistence | GUI and DSL operations see the same data, including after a page reload or backend restart. |
| Safe actions | Analyze leaves tasks and counters untouched. Invalid GUI and DSL requests also leave both unchanged. Execute validates against current data before applying a command. |

## Quality and release scope

- Prioritize correctness, clear feedback, maintainability, minimal dependencies, and an independently testable DSL engine. Use reproducible setup instructions and independently reviewed pull requests.
- Deliver the local demo first. Cloud hosting is optional. A public unauthenticated demo exposes a shared mutable list, so use disposable demo data and keep private data out of it.
- Exclude authentication, multiple accounts, reminders, email, recurrence, subtasks, collaboration, AI or NLP, real-time sync, a mobile app, advanced sorting, server-side pagination, infinite scrolling, Load More, live typing preview, dark mode, machine-code generation, optimization, and microservices.

## MVP acceptance

- Demonstrate GUI-to-DSL and DSL-to-GUI changes on one persistent task list. Demonstrate persistence after reload and restart.
- Show all four analysis stages with valid and invalid commands. Show clear errors and verify that Analyze and invalid requests leave tasks and counters unchanged.
- Demonstrate independent Pending and Completed pages, with status and priority criteria applied before pagination and task ordering preserved. Verify compact controls, accurate ranges and counts, and keyboard and narrow-screen operation.
- Demonstrate completed-task disclosure, direct access in Completed-only and selected-task views, and consistent GUI and TaskLang view and mutation transitions. Verify that navigation and disclosure are local interactions and that the overview always reflects the full collection.
- Complete the planned DSL and application checks, pass the frontend build and lint and backend tests, and verify the README instructions through a clean checkout.

The product requirements are approved. Implementation and MVP acceptance are pending in the [roadmap](TASKS.md). See the [design](DESIGN.md), [language specification](docs/DSL_SPEC.md), and [architecture](docs/ARCHITECTURE.md) for their respective implementation requirements.
