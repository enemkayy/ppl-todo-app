# TaskLang 1.0

TaskLang is Todo++’s imperative, interpreted task language. This specification is approved for implementation. The approved grammar was generated with ANTLR 4.9.2 and verified on Node.js 24. [Gate 1 evidence](verification/gate-1-antlr.md)

## Commands

| Command | Example | Behavior |
| --- | --- | --- |
| add | `add "Study PPL" @high in 3d #school #ppl` | Create a task. The title is required. Optional priority, deadline, and tags can appear in any order after it. |
| list | `list` | Return all tasks. |
| show | `show 1` | Return one task by ID. |
| edit | `edit 1 "New title" @low in 1w #school` | Patch only supplied fields. Requires an ID and at least one modifier. Modifiers can appear in any order. |
| done | `done 1` | Set the task to completed. Repeating this on a completed task succeeds with the same status. |
| reopen | `reopen 1` | Set the task to pending. Repeating this on a pending task succeeds with the same status. |
| remove | `remove 1` | Delete one task by ID. |
| filter | `filter pending @high` | Filter by status, priority, or both. Combine the two conditions with AND in either order. |

Create defaults are pending status, medium priority, no deadline, and an empty tag list. The system assigns the ID and timestamps. In an edit, `no due` clears the deadline and `no tags` clears all tags. Supplied tags replace the full tag list. Omitted fields keep their values.

Submit one command on one line. Keywords are lowercase and case-sensitive. The lexer skips spaces and tabs between tokens. A raw CR or LF, or a semicolon outside a quoted title, is a lexical error. Adjacent tokens can work where the lexer separates them, as in `add "Task" @high#school`. The guide uses spaces. Variables, loops, expressions, batches, AND/OR keywords, arbitrary evaluation, and bulk deletion are outside TaskLang 1.0.

## Formal grammar

The planned filename is `TaskDSL.g4`. Generate the lexer, parser, and visitor using the JavaScript target.

```antlr
// TaskLang 1.0 - Domain-specific language for Todo++.
// Defines parser rules (syntax) and lexer rules (tokens).
// Semantic validation is handled separately (see docs/DSL_SPEC.md).

grammar TaskDSL;

// ============================================================
// 1. PARSER RULES
// ============================================================
// | : alternative, * : zero or more, + : one or more.

// Accept exactly one command and consume the entire input.
program : command EOF ;

// Eight supported task-management commands.
command : addTask | listTasks | showTask | editTask | completeTask | reopenTask | removeTask | filterTasks ;

// Create a task with a title and optional modifiers.
// Example: add "Study PPL" @high in 3d #school
addTask : ADD STRING addModifier* ;

// List all tasks.
listTasks : LIST ;

// Retrieve a task by ID. Example: show 1
showTask : SHOW INTEGER ;

// Update a task with at least one modifier.
// Example: edit 1 "New title" @low
editTask : EDIT INTEGER editModifier+ ;

// Mark a task as completed. Example: done 1
completeTask : DONE INTEGER ;

// Change a task back to pending. Example: reopen 1
reopenTask : REOPEN INTEGER ;

// Delete a task by ID. Example: remove 1
removeTask : REMOVE INTEGER ;

// Filter tasks using AND conditions. Example: filter pending @high
filterTasks : FILTER filterCondition+ ;

// Creation modifiers in any order; duplicates are checked semantically.
addModifier : PRIORITY | deadline | TAG ;

// Editing also supports changing the title or clearing due dates and tags.
editModifier : STRING | addModifier | NO DUE | NO TAGS ;

// Relative (in 3d, in 1w) or absolute (due 2026-12-26) deadline.
deadline : IN DURATION | DUE DATE ;

// At most one status and one priority are allowed by semantic analysis.
filterCondition : PENDING | COMPLETED | PRIORITY ;

// ============================================================
// 2. LEXER RULES
// ============================================================
// Longest match wins; ties follow rule order.
// Keywords are case-sensitive and take precedence over IDENTIFIER.

// Command keywords
ADD : 'add';
LIST : 'list';
SHOW : 'show';
EDIT : 'edit';
DONE : 'done';
REOPEN : 'reopen';
REMOVE : 'remove';
FILTER : 'filter';

// Deadline and clear-modifier keywords
IN : 'in';
DUE : 'due';
NO : 'no';
TAGS : 'tags';

// Task status keywords
PENDING : 'pending';
COMPLETED : 'completed';

// Priority: @low, @medium, @high. Values are validated semantically.
PRIORITY : '@' IDENTIFIER_BODY ;

// Tag: #school, #ppl. Normalized and deduplicated during semantic analysis.
TAG : '#' IDENTIFIER_BODY ;

// Date format: YYYY-MM-DD. Calendar validity is checked semantically.
DATE : DIGIT DIGIT DIGIT DIGIT '-' DIGIT DIGIT '-' DIGIT DIGIT ;

// Relative duration: digits followed by d (days) or w (weeks).
DURATION : DIGIT+ [dw] ;

// Unsigned integer; task IDs must be positive safe integers.
INTEGER : DIGIT+ ;

// Quoted Unicode string supporting \" and \\ escapes, without raw newlines.
STRING : '"' ('\\' ["\\] | ~["\\\r\n])* '"' ;

// Recognize unknown words as tokens for syntax error reporting.
IDENTIFIER : IDENTIFIER_BODY ;

// ============================================================
// 3. FRAGMENTS AND WHITESPACE
// ============================================================

// Reusable identifier pattern: letter followed by letters, digits, _ or -.
fragment IDENTIFIER_BODY : [a-zA-Z] [a-zA-Z0-9_-]* ;

// Reusable ASCII digit pattern.
fragment DIGIT : [0-9] ;

// Skip spaces and tabs, but not newlines (single-line commands).
WS : [ \t]+ -> skip ;
```

