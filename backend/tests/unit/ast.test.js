/** Pending cases for Raw AST construction and stage gating (docs/DSL_SPEC.md). */
import { test } from 'node:test';

test.todo("B01 unexpected dollar reports a lexical error and skips AST generation");
test.todo("B02 unterminated string reports a lexical error and skips AST generation");
test.todo("B03 incomplete priority reports a lexical error and skips AST generation");
test.todo("B04 incomplete tag reports a lexical error and skips AST generation");
test.todo("B05 semicolon outside a title reports a lexical error and skips AST generation");
test.todo("C01 add without a title fails syntax even if ANTLR recovers");
test.todo("C02 remove without an ID fails syntax");
test.todo("C03 remove with a priority instead of an ID fails syntax");
test.todo("C04 edit without a modifier fails syntax");
test.todo("C05 filter without a condition fails syntax");
test.todo("C06 in without a duration fails syntax");
test.todo("C07 a trailing command fails syntax at EOF");
test.todo("C08 an uppercase keyword is an identifier and fails syntax");
test.todo("reject raw CR and LF outside and inside titles");
test.todo("split adjacent tokens where the lexer permits them and require EOF");
test.todo("decode escaped quotes and backslashes and preserve raw modifiers, case, duplicates, and order");
test.todo("keep unsafe integer digits in the raw AST and handle safe IDs with leading zeros");
