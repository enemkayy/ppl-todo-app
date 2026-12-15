/** Pending cases for Dedicated MongoDB checks for the task and counter collections (docs/ARCHITECTURE.md#storage-and-concurrency). */
import { test } from 'node:test';

test.todo("E06 retain task state and ID allocation after restart");
test.todo("E07 allocate unique IDs across concurrent creates");
test.todo("verify the unique public ID index and shared Unicode title rule on create and update");
test.todo("seed a new database without overwriting a counter created by a concurrent startup");
test.todo("fail startup for a missing, invalid, or stale sequence on existing data without writes");
test.todo("stop allocation at the safe-integer ceiling");
test.todo("retain a gap after a failed insert and never reuse deleted IDs");