The lexer uses the longest match and then rule order for equal-length matches. Exact lowercase keywords take precedence over an equal-length `IDENTIFIER`. `ADD` in input becomes an identifier and fails in syntax. Dates and durations match beyond an integer prefix, so `remove 1d` reaches syntax with a duration token. Priority and tag bodies start with an ASCII letter, followed by ASCII letters, digits, underscores, or hyphens. A priority such as `@urgent` is a valid token and a semantic error.

## Raw AST and normalization

Every AST node has a `type` discriminator.

| Root type | Fields besides `type` |
| --- | --- |
| `CreateTask` | `title`, ordered `modifiers` |
| `ListTasks` | None |
| `ShowTask`, `CompleteTask`, `ReopenTask`, `DeleteTask` | `taskId` |
| `UpdateTask` | `taskId`, ordered `modifiers` |
| `FilterTasks` | ordered `conditions` |

Modifier types are `TitleModifier(value)`, `PriorityModifier(value)`, `TagModifier(value)`, `RelativeDeadline(amount, unit)`, `AbsoluteDeadline(value)`, `ClearDeadline`, and `ClearTags`. Condition types are `StatusCondition(value)` and `PriorityCondition(value)`. The visitor decodes quoted titles, including `\"` and `\\`, and removes the `@` and `#` prefixes from modifier values. It preserves order, duplicates, case, and both relative and absolute deadline expressions in the raw AST. Use decimal source text to validate numeric literals before conversion. A value too large to represent safely keeps its original digits in the raw AST field for diagnosis. Valid IDs and duration amounts are numbers. System-assigned fields are outside the raw AST.

### Example raw AST

This AST is for `add "Study PPL" @high in 3d #school`.

```json
{
  "type": "CreateTask",
  "title": "Study PPL",
  "modifiers": [
    {"type": "PriorityModifier", "value": "high"},
    {"type": "RelativeDeadline", "amount": 3, "unit": "d"},
    {"type": "TagModifier", "value": "school"}
  ]
}
```

### Example normalized command

With a request clock sample of `2026-12-15T08:00:00Z`, Semantic Analysis resolves `in 3d` to `2026-12-18` in `Asia/Ho_Chi_Minh`.

```json
{
  "type": "CreateTask",
  "title": "Study PPL",
  "priority": "high",
  "dueDate": "2026-12-18",
  "tags": ["school"]
}
```

The normalized command carries a validated `dueDate` string in `YYYY-MM-DD` when a relative or absolute deadline is supplied. For an update, `edit 1 no due` produces `dueDate: null` and `edit 1 @low` leaves `dueDate` absent. Represent cleared tags as `tags: []`. Normalize tag text to lowercase and remove duplicates, keeping first occurrence order. Preserve the raw AST independently of semantic normalization for inspection.

## Semantic rules

