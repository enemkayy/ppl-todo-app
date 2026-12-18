# Todo++ UI design

This specification records the approved UI. Implementation and browser acceptance checks are pending.

## Identity and visual direction

| Element | Text or treatment |
| --- | --- |
| Header wordmark | **Todo++** |
| Application logo and favicon | The [owner-provided logo](frontend/public/branding/logo.webp), a transparent WebP shared by the favicon and the 28 × 28 pixel header image. Preserve its proportions and colors. |
| Hero heading | **Plan smarter. Do more** |
| Browser title | **Todo++ - Command-Driven Task Management** |
| Visual defaults | Warm off-white background, light surfaces, indigo accent, Inter for UI text, and monospace for TaskLang. |

Use the [approved visual reference](docs/references/ui-reference.png) for hierarchy, spacing, grouping, and the light palette. The reference contains the earlier wordmark and illustrative task data. Preserve the image byte-for-byte and use Todo++ branding, real counts and task metadata, and [canonical TaskLang examples](docs/DSL_SPEC.md) in the UI.

The written task-list requirements supplement the reference with compact pagination and a disclosure indicator in the existing Completed tasks header. Use the established typography, colors, spacing, and controls for both additions.

## Page and components

| Region | Content and behavior |
| --- | --- |
| Header | Logo, wordmark, and **Command help** disclosure. Until the full DSL Guide is integrated, the disclosure shows the three existing command examples. The full guide covers commands, modifiers, examples, and stages from the language specification. |
| Overview | Current date in the app timezone, hero heading, remaining count, and completion count and progress from the full collection. |
| DSL console | Place above the task list. Provide a single-line command input, Analyze, Execute, result or error feedback, and a Show Details disclosure collapsed by default. |
| Task toolbar | **My Tasks**, **New Task**, status tabs for All, Pending, and Completed, and a priority filter. Status counts come from the full collection. |
| Task list | Present matching tasks in Pending and Completed groups as applicable to the active view. Place pagination immediately below each applicable group. Each card shows the numeric ID, title, priority, optional deadline and tags, a completion toggle, and an Edit/Delete menu. Completed titles use strikethrough. |
| Task form | Use one modal for create and edit, with title, priority, deadline, and tags. Preserve input on a validation error. Closing or cancelling the form leaves the task unchanged. |
| Footer | Keep the course and ANTLR attribution below the task list. |

Use an English, centered single-column layout. Use text with stage, priority, completion, and error indicators so each state can be recognized without relying on color alone. Keep accounts and profile controls outside the page.

## Task view and feedback

### Task groups and disclosure

| View | Task presentation |
| --- | --- |
| All or priority-only | Show pending tasks first and the existing Completed tasks section below. Start the completed section collapsed and show the matching completed count in its header, even when collapsed. Expanding reveals the current completed page, including existing task actions. Collapsing and expanding within the same view preserves that page. |
| Pending-only | Show and paginate matching pending tasks. Omit the completed section. |
| Completed-only | Show and paginate matching completed tasks directly, with the approved completed styling and actions to reopen, edit, and delete. |
| Selected task | Show the selected task directly regardless of status or position in the collection. Bypass groups and pagination and provide a visible **Return to All** control. |

Use a keyboard-operable disclosure button in the existing Completed tasks header. Keep the header treatment, include an indicator for its expanded or collapsed state, and expose the expanded state and controlled region to assistive technology. Keep focus on the header control when toggling and exclude collapsed content from keyboard navigation. When only the Pending group has matches in a grouped view, show the completed count of zero as a static label. If there are no matches in the active view, use its existing empty state. Toggling disclosure operates locally, with zero API requests or writes to task data.

Use a light gray background (`#F7F7F9`), a muted struck-through title (`#6B7280`), muted ID and metadata (`#687283`), and softer priority and tag badges on completed tasks. Use a filled emerald circle (`#15805B`) with a white check (`#FFFFFF`) for the decorative completed indicator. Pending tasks use an outlined circle in the same footprint. Scope the treatments to the individual row and its metadata so action controls retain their own contrast. Use the same row styling in grouped, filtered, paginated, and selected views. Reopening a task restores the pending presentation.

Center each priority pill vertically in its row and horizontally in a dedicated trailing column shared by High, Medium, and Low. Keep the pill's intrinsic width and palette. The existing row action slot sits to the right of that column and takes space when actions are supplied.

Show the actual status as a compact metadata badge.

| Label | Text | Background |
| --- | --- | --- |
| Pending | `#2563A6` | `#E8F0FC` |
| Completed | `#166534` | `#E7F3EC` |

### Deadline presentation

Keep the formatted absolute date and color the calendar icon and text together. Compare calendar dates in `Asia/Ho_Chi_Minh` using the application's shared date. Update visible deadlines at application midnight and when the page becomes visible, with no network request. Use the pending rules below and append the indicated label with a middle dot.

| Calendar days remaining | Color | Label |
| --- | --- | --- |
| More than 3 | `#64748B` | |
| 2–3 | `#A16207` | |
| 1 | `#B91C1C` | Tomorrow |
| 0 | `#B91C1C` | Today |
| Past | `#991B1B` | Overdue |

