# Todo++ REST API

This is the approved wire contract for the Express API. The API uses JSON and starts at `/api`. All eight endpoints were exercised in local Gate 4 tests. [Verification](../TASKS.md#rest-and-dsl-integration) · [TaskLang syntax and semantics](DSL_SPEC.md)

## Routes

| Method | Path | Request | Status | Success `data` |
| --- | --- | --- | --- | --- |
| GET | `/api/tasks` | Optional `status` and `priority` query parameters | 200 | `Task[]` |
| GET | `/api/tasks/:id` | Task ID in path | 200 | `Task` |
| POST | `/api/tasks` | Task create object | 201 | Created `Task` |
| PATCH | `/api/tasks/:id` | Task ID and task patch object | 200 | Updated `Task` |
| DELETE | `/api/tasks/:id` | Task ID in path | 200 | `{id: number}` |
| POST | `/api/dsl/analyze` | `{command: string}` | 200 | `{analysis: Analysis, result: null}` |
| POST | `/api/dsl/execute` | `{command: string}` | 200 | `{analysis: Analysis, result: CommandResult}` |
| GET | `/api/health` | None | 200 | `{status: "ok"}` |

Health reports process liveness. For task lists, either criterion can appear alone, both combine with AND, and an omitted query lists all tasks. A query with no matches returns an empty array.

## Task DTO and requests

The public task DTO has exactly eight fields.

| Field | JSON type and meaning |
| --- | --- |
| `id` | Number. Positive safe integer assigned by the server. |
| `title` | String. Trimmed and 1–200 Unicode code points long. |
| `status` | String. `pending` or `completed`. |
| `priority` | String. `low`, `medium`, or `high`. |
| `dueDate` | String in `YYYY-MM-DD` or `null`. Gregorian years `0001`–`9999`. |
| `tags` | Array of strings. Lowercase, deduplicated tag bodies. |
| `createdAt` | String. UTC ISO 8601 timestamp. |
| `updatedAt` | String. UTC ISO 8601 timestamp. |

- Path IDs must consist of ASCII digits and resolve to a positive JavaScript safe integer. Each filter query parameter accepts one value from its DTO enum. Unknown or repeated query parameters are invalid.
- Create requires `title` and accepts only `priority`, `dueDate`, and `tags` in addition. The server sets pending status, medium priority if omitted, `null` deadline if omitted, and an empty tag array if omitted.
- Patch accepts any nonempty subset of `title`, `status`, `priority`, `dueDate`, and `tags`. Omitted fields are preserved. A supplied tag array replaces the prior array. Use `null` to clear the deadline and `[]` to clear tags. For example, `{"status":"completed"}` completes a task.
- Validate JSON object shapes, field types, and values. Reject unknown fields, server-managed fields in write bodies, empty patches, and coercion of mismatched JSON types. Tag input is an array of bare bodies matching `[A-Za-z][A-Za-z0-9_-]*`. The service lowercases, deduplicates, and preserves first occurrence order. Dates must be real calendar dates and can be in the past.
- The DSL endpoints accept exactly one field, `command`, containing the raw string. The JSON body `{"command":"add \"Study PPL\" @high"}` is valid. Pass the string to the pipeline as submitted so empty text and forbidden characters get language diagnostics. Invalid request bodies stop before calling the pipeline or the write path.

## Response shapes

Every success uses `{ok: true, data}`. The type of `data` comes from the route table. Request and task errors use `{ok: false, error: {code, message}}`. A DSL pipeline or dispatch failure adds `data: {analysis, result: null}` and `error.stage`. Messages are safe to show in the UI. Keep stack traces, database details, and secrets out of responses.

### Analysis and command results

```ts
type StageStatus = "passed" | "failed" | "skipped"
type Stage = "lexical" | "syntax" | "ast" | "semantic"
type Analysis = {
  stages: Record<Stage, StageStatus>
  tokens: {type: string, value: string}[]
  parseTree: string | null
  ast: RawAst | null
  semantic: {valid: boolean, errors: {code: string, message: string}[]} | null
}

type TaskStatus = "pending" | "completed"
type TaskPriority = "low" | "medium" | "high"
type FilterCriteria = {status?: TaskStatus, priority?: TaskPriority}
type CommandResult =
  | {command: "add" | "show" | "edit" | "done" | "reopen", data: Task}
  | {command: "list", data: Task[]}
  | {command: "remove", data: {id: number}}
  | {command: "filter", data: {tasks: Task[], filters: FilterCriteria}}
```

`RawAst` is the raw tree defined in the [DSL specification](DSL_SPEC.md#raw-ast-and-normalization). Return all four stage keys on every analysis. Start skipped and record the outcome of each attempted stage. Tokens are `[]` before lexing and include an EOF entry after the stream is filled. The token type is its symbolic name, including `EOF`, and the value is its text. Use `null` for any unavailable parse tree, AST, or semantic result. When available after syntax failure, serialize the recovered tree and keep the syntax stage failed. A completed semantic check has `valid: true` and `errors: []` on success, or `valid: false` and `SEM-xx` error entries on rejection. If infrastructure interrupts the semantic check, mark the stage failed and use `semantic: null`.

Analyze has a null result on success. Execute returns a result for its actual command. Filter results carry the applied criteria so the toolbar can update without parsing DSL in the browser.

### Error mapping

| Status | Error code | Stage | Applies to |
| --- | --- | --- | --- |
| 400 | `INVALID_REQUEST` | Omitted | Malformed JSON or invalid body, path, or query parameters. |
| 400 | `LEXICAL_ERROR` | `lexical` | Tokenization reported an error. |
| 400 | `SYNTAX_ERROR` | `syntax` | Parsing reported an error, including when it recovered. |
| 404 | `TASK_NOT_FOUND` | Omitted | Task REST route could not find the requested task, including a target lost before its write. |
| 422 | `SEMANTIC_ERROR` | `semantic` | A TaskLang semantic rule failed, including a missing task during semantic validation. |
| 422 | `SEMANTIC_ERROR` | `execution` | A DSL target was lost after the semantic lookup. Preserve the completed analysis. |
| 500 | `EXECUTION_ERROR` | Failed stage or `execution` | DSL system or database failure. A database failure during semantic lookup uses `semantic` and preserves earlier artifacts. A dispatch failure uses `execution` and preserves all completed analysis. |
| 500 | `INTERNAL_ERROR` | Omitted | System or database failure outside the DSL pipeline. |

Lexical and syntax errors also carry `error.diagnostics`, a nonempty array of `{message, line, column}` in listener order. Lines are one-based and columns zero-based. Use the first diagnostic as the top-level `error.message`. Preserve analysis on pipeline failures using the same fields as success. Restating a completed analysis on a dispatch failure preserves its passed stages.

### Example Analyze failure

Analyzing `add "Task" @urgent` returns HTTP 422.

```json
{
  "ok": false,
  "error": {
    "code": "SEMANTIC_ERROR",
    "message": "Unsupported priority: urgent",
    "stage": "semantic"
  },
  "data": {
    "analysis": {
      "stages": {"lexical": "passed", "syntax": "passed", "ast": "passed", "semantic": "failed"},
      "tokens": [
        {"type": "ADD", "value": "add"},
        {"type": "STRING", "value": "\"Task\""},
        {"type": "PRIORITY", "value": "@urgent"},
        {"type": "EOF", "value": "<EOF>"}
      ],
      "parseTree": "(program (command (addTask add \"Task\" (addModifier @urgent))) <EOF>)",
      "ast": {
        "type": "CreateTask",
        "title": "Task",
        "modifiers": [{"type": "PriorityModifier", "value": "urgent"}]
      },
      "semantic": {
        "valid": false,
        "errors": [{"code": "SEM-02", "message": "Unsupported priority: urgent"}]
      }
    },
    "result": null
  }
}
```

Analyze and invalid requests leave tasks and counters unchanged. Execute always validates the submitted command against current data. A successful mutation response covers that operation. The frontend reports any subsequent list-refresh failure separately and retries only the read, as defined in the [UI design](../DESIGN.md#task-view-and-feedback).