| Rule | Requirement |
| --- | --- |
| SEM-01 | A decoded title contains 1–200 Unicode code points after trimming. |
| SEM-02 | Priority is exactly `low`, `medium`, or `high`. |
| SEM-03 | The task ID is a positive safe JavaScript integer. Leading zeros in the source preserve the numeric value. |
| SEM-04 | An ID-based command references an existing task. Perform the read after local validation has passed. |
| SEM-05 | A relative duration is a positive integer number of days or weeks and converts to at most 36,500 days. One week is seven days. |
| SEM-06 | An absolute deadline and the result of a relative deadline are valid Gregorian calendar dates in years `0001`–`9999`. Past absolute dates are allowed. |
| SEM-07 | At most one priority modifier is allowed. |
| SEM-08 | At most one supplied absolute or relative deadline is allowed. |
| SEM-09 | At most one title modifier is allowed on an edit. |
| SEM-10 | A supplied deadline and `no due` cannot occur in the same edit. |
| SEM-11 | Supplied tags and `no tags` cannot occur in the same edit. |
| SEM-12 | Each clear modifier can occur at most once. Clearing both fields is allowed. |
| SEM-13 | At most one status condition is allowed on a filter. |
| SEM-14 | At most one priority condition is allowed on a filter. |

Duplicate singleton modifiers or conditions are errors even when their values agree. Repeated tags are allowed. GUI and DSL operations share title, priority, date, and tag validation. The title rule trims before counting Unicode code points. The Mongoose title validator uses that same rule for creates and updates, as defined in the [architecture](ARCHITECTURE.md#storage-and-concurrency).

Semantic Analysis validates the supplied calendar date for `due YYYY-MM-DD`. For `in 3d` or `in 1w`, it finds today in `Asia/Ho_Chi_Minh` from the request’s single clock sample, adds calendar days, and validates the resulting date. Analyze and Execute each use their own request sample. The interpreter forwards the validated `dueDate` to Task Service without recalculating it. The calendar string carries no time of day or offset.

## Pipeline and interpretation

| Stage | Responsibility |
| --- | --- |
| Lexical | Fill the entire token stream, collect lexer diagnostics, and keep available tokens through EOF. |
| Syntax | If lexing passed, parse `program` through EOF and collect parser diagnostics. A recovered tree can be shown as a failed-stage artifact. |
| AST | If parsing passed, build the raw AST with the visitor and preserve deadline expressions. |
| Semantic | Validate the AST, read task existence when needed, resolve and validate deadline dates, and normalize the command for dispatch. |
| Interpretation | Execute only. Dispatch through the shared Task Service after all four analysis stages pass. Use the normalized `dueDate` as supplied and check the result of writes for a target lost after validation. |

`analyzeCommand(command)` stops after analysis and returns artifacts without writing tasks or counters. `executeCommand(command)` reruns analysis on raw input and current data before calling the interpreter. Neither frontend ASTs nor earlier analysis authorize a write. A failed stage stops later stages, which are marked skipped. Invalid commands allocate no ID. The [API specification](API_SPEC.md) owns error codes, status mappings, and response schemas for partial analysis.

## Planned tests

All 43 language scenarios A01–D14 passed with independent fixtures at Gate 2. All nine application scenarios E01–E09 passed against isolated MongoDB fixtures at Gate 4. E04 and E05 used Task REST for the GUI path at Gate 4 and later passed through the integrated browser GUI in CORE-16. Run each scenario with independent input and fixtures. Seed IDs 1 and 2 when applicable, reserve 999 as nonexistent, and freeze the clock for dates. Verify both tasks and counters for no-write scenarios. [Gate 2 evidence](../TASKS.md#tasklang-engine) · [Gate 4 evidence](../TASKS.md#rest-and-dsl-integration) · [CORE-16 evidence](verification/core-16/README.md)

| Case | Input or scenario | Expected |
| --- | --- | --- |
| A01 | `add "Study PPL"` | Create with defaults. |
| A02 | `add "Study PPL" @high` | Create with high priority. |
| A03 | `add "Task" in 3d` | Create with deadline three calendar days ahead. |
| A04 | `add "Task" due 2026-12-26` | Create with that calendar date. |
| A05 | `add "Task" #school #ppl` | Create with both tags. |
| A06 | `add "Task" #school @high in 1w` | Accept reordered modifiers and a seven-day deadline. |
| A07 | `list` | Return all tasks. |
| A08 | `show 1` | Return task 1. |
| A09 | `edit 1 "New title" @low` | Change supplied title and priority only. |
| A10 | `edit 1 no due` | Clear the deadline. |
| A11 | `edit 1 no tags` | Clear the tags. |
| A12 | `done 1` | Set completed status. |
| A13 | `reopen 1` | Set pending status. |
| A14 | `remove 2` | Delete task 2 only. |
| A15 | `filter pending @high` | Return tasks matching both criteria. |
| A16 | `add "Ôn tập môn PPL"` | Preserve the Unicode title. |
| B01 | `add "Task" $` | Lexical error for the unexpected character. |
| B02 | `add "Task` | Lexical error for the unterminated title. |
| B03 | `add "Task" @` | Lexical error for the incomplete priority token. |
| B04 | `add "Task" #` | Lexical error for the incomplete tag token. |
| B05 | `add "Task";` | Lexical error for the semicolon. |
| C01 | `add` | Syntax error for the missing title. |
| C02 | `remove` | Syntax error for the missing ID. |
| C03 | `remove @high` | Syntax error for the wrong token type. |
| C04 | `edit 1` | Syntax error for the missing modifier. |
| C05 | `filter` | Syntax error for the missing condition. |
| C06 | `add "Task" in` | Syntax error for the missing duration. |
| C07 | `list done 1` | Syntax error for the trailing command. |
| C08 | `ADD "Task"` | Syntax error for the uppercase identifier. |
| D01 | `add ""` | SEM-01. |
| D02 | `add "Task" @urgent` | SEM-02. |
| D03 | `add "Task" in 0d` | SEM-05. |
| D04 | `add "Task" due 2026-02-30` | SEM-06. |
| D05 | `remove 999` | SEM-04. |
| D06 | `done 0` | SEM-03. |
| D07 | `add "Task" @high @low` | SEM-07. |
| D08 | `add "Task" in 3d in 5d` | SEM-08. |
| D09 | `edit 1 no tags #school` | SEM-11. |
| D10 | `edit 1 no due in 3d` | SEM-10. |
| D11 | `filter pending completed` | SEM-13. |
| D12 | `filter @high @low` | SEM-14. |
| D13 | `edit 1 "Title A" "Title B"` | SEM-09. |
| D14 | `edit 1 no tags no tags` | SEM-12. |
| E01 | Analyze a valid command. | Artifacts returned, tasks and counters unchanged. |
| E02 | Execute a valid create. | Task persists and the sequence advances. |
| E03 | Execute an invalid command. | Tasks and counters unchanged. |
| E04 | Create through the GUI, then read through the DSL. | Both paths see the same task. |
| E05 | Create through the DSL, then update through the GUI. | Both paths see the update. |
| E06 | Restart the app after writes. | Task data and ID allocation persist. |
| E07 | Create tasks concurrently. | Every public ID is unique. |
| E08 | Cause a database failure during interpretation. | Execution error with completed analysis. |
| E09 | Delete a task after Analyze and before Execute. | Execute rejects the missing task using current data. |

### Additional boundary checks

Gate 2 verified these boundaries within the TaskLang engine. Gate 3 covered the title limit through Mongoose create and update. Gate 4 verified the code-point title limit through both REST entry paths, the calendar and relative deadline results through TaskLang HTTP, and omitted and cleared fields. The integrated browser replay covered the GUI Unicode title limit, optional field edits, and app date rollover. [Gate 2 evidence](../TASKS.md#tasklang-engine) · [Gate 3 evidence](../TASKS.md#task-service-and-persistence) · [Gate 4 evidence](../TASKS.md#rest-and-dsl-integration) · [CORE-16 evidence](verification/core-16/README.md)

- **Unicode title length.** Surround titles of 200 and 201 repetitions of `😀` (U+1F600) with spaces. Verify through the GUI API and TaskLang that 200 code points are accepted and stored trimmed and that 201 are rejected without changes to tasks or counters. Exercise the same boundary through Mongoose create and update validation.
- **Deadline normalization.** Freeze the request clock and verify that relative and absolute expressions remain in the raw AST while the normalized command carries the validated date. Verify explicit clear and omission on update, and check that interpretation forwards the semantic result without reading the clock again.
- Check CR/LF, token adjacency, EOF, escapes, duplicate tags and singleton values, large IDs, week-to-day limits, calendar year bounds, leap dates, and midnight in the app timezone. The [roadmap](../TASKS.md) tracks when these checks run.
