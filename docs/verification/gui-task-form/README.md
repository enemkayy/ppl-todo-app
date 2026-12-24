# GUI task form verification

Implementation and correction checks for FORM-01 through FORM-05 originated in PR #12 on `d0690bd96400a336e1fc8536a0ceca2cc4b593e6` (the PR #11 merge). The initial independent review returned **CONDITIONAL PASS**. The accepted form entered `main` through PR #13. [PR #13](https://github.com/enemkayy/ppl-todo-app/pull/13) · [Roadmap](../../../TASKS.md#milestones-and-owners) · [CORE-16 integrated verification](../core-16/README.md)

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
| Create | All four fields, plus a title-only draft saved by pressing Enter on the submit button. Exact request bodies and stored documents. View reset to All with both pages at 1 and Completed collapsed. |
| Edit | Prefilled values, changed-field patches, preserved omitted fields, explicit deadline and tag clears, and an unchanged edit with no request. Editing REST-created LF and CRLF titles preserves their original line endings. A completed task stays completed after a title edit. |
| GUI and TaskLang | GUI create followed by `show`. TaskLang `add`, then GUI edit and `show`. TaskLang `edit`, then GUI edit starting from the stored values. |
| Validation | Empty and whitespace titles, the 200 and 201 code-point boundary through the real API, invalid tags, and a partly typed date. Field errors are associated before focus moves. The form announces the error through its live status when the field already has focus. Invalid drafts send no request. |
| Failures | Injected 500 response and a field-level 400 response. Real MongoDB rejections of create and edit from a temporary collection validator. The draft is preserved, and the database rejection shows only the safe public message. |
| Pending saves | Repeated Enter, form submission, Cancel, Close, and a repeated Escape cause no second request and leave the dialog open. The native Priority control is disabled and leaves the tab order until the request finishes. Focus stays in the dialog, and the New Task and Execute controls are disabled. A pending TaskLang command disables New Task and Edit. |
| Closing | Cancel, Close, and Escape before submission write nothing, return focus, and the next opening starts from a fresh draft. |
| Refresh and views | A successful save followed by a failed refresh closes the form and shows the core stale-list message. Retry sends only a list read. A failed save preserves the filter, both page positions, and the expanded Completed section. A successful save resets the view. |
| Keyboard and accessibility | Keyboard opening, Tab and Shift+Tab order, focus restoration, the dialog name and modal state, labeled controls, `aria-invalid` with described errors, typed dates, and IME candidate confirmation. Ordinary Enter in Title inserts a line break. |
| Layout | 1200 px and 360 px viewports, a long Vietnamese title, and 200 emoji. Neither the page nor the dialog overflows horizontally, and the narrow form stacks Priority above Deadline. |

## Independent review corrections

- **P2, multiline title editing.** A single-line control dropped stored line breaks when the title was edited. The first correction introduced a compact textarea and passed LF and CRLF append checks. Independent re-review found that comparing matching text could associate line endings with the wrong repeated line. The follow-up below corrects that range calculation.
- **P3, validation focus timing.** Client and server failures now render the field error and its accessibility attributes before moving focus. The form uses its live status if focus is already on the invalid field. The browser checks capture `aria-invalid` and the associated error text at the focus event for both paths and verify the already-focused announcement.
- **P3, pending Priority activation.** Native disabled semantics block pointer and keyboard activation and remove Priority from the tab order during a save. If Priority held focus when submission started, focus moves to the submit button. The held-response check exercises native input, verifies the draft and request priority, and reopens the picker after an injected request failure.

Correction checks ran on Windows with Node.js 24.14.1, npm 11.11.0, Chrome 159.0.8154.60 in headless mode, and MongoDB 8.3.1 using the guarded fixtures.

| Command or check | Result |
| --- | --- |
| `npm.cmd --prefix frontend run lint` | Passed |
| `npm.cmd --prefix frontend run build` with `VITE_API_URL=/api` | Passed |
| `node --test "frontend/tests/*.test.mjs"` | 38 passed, including two new title tests |
| `node --test docs/verification/gui-task-form/browser-check.mjs` | Final run passed all 4 cases |
| `node --test docs/verification/core-frontend/browser-check.mjs` | 9 passed with the original committed harness |
| `node --test docs/verification/core-demo/restart-check.mjs` | 4 passed |
| `npm.cmd --prefix backend test` with the dedicated test URI | 188 passed |
| `git diff --check` and protected-file audit | Passed |

The final test runs reported zero failures and skips. The first correction run of the GUI suite failed one IME assertion because its driver sent a text-bearing Enter that also inserted a line break into the textarea. The updated probe sends the candidate key event without inserting a carriage return, explicitly attempts form submission during composition, then checks ordinary Enter and multiline insertion after commit. The independent review reproduced the pre-existing core navigation race on the PR #11 baseline. It did not occur in this correction run.

