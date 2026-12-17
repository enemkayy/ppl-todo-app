# Core frontend browser verification

Step 8.5 independent review follow-up for CORE-11 through CORE-14. The reviewed branch is `feat/core-frontend`, based on `908281a60ec861283e17828867303ea7238f7327`. [Roadmap](../../../TASKS.md#core-frontend)

## Reproduce the checks

Use Node.js 24, npm, Chrome or Chromium with headless support, and a reachable local MongoDB instance at `127.0.0.1:27017`. Install both packages from their lockfiles with `npm --prefix backend ci` and `npm --prefix frontend ci`. Set `TODOPP_CHROME` to the browser executable path or its command name on PATH. The script uses Node's test runner and built-in WebSocket to drive Chromium.

Run from the repository root. Use `/api` when building so the browser resolves REST requests against the fixture server.

```powershell
$env:TODOPP_CHROME = '<Chrome or Chromium executable path>'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/todopp_test'
$env:VITE_API_URL = '/api'
npm --prefix frontend run build
node --test docs/verification/core-frontend/browser-check.mjs
```

With a POSIX shell, use `export` for the same variables. To run only the focused check after building, use `node --test --test-name-pattern="TaskLang paste regression" docs/verification/core-frontend/browser-check.mjs`.

[The browser check](browser-check.mjs) starts an ephemeral loopback HTTP listener serving the Vite production bundle and the real Express app. It launches a fresh browser profile and runs each case through the existing guarded MongoDB fixture. The URI must match the dedicated test URI exactly. Each case verifies that its random `todopp_test_` namespace is fresh before use. Cleanup closes Chrome, removes only its owned profile, drains the HTTP server, closes the database writers, and drops only the verified namespace. [MongoDB fixture](../../../backend/tests/fixtures/mongoHttp.js)

By default, the script writes PNGs under the ignored `frontend/dist/browser-evidence/` directory. Set `TODOPP_BROWSER_ARTIFACTS` to direct them to another directory. The checks use synthetic task data. [Example rejection screenshot](multiline-paste-rejected.png)

## Local implementation results

Windows, Node.js 24.14.1, npm 11.11.0, Chrome 159, and MongoDB 8.3.1.

| Command or check | Result |
| --- | --- |
| `node --test docs/verification/core-frontend/browser-check.mjs` | Both cases passed. The full walkthrough made 58 API requests and reported zero browser runtime exceptions. |
| `npm.cmd --prefix frontend run lint` | Passed |
| `npm.cmd --prefix frontend run build` | Passed |
| `npm.cmd --prefix backend test` with `MONGODB_URI` unset | 147 passed, 41 skipped |
| `npm.cmd --prefix backend test` with the dedicated test URI | 188 passed, zero skipped |
| `git diff --check` | Passed |

Both backend runs reported zero failures, cancellations, and TODOs.

- The focused check sent clipboard events with LF, CRLF, and lone CR to the rendered input. The original draft remained visible with accessible feedback and both actions blocked until an edit. Enter, action clicks, and immediate form submission caused zero TaskLang requests and left task and counter snapshots equal. The exact single-line command, including spaces, tabs, Unicode, and escapes, reached both Analyze and Execute. Analyze wrote nothing and Execute created exactly one task.
- The existing walkthrough exercised all eight commands, real analysis artifacts, task views, both pagination groups and Completed disclosure, keyboard operation, and narrow layout against Express and MongoDB. The walkthrough checks shared supplementary handlers through browser inspection bindings. Acceptance of supplementary GUI controls remains pending.
- Controlled fault cases covered a semantic lookup exception, delayed responses, and list failures. A real MongoDB write rejection used a temporary collection validator. The focused paste check used synthetic clipboard events and Chromium text insertion to avoid touching the system clipboard.

- Pagination and Completed disclosure generated zero API requests and left the task and counter snapshots unchanged.

## Independent follow-up and publication

The independent static and focused logic review returned **PASS** and resolved both findings. The owner authorized publication of the reviewed branch as a pull request. The browser and MongoDB results above come from local implementation checks. See the CORE-15 record for the clean-baseline replay, the PR and post-merge CI runs, and the separate verification of persistence after a real process restart. Supplementary GUI acceptance, dedicated MongoDB CI, and Gates 5–6 remain pending. [Core Demo verification](../core-demo/README.md)
