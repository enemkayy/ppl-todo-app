# Todo++ implementation roadmap

The owner approved the foundation design and contract defaults. Gate 1 passed. All remaining application gates are pending. Use evidence from actual runs to mark a gate complete. Team assignments are pending.

## Dependency order and acceptance

| Gate | Depends on | Work and acceptance criteria | Status |
| --- | --- | --- | --- |
| 1. ANTLR 4.9.2 compatibility | Approved draft grammar | Confirm the lab tool and npm runtime are exactly 4.9.2. Generate JavaScript artifacts from the approved draft. In plain Node 24 ESM, import the lexer, parser, and visitor, fill tokens, parse through EOF, visit a valid command, and observe a lexical and a syntax diagnostic. Record versions and results. Escalate an evidenced incompatibility before proceeding with the pipeline or changing the pin. | **Passed** · [Gate 1 evidence](docs/verification/gate-1-antlr.md) |
| 2. Language engine | Gate 1 | Implement the visitor, semantic validation, normalization, stage reporting, and interpreter dispatch. Use `node:test` with a stubbed Task Service and a frozen clock. Run valid, lexical, syntax, and semantic scenarios A01–D14, plus the boundary checks in the [DSL specification](docs/DSL_SPEC.md#planned-tests). Verify the interpreter uses the resolved `dueDate` and preserves clear and omitted fields. | Pending |
| 3. Task service and persistence | Gate 1 | Implement shared validation, including the Unicode title rule in Mongoose, the unique index, and guarded counter allocation. In a dedicated test database, verify startup rejects a sequence below the highest task ID without altering data. Check concurrent creates, exhaustion, gaps after failed inserts, and restart persistence. Confirm invalid requests allocate no IDs. | Pending |
| 4. REST and DSL integration | Gates 2 and 3 | Wire the eight routes and run contract and integration tests, including E01–E09. Verify task and counter state, GUI/DSL parity, validation, partial analysis, database failures, and a zero-match write after a successful lookup. | Pending |
| 5. Frontend and UI walkthrough | Gate 4 | Build the [approved UI](DESIGN.md). Verify real console artifacts, stale input handling, task and filter transitions, the shared list and overview, and separate feedback when a save succeeds but refresh fails. Run frontend lint and build. | Pending |
| 6. CI and local demo | Gates 4 and 5 | Verify a clean checkout, lockfile installs, test and build commands, and GitHub Actions with a dedicated MongoDB service. Update the README with the verified steps. Run the [MVP acceptance checks](PRODUCT.md#mvp-acceptance) and record results before the demo. | Pending |

## Initialization infrastructure

The React shell, Express liveness endpoint, ANTLR generator, package lockfiles, source and test scaffolds, CI workflow, and PR template are in place. Local checks ran on Windows and Ubuntu. Hosted CI execution and database integration are pending. See the [initialization verification report](docs/verification/project-initialization.md) for commands, outcomes, and the TODO inventory.

## Review and follow-up

- Record a verification command or scenario, outcome, and supporting PR or run when completing each gate. Keep dependency versions, runnable setup steps, CI settings, and branch protection marked pending until verified.
- Confirm course rules on AI assistance and attribution with the instructor before submission. Create team assignments in the next phase.
- Consider deployment only if required for the course demo. Hosting accounts, service configuration, and credentials are outside the local-demo gate.
- Check that the shared instructions load in the team’s agent environments, using an explicit instruction to read `AGENTS.md` where needed.
