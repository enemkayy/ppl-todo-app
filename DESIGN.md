# Todo++ UI design

This specification records the approved UI. Implementation and browser acceptance checks are pending.

## Identity and visual direction

| Element | Text or treatment |
| --- | --- |
| Header wordmark | **Todo++** |
| Hero heading | **Make today productive.** |
| Browser title | **Todo++ — Command-Driven Task Management** |
| Visual defaults | Warm off-white background, light surfaces, indigo accent, Inter for UI text, and monospace for TaskLang. |

Use the [approved visual reference](docs/references/ui-reference.png) for hierarchy, spacing, grouping, and the light palette. The reference contains the earlier wordmark and illustrative task data. Preserve the image byte-for-byte and use Todo++ branding, real counts and task metadata, and [canonical TaskLang examples](docs/DSL_SPEC.md) in the UI.

## Page and components

| Region | Content and behavior |
| --- | --- |
| Header | Wordmark and DSL Guide entry point. The guide covers commands, modifiers, examples, and stages from the language specification. |
| Overview | Current date in the app timezone, hero heading, remaining count, and completion count and progress from the full collection. |
| DSL console | Place above the task list. Provide a single-line command input, Analyze, Execute, result or error feedback, and a Show Details disclosure collapsed by default. |
| Task toolbar | **My Tasks**, **New Task**, status tabs for All, Pending, and Completed, and a priority filter. Status counts come from the full collection. |
| Task list | Group the visible rows into Pending and Completed. Each card shows the numeric ID, title, priority, optional deadline and tags, a completion toggle, and an Edit/Delete menu. Completed titles use strikethrough. |
| Task form | Use one modal for create and edit, with title, priority, deadline, and tags. Preserve input on a validation error. Closing or cancelling the form leaves the task unchanged. |
| Footer | Keep the course and ANTLR attribution below the task list. |

Use an English, centered single-column layout. Use text with stage, priority, completion, and error indicators so each state can be recognized without relying on color alone. Keep accounts and profile controls outside the page.

## Task view and feedback

- Keep the full task collection separate from the active view. Use one view state for the GUI criteria and for DSL results. `filter` replaces the applied status and priority criteria and updates the toolbar. Missing criteria are cleared. `list` returns to All. `show` displays the selected task and offers a visible return to All. Applying a toolbar filter exits the selected-task view.
- Every successful GUI or DSL mutation returns the view to All and refreshes the full list. If the refresh fails, keep the successful mutation feedback, show that the list may be stale, and offer a retry of the list read. A list retry leaves the original mutation alone.
- Distinguish initial load, empty collection, empty filter result, and load failure. Keep field errors near their controls and DSL feedback near the command. Never infer counts from a filtered result or from the reference image.

## Console and analysis

- Analyze opens the details panel and updates only the console and viewer. Execute shows the result of its own pipeline run. Use the server’s `passed`, `failed`, and `skipped` status for Tokens, Parse Tree, AST, and Semantics, and display only the artifacts the server returns. Label a recovered parse tree as a failed-stage artifact.
- When command text changes, clear the displayed analysis and command feedback. Associate each request with the submitted input revision and ignore console output from requests whose revision is stale, even if the text has since been restored. A successful in-flight mutation still triggers the task refresh and All reset.
- Prevent duplicate submissions while an action is pending. Preserve the command on failure so the user can edit it. Handle command errors and task-list refresh errors independently.

The [product brief](PRODUCT.md) defines what belongs in the MVP. The [API specification](docs/API_SPEC.md) defines the payloads and failure states used by the UI.
