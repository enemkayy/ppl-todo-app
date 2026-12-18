# GUI task form verification

Local implementation checks for FORM-01 through FORM-05 on `feat/gui-task-form`, based on `d0690bd96400a336e1fc8536a0ceca2cc4b593e6` (the PR #11 merge). Independent review, publication, and acceptance are pending. [Roadmap](../../../TASKS.md#milestones-and-owners) · [Task inventory](../../plans/TEAM_ASSIGNMENT.md#task-inventory)

## Delivered behavior

- **FORM-01.** One **New Task** button in the task-list heading opens a native modal dialog. Cancel, the Close button, and Escape close it without writing. Focus starts in Title and returns to the opening control.
- **FORM-02.** Create sends `title` and `priority`, plus `dueDate` and `tags` only when supplied. The defaults are medium priority, no deadline, and no tags.
- **FORM-03.** A temporary Edit control in each task's action slot opens the same modal with the task's values. Edit sends only changed fields, `dueDate: null` to clear a deadline, and `tags: []` to clear tags. An unchanged edit sends no request.
- **FORM-04.** Client checks mirror the shared validator: trimmed titles of 1–200 Unicode code points, the three priorities, real calendar dates in years 0001–9999, and bare tag bodies normalized to lowercase without duplicates. Invalid fields show their message and receive focus. While a save is pending, the form blocks duplicate submission, closing, and editing. A failure keeps the draft and shows the server's message at its field when the message identifies one, or as a form-level alert otherwise.
- **FORM-05.** The form uses the shared `createTask` and `updateTask` handlers and the shared pending-operation lock. Success closes the form, even if the following list refresh fails, and core owns the refresh feedback.

The heading placement and the temporary Edit control keep the form independent of the toolbar and the task action menu. When those land, move the same trigger into the toolbar's `newTaskControl` slot and connect the menu's Edit item to the same handler.

## Reproduce the checks

Use Node.js 24, npm, Chrome or Chromium with headless support, and a reachable local MongoDB instance at `127.0.0.1:27017`. Install both packages from their lockfiles with `npm --prefix backend ci` and `npm --prefix frontend ci`. Set `TODOPP_CHROME` to the browser executable path or its command name on PATH. Run from the repository root and build with `/api`, so the browser sends REST requests to the fixture server.

```powershell
$env:TODOPP_CHROME = '<Chrome or Chromium executable path>'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
$env:VITE_API_URL = '/api'
npm --prefix frontend run build
node --test docs/verification/gui-task-form/browser-check.mjs
node --test "frontend/tests/*.test.mjs"
```

With a POSIX shell, use `export` for the same variables.

[The browser check](browser-check.mjs) reuses the core Chromium harness and the guarded MongoDB fixture. It serves the Vite production bundle and the real Express app from an ephemeral loopback listener. One-shot gates hold a request or replace its response to create pending, failed, and refresh-failure states. Each case uses a fresh random `todopp_test_` namespace that the fixture drops afterward. Screenshots go to `TODOPP_BROWSER_ARTIFACTS`, or to the ignored `frontend/dist/browser-evidence/` directory by default. The checks use synthetic task data. [MongoDB fixture](../../../backend/tests/fixtures/mongoHttp.js) · [Core harness](../core-frontend/browser.mjs)

[The unit tests](../../../frontend/tests/taskFormFields.test.mjs) compare the form's validation, tag normalization, and request bodies with the backend validator.

## Coverage

| Area | Verified behavior |
| --- | --- |
| Create | All four fields, and the title alone submitted with Enter. Exact request bodies and stored documents. View reset to All with both pages at 1 and Completed collapsed. |
| Edit | Prefilled values, changed-field patches, preserved omitted fields, explicit deadline and tag clears, and an unchanged edit with no request. A completed task stays completed after a title edit. |
| GUI and TaskLang | GUI create followed by `show`. TaskLang `add`, then GUI edit and `show`. TaskLang `edit`, then GUI edit starting from the stored values. |
| Validation | Empty and whitespace titles, the 200 and 201 code-point boundary through the real API, invalid tags, and a partly typed date. Each case moves focus to the field and sends nothing. |
| Failures | Injected 500 response and a field-level 400 response. Real MongoDB rejections of create and edit from a temporary collection validator. The draft is preserved, and the database rejection shows only the safe public message. |
| Pending saves | Repeated Enter, form submission, Cancel, Close, and a repeated Escape cause no second request and leave the dialog open. Focus stays on the saving button, and the New Task and Execute controls are disabled. A pending TaskLang command disables New Task and Edit. |
| Closing | Cancel, Close, and Escape before submission write nothing, return focus, and the next opening starts from a fresh draft. |
| Refresh and views | A successful save followed by a failed refresh closes the form and shows the core stale-list message. Retry sends only a list read. A failed save preserves the filter, both page positions, and the expanded Completed section. A successful save resets the view. |
| Keyboard and accessibility | Keyboard opening, Tab and Shift+Tab order, focus restoration, the dialog name and modal state, labeled controls, `aria-invalid` with described errors, typed dates, and an Enter that confirms an IME candidate without submitting. |
| Layout | 1200 px and 360 px viewports, a long Vietnamese title, and 200 emoji. Neither the page nor the dialog overflows horizontally, and the narrow form stacks Priority above Deadline. |

## Local implementation results

Ubuntu 24.04.5 in a container, Node.js 24.14.1, npm 11.11.0, Chrome for Testing 158.0.8127.88 (headless), and MongoDB 8.3.18.

| Command or check | Result |
| --- | --- |
| `node --test docs/verification/gui-task-form/browser-check.mjs` | All 3 cases passed in each of three consecutive runs, with zero browser runtime exceptions. |
| `node --test "frontend/tests/*.test.mjs"` | 36 passed, including 24 new form-field tests |
| `npm --prefix frontend run lint` | Passed |
| `npm --prefix frontend run build` | Passed with the default environment and with `VITE_API_URL=/api` |
| `npm --prefix backend test` with `MONGODB_URI` unset | 147 passed, 41 skipped |
| `npm --prefix backend test` with the dedicated test URI | 188 passed, zero skipped |
| `node --test docs/verification/core-frontend/browser-check.mjs` | Three runs: two runs each failed two cases on the navigation race described below, and one run passed all 9. The walkthrough passed every run with 62 API requests and zero runtime exceptions. Three more runs with only that race guarded in memory passed 9 of 9. |
| `node --test docs/verification/core-demo/restart-check.mjs` | 4 passed |
| `git diff --check` | Passed |

All runs reported zero cancellations and TODOs.

- The failed core cases read `document.body.textContent` while a navigation commits, before the new document has a body. Each failure was `TypeError: Cannot read properties of null (reading 'textContent')` in the first wait after a case navigates, and the failing cases varied between runs. In one run, a failed parent case also skipped its two subtests, so that run reported 7 tests. The same error occurred on the unmodified baseline, where one run failed two cases and the next two runs passed. For the guarded runs, a Node.js module load hook rewrote the four reads to `document.body?.textContent` in memory. The core check files are unchanged on this branch.
- To confirm that the browser check detects regressions, three guards were removed one at a time: the duplicate-submission guard, the close guard, and the Escape interception. The check failed each time and passed again after each guard was restored.
- Supplementary manual checks used the Vite development server with React Strict Mode. One create and one edit each sent exactly one request, focus returned after Escape, create, and edit, and the console showed no errors or warnings. Escape inside the open Priority list or date picker closed only that popup.

## Notes and limitations

- Chromium alone ran these checks. Firefox and Safari were not tested.
- After the last control, Tab follows native modal behavior and moves focus to the browser UI. Focus never reaches the inert page behind the dialog, and the next Tab returns to the dialog.
- If the opening control is no longer rendered when the form closes, for example after the view reset moves an edited task off the first page or into the collapsed Completed section, focus stays on the document body.
- The REST error envelope has no field property. The form attributes the shared validator's known messages to their fields and shows any other message at form level.
- Chromium reports a partly typed date as an empty value with `validity.badInput`. The form reads that state to reject an incomplete deadline. The **Clear deadline** button also clears a partial entry.

## Screenshots

- [Task list with New Task and Edit controls](task-list-form-controls-desktop.png)
- [Create form](task-form-create-desktop.png)
- [Edit form](task-form-edit-desktop.png)
- [Field validation](task-form-validation-desktop.png)
- [Pending save](task-form-saving-desktop.png)
- [Edit form at 360 px](task-form-edit-narrow.png)
