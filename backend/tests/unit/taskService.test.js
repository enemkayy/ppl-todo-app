/** Pending cases for Shared task validation and service behavior with stubbed repositories (docs/ARCHITECTURE.md). */
import { test } from 'node:test';

test.todo("validate create fields before allocating a task ID");
test.todo("apply create defaults and normalize tags in first-occurrence order");
test.todo("apply a patch containing status and other fields in one repository call");
test.todo("complete or reopen repeatedly while returning the same status");
test.todo("combine filter criteria and preserve omitted update fields");
