/** Pending cases for SEM-01–SEM-14 and date normalization (docs/DSL_SPEC.md). */
import { test } from 'node:test';

test.todo("D01 empty decoded title fails SEM-01");
test.todo("D02 unknown priority fails SEM-02");
test.todo("D03 zero duration fails SEM-05");
test.todo("D04 invalid Gregorian date fails SEM-06");
test.todo("D05 a missing task fails SEM-04 after local validation");
test.todo("D06 zero ID fails SEM-03 before lookup");
test.todo("D07 duplicate priorities fail SEM-07");
test.todo("D08 duplicate due expressions fail SEM-08");
test.todo("D09 no tags together with a tag fails SEM-11");
test.todo("D10 no due together with a deadline fails SEM-10");
test.todo("D11 two filter statuses fail SEM-13");
test.todo("D12 two filter priorities fail SEM-14");
test.todo("D13 two edit titles fail SEM-09");
test.todo("D14 a repeated clear modifier fails SEM-12");
test.todo("trim titles and accept 200 Unicode code points while rejecting 201");
test.todo("reject unsafe task IDs while accepting positive safe integers");
test.todo("convert weeks to days and enforce the 36,500-day boundary");
test.todo("check leap dates and years 0001 through 9999");
test.todo("resolve relative dates from a frozen clock around midnight in the app timezone");
test.todo("preserve raw relative and absolute expressions and distinguish clear versus omitted deadlines");
test.todo("normalize duplicate tags and reject duplicate singleton values even when identical");
