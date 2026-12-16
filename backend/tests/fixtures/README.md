# Backend test fixtures

The TaskLang engine tests use a fresh fixture from `tasklang.js` for each scenario. It seeds task IDs 1 and 2 by default, reserves ID 999 as nonexistent, records Task Service calls and clock samples, and exposes snapshots of simulated tasks and the sequence. HTTP contract tests use this double for transport and fault injection cases. `http.js` supplies an ephemeral loopback listener, native HTTP requests and envelope assertions.

`mongoHttp.js` runs REST scenarios with the real Task Service, repositories and MongoDB. It accepts only `MONGODB_URI=mongodb://127.0.0.1:27017/todopp_test` when configured. Each case claims a new, random `todopp_test_` namespace and can inspect raw task and counter state.

Fixture HTTP requests have a five-second deadline for headers and body. MongoDB-backed cases also cancel requests when the 20-second `node:test` deadline expires or when the fixture starts teardown, including after an assertion fails. Teardown closes the listener and waits for any owned process to exit, then closes all clients that the fixture exposed. A separate client checks the target, drops the owned namespace and verifies that no collections remain. If writer shutdown cannot be confirmed, teardown fails and preserves the namespace for investigation.

The production process tests start `src/server.js` on localhost with a fixture URI. E06 restarts on the same port and database. The parent closes the IPC channel to request graceful shutdown, which works on Windows where terminating a child with SIGTERM ends it forcibly. The tests await the child exit status and both output streams. If graceful shutdown times out, the test harness can force termination and must still obtain confirmation of exit before database cleanup. E08 uses MongoDB's `collMod` to reject one title on insert with code 121 after ID allocation. The semantic lookup exception is a separate simulated fault.

`httpCleanup.test.js` checks the HTTP deadline on an incomplete response body. With MongoDB enabled, it also runs three child probes with a deliberately stalled request. The probes exercise an HTTP `TimeoutError`, a genuine `node:test` timeout with request cancellation, and an ordinary assertion failure with fixture cancellation. Each parent case checks the child's exit, confirms the listener refuses connections, and verifies the probe database is gone.

[TaskLang cases](../../../docs/DSL_SPEC.md#planned-tests) · [MongoDB persistence fixtures](../integration/persistence.test.js) · [Gate 4 verification](../../../TASKS.md#rest-and-dsl-integration)
