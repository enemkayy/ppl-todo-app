/** Pending cases for Task REST contracts and GUI/DSL parity (docs/API_SPEC.md and docs/DSL_SPEC.md). */
import { test } from 'node:test';

test.todo("E04 read a GUI-created task through the DSL");
test.todo("E05 update a DSL-created task through the GUI");
test.todo("serialize the eight-field task DTO and the approved status and error envelopes");
test.todo("reject invalid IDs, queries, patches and unknown fields without task or counter writes");
test.todo("enforce 200 versus 201 Unicode code points through both GUI and DSL without side effects on rejection");
test.todo("report a REST update or delete that matches no document after lookup");
