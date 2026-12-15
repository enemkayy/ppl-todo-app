/** Pending cases for Command dispatch through a stubbed Task Service (docs/DSL_SPEC.md and docs/ARCHITECTURE.md). */
import { test } from 'node:test';

test.todo("A01 create a title-only task with defaults");
test.todo("A02 create a high-priority task");
test.todo("A03 resolve a three-day relative deadline before dispatch");
test.todo("A04 preserve the validated absolute deadline");
test.todo("A05 create a task with both submitted tags");
test.todo("A06 accept reordered modifiers and resolve a one-week deadline");
test.todo("A07 list all tasks");
test.todo("A08 show a task by ID");
test.todo("A09 edit exactly the supplied fields");
test.todo("A10 write an explicit deadline clear");
test.todo("A11 write an explicit tag-list clear");
test.todo("A12 complete a task");
test.todo("A13 reopen a task");
test.todo("A14 remove only the named task ID");
test.todo("A15 filter by status AND priority");
test.todo("A16 preserve the Unicode title in the create operation");
test.todo("forward validated dueDate without reading the clock or changing it");
test.todo("preserve omitted update fields and pass explicit clears through");
test.todo("report a required task lost between validation and dispatch");