Completed deadlines show the absolute date in `#687283` with urgency labels suppressed. Reopening restores the pending rule for the current date. Omit deadline markup when the task has no deadline.

### Pagination

- Paginate in the browser after applying the complete active status and priority criteria. Preserve the existing task ordering within each group and use independent Pending and Completed page positions. Show at most 10 tasks per page in each visible group.
- In each visible nonempty group, show the current range and matching task count, for example “Showing 1–10 of 24 tasks”. For multiple pages, place **Previous**, compact page-number controls, and **Next** immediately below the group. Keep the page-number set compact for large page counts. Hide navigation for zero or one page and use the existing empty-state presentation for zero matches.
- Give each group’s navigation and controls accessible labels and a programmatic current-page indication. Support keyboard operation and visible focus. Disable Previous on the first page and Next on the last. Keep the controls usable on narrow screens without horizontal overflow.
- Pagination uses the results already available to the active view. Page changes issue no API requests and write no task data. Overview totals, pending and completed counts, completion percentage, and toolbar status counts come from the full collection across all pages, filters, selected views, and disclosure states.

### View, mutation, and refresh transitions

- Start in All with both groups at page 1 and Completed collapsed. Use one active view for GUI criteria and DSL results. A GUI status or priority change applies the complete next criteria, exits any selected-task view, and resets applicable pages to 1. Entering a grouped view with new criteria starts Completed collapsed. Entering Completed-only shows its tasks directly. **Return to All** clears both criteria, resets both pages to 1, and collapses Completed.
- TaskLang `list` returns to All with the same reset. `filter` replaces both criteria using its returned values, clears omitted criteria, updates the toolbar, and uses the same page and disclosure rules, including grouped presentation for priority-only results. `show` enters the selected-task view. Analyze leaves the visible task collection, criteria, pagination, and disclosure state untouched.
- Successful GUI create, edit, complete, reopen, and delete actions and their TaskLang equivalents return to All, clear criteria, reset both pages to 1, and collapse Completed. Use the shared refresh to reread the full collection and recalculate matching counts, page counts, and visible tasks. On mutation failure, preserve the active view, criteria, pages, and disclosure, and show the existing operation error.
- When a group's matching count decreases, move a page position beyond the new page count to the last valid page. When a group has no matches, keep page 1 as the starting position and render no page controls. A list read or retry within the same view uses the current presentation state, clamped to the returned results.
- Preserve stale-response protection so outdated responses cannot overwrite newer collection, filter, view, page, or disclosure state. When a mutation succeeds but its refresh fails, retain the mutation success feedback, mark the list as potentially stale, and offer a retry that rereads only the task collection. Recalculate valid page positions after a successful retry.
- Distinguish initial load, empty collection, empty filter result, and load failure. Keep field errors near their controls and DSL feedback near the command.

## Console and analysis

- Start the single-line command input empty with the placeholder **Enter a command...**. Color recognized TaskLang fragments as the user types. These colors are presentation only. The server's ANTLR pipeline determines the lexical, syntax, AST, and semantic results when the user chooses Analyze or Execute. Typing sends no analysis request.
- Keep the native input in control of the raw draft, caret, selection and replacement, clipboard, Unicode and IME, horizontal scrolling, and Enter-to-Execute. The visual layer follows the input without receiving pointer or keyboard events. Display native text during IME composition and in forced-colors or increased-contrast modes. Preserve keyboard focus visibility, accessible labeling and feedback, and multiline-paste rejection.
- Show **Press Enter to execute.** on the left of the console controls and use it as the input description. Until the full DSL Guide is integrated, the header's keyboard-operable **Command help** disclosure opens **Try list, show 1, or filter pending @high.** It starts collapsed and can be toggled without leaving the page.
- Analyze opens the details panel and updates only the console and viewer. Execute shows the result of its own pipeline run. Use the server’s `passed`, `failed`, and `skipped` status for Tokens, Parse Tree, AST, and Semantics, and display only the artifacts the server returns. Label a recovered parse tree as a failed-stage artifact.
- When command text changes, clear the displayed analysis and command feedback. Associate each request with the submitted input revision and ignore console output from requests whose revision is stale, even if the text has since been restored. A successful in-flight mutation still triggers the task refresh and All reset.
- Prevent duplicate submissions while an action is pending. Preserve the command on failure so the user can edit it. Handle command errors and task-list refresh errors independently.

| Display category | Color | Examples |
| --- | --- | --- |
| Commands | `#5142A6` | `add`, `list`, `show`, `edit`, `done`, `reopen`, `remove`, `filter` |
| Quoted strings | `#1F2937` | `"Study PPL"` |
| Priorities | `#B24A45` | `@low`, `@medium`, `@high` |
| Deadlines | `#197B68` | `in 3d`, `in 1w`, `due 2027-01-20`, `no due` |
| Tags | `#8752A3` | `#school`, `#ppl`, `no tags` |
| Status keywords | `#2563A6` | `pending`, `completed` |
| Numeric task IDs | `#64748B` | `12` |

Use the normal text color for incomplete or unrecognized fragments. Treat a quoted title as a whole so words and modifiers inside it keep the string color.

The [product brief](PRODUCT.md) defines what belongs in the MVP. The [API specification](docs/API_SPEC.md) defines the payloads and failure states used by the UI.
