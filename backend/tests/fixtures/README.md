# Backend test fixtures

Add shared task fixtures, a frozen clock, and a dedicated test database helper as the corresponding tests become executable. The planned language tests use independent inputs, seed task IDs 1 and 2 where needed, and reserve ID 999 as nonexistent. Do not share mutable task or counter state between tests.

See the [planned TaskLang cases](../../../docs/DSL_SPEC.md#planned-tests) and [verification architecture](../../../docs/ARCHITECTURE.md#environment-and-verification).