## Follow-up to the multiline title re-review

Title edits use the selection from native `beforeinput`, the input type, and the resulting textarea value and caret. The form checks the edit against the text on both sides, then maps the textarea's UTF-16 offsets back to the raw draft, where CRLF pairs take two code units. It retains original separators outside the verified range and uses LF for newly inserted breaks. IME updates replace the original composition selection. Native undo and redo use the corresponding raw title snapshots when they can be identified.

For titles with non-LF separators, the form keeps the previous title and announces a skipped edit if the range or history cannot be verified. Browser-managed replacements such as spelling suggestions can fall into this case. An LF-only title can use the native textarea value directly. Title trimming, the 200-code-point limit, and changed-field PATCH semantics still apply to the raw draft.

Both reviewer cases verified the pre-edit selection, exact PATCH, and persisted title. Against the previous correction, the two cases failed with the reviewed incorrect payloads. On the follow-up, both passed. The suite also checks LF and CRLF appends, priority-and-tags-only patches, unchanged edits, Unicode replacement, native undo and redo, a simulated paste input event, an input without matching range metadata, and IME candidate replacement and submission protection. Existing validation-focus, pending Priority, shared locking, and failed-refresh checks still run.

| Follow-up check | Result |
| --- | --- |
| Frontend lint and production build with `VITE_API_URL=/api` | Passed |
| All frontend unit tests | 41 passed |
| GUI task form browser suite | 8 passed |
| Full core browser suite | 9 passed |
| CORE-15 restart and persistence suite | 4 passed |
| Backend with the guarded MongoDB test URI | 188 passed |
| Whitespace and protected-file audits | Passed |

The final checks used the same Windows, Chromium and MongoDB versions listed above. During implementation, the insertion case exposed a Chromium event difference. `beforeinput.data` contained the full multiline insertion, while `input.data` contained only part of it. The follow-up validates the full beforeinput data against the resulting textarea value. An intermediate paste fixture also failed before reaching the app because its evaluated script contained an unescaped newline. The final fixture uses escaped input data. Independent re-review and acceptance remain pending.

## Native title drag-and-drop correction

Title drag-and-drop is outside FORM scope. The textarea cancels drag starts and incoming drops before the browser edits the title. The input guards also cover `deleteByDrag` and `insertFromDrop`, and the form announces that drag-and-drop is unavailable. Users can move title text with cut and paste.

The native Chromium regression seeds `Hello world\r\nSecond line` through REST, selects `Hello`, and drags it to the end of the second line. Before the correction, the test failed after both native input events fired. Save sent a PATCH with `world\r\nSecond line`, which MongoDB stored. With the correction, the textarea, stored title, and counter snapshot stayed intact, and Save sent zero PATCH requests. Appending `!` afterward submitted exactly one title PATCH and retained CRLF. A supplemental Chromium probe also verified that an incoming drop was canceled and that input-only drag events restored the title.

| Drag correction check | Result |
| --- | --- |
| Targeted native drag regression | Failed against the previous build as described above. Passed after the correction. |
| Frontend lint and production build with `VITE_API_URL=/api` | Passed |
| All frontend unit tests | 41 passed |
| GUI task form browser suite | 9 passed |
| Full core browser suite | 9 passed |
| CORE-15 restart and persistence suite | 4 passed |
| Backend with the guarded MongoDB test URI | 188 passed |
| Whitespace, protected-file, and empty-index audits | Passed |

The final runs reported zero failures and skips. Targeted independent re-review and owner authorization remain pending.

## Original local implementation results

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

- Verified browser behavior is from Chromium. Physical IME candidate windows, native clipboard shortcuts, screen-reader speech, Firefox, and Safari remain unverified.
- After the last control, Tab follows native modal behavior and moves focus to the browser UI. Focus never reaches the inert page behind the dialog, and the next Tab returns to the dialog.
- After the CORE-16 correction, closing an edit form whose opener disappeared during the All reset moves focus to the **My Tasks** heading. The integrated E05 regression covers a completed task whose menu becomes hidden. [CORE-16 evidence](../core-16/README.md)
- The REST error envelope has no field property. The form attributes the shared validator's known messages to their fields and shows any other message at form level.
- Chromium reports a partly typed date as an empty value with `validity.badInput`. The form reads that state to reject an incomplete deadline. The **Clear deadline** button also clears a partial entry.

## Screenshots

- [Task list with New Task and Edit controls](task-list-form-controls-desktop.png)
- [Create form](task-form-create-desktop.png)
- [Edit form](task-form-edit-desktop.png)
- [Field validation](task-form-validation-desktop.png)
- [Pending save](task-form-saving-desktop.png)
- [Edit form at 360 px](task-form-edit-narrow.png)
