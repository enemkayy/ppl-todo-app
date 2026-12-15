# Shared project instructions

These instructions apply to all contributors and coding agents. Planning, implementation, testing, and review can use any suitable tools.

## Workflow

1. Plan the change against the owning specifications. Obtain owner approval for material changes to approved requirements, interfaces, language design, or technology.
2. Implement and test on the appropriate non-main branch, using a separate working tree for concurrent changes. Preserve other contributors’ work.
3. With authorization to publish, commit and push the branch and open a pull request. Include scope, relevant spec links, test evidence, and pending checks. Use GitHub as the shared record and keep direct pushes to main out of the workflow.
4. Obtain an independent review from outside the implementation session. Address review and CI findings, then obtain human approval before an authorized human merge. Agents may report review findings. Human reviewers own PR approval. The repository owner or team leader makes the final merge decision. The team prefers the standard GitHub merge commit.

## File Ownership and Collaboration

- Before implementation, read the [team assignment plan](docs/plans/TEAM_ASSIGNMENT.md) and identify the assigned contributor, task IDs, and feature scope. These rules apply to contributors and AI coding agents.
- Primary ownership defines responsibility. Other contributors may make limited cross-module edits for routine integration without prior team leader approval. Keep these edits focused, preserve existing functionality and core business rules, and avoid unrelated features.
- Coordinate with Khôi and obtain prior approval for material changes to shared contracts or protected logic and for changes to architecture, dependencies, or infrastructure.
- Integrate and test your own assigned functionality when its dependencies are available. Inspect the complete changed-file inventory before committing or publishing, and explain shared-file changes in the pull request.
- Respect Khôi's review and final merge authority and follow the independent review and human approval requirements above.

## Coding and verification

- Use the approved stack, readable JavaScript ES Modules, and focused changes. Keep task business logic in the shared service and use the owning language and API specs for validation and error handling.
- Commit lockfiles and environment examples with implementation. Keep real `.env` files, credentials, `node_modules`, and the lab JAR out of Git. Keep credentials out of client-side configuration and response bodies.
- Commit the grammar, generated JavaScript, and metadata together. Regenerate the artifacts in the same PR as a grammar change using the pinned tool. Edit the grammar or authored modules when changing behavior.
- Run affected checks before requesting review, including backend `node:test` and frontend lint and build when applicable. Use an isolated test database and verify no-write cases with task and counter state. Report commands actually run and mark skipped or unimplemented checks as pending.

## Coding and commenting standards

- Write shared comments and documentation in English. Begin each authored source module with its purpose and cite the owning specification where useful.
- Use JSDoc for important exported functions, classes, hooks, and service interfaces. Describe parameters, return values, side effects, and important exceptions.
- Explain the intent behind non-obvious business rules or technical decisions. Use specific TODOs for unfinished responsibilities and update comments as behavior changes.
- Keep comments focused. Leave generated ANTLR output, dependency files, and formats without comment support free of authored comments.

## Specification map

| Area | Owning document |
| --- | --- |
| Product scope and acceptance | [Product brief](PRODUCT.md) |
| UI and interactions | [UI design](DESIGN.md) |
| Modules, storage, and environment | [Architecture](docs/ARCHITECTURE.md) |
| TaskLang syntax and behavior | [DSL specification](docs/DSL_SPEC.md) |
| REST contracts | [API specification](docs/API_SPEC.md) |
| Progress and verification | [Roadmap](TASKS.md) and [README](README.md) |

Write shared documentation in English. Update the owning spec when an approved decision changes, and update derived views and cross-references as needed. Keep the approved visual reference byte-for-byte.
