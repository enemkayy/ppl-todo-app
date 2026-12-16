# Backend test fixtures

The TaskLang engine tests use a fresh fixture from `tasklang.js` for each scenario. It seeds task IDs 1 and 2 by default, reserves ID 999 as nonexistent, records Task Service calls and clock samples, and exposes snapshots of simulated tasks and the sequence. The persistence suite uses its own isolated database fixtures.

[TaskLang cases](../../../docs/DSL_SPEC.md#planned-tests) · [MongoDB persistence fixtures](../integration/persistence.test.js)
