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
