/** Pending cases for Analyze and Execute transport behavior and failure envelopes (docs/API_SPEC.md). */
import { test } from 'node:test';

test.todo("E01 Analyze returns artifacts and leaves tasks and counters untouched");
test.todo("E02 Execute a valid create and verify persistence and counter advancement");
test.todo("E03 Execute an invalid command and verify no task or counter writes");
test.todo("E08 return an execution error with completed analysis after a database failure");
test.todo("E09 reject Execute when its target was deleted after Analyze");
test.todo("reject invalid body shapes before calling the pipeline");
test.todo("preserve tokens through EOF and serialize a recovered tree while keeping syntax failed");
test.todo("keep available artifacts after an infrastructure failure during semantic lookup");
