# Todo++

**Beyond the ordinary to-do list.**

**Todo++: A DSL-Driven Task Management Web Application** is a Principles of Programming Languages (PPL) final project in the `ppl-todo-app` repository. The planned app combines a graphical task list with TaskLang 1.0, an interpreted command language. Its console will expose tokens, parse trees, ASTs, and semantic validation for the commands it runs.

## Project status and setup

The project is at the foundation documentation stage. Application code, package manifests, runnable setup, and CI are pending. The first implementation gate is verifying grammar generation and the ANTLR 4.9.2 JavaScript runtime in plain Node.js 24 ES Modules. This section will carry setup commands after a clean-checkout verification. The [architecture](docs/ARCHITECTURE.md#planned-environment-and-verification) lists the planned prerequisites and local settings.

## Project documents

| Read | For |
| --- | --- |
| [Product brief](PRODUCT.md) | Scope, objectives, and MVP acceptance |
| [UI design](DESIGN.md) and [visual reference](docs/references/ui-reference.png) | Layout, branding, and interaction states |
| [Architecture](docs/ARCHITECTURE.md) and [offline visual companion](docs/ARCHITECTURE.html) | Approved components, data flow, and persistence |
| [TaskLang specification](docs/DSL_SPEC.md) | Commands, grammar, semantics, and planned language tests |
| [API specification](docs/API_SPEC.md) | REST request, response, and error contracts |
| [Roadmap](TASKS.md) | Implementation gates and pending verification |
| [Shared contributor instructions](AGENTS.md) | Development, testing, and pull request workflow |
