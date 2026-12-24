# Full MVP local demo

Allow about 10 minutes for the walkthrough after setup. Use one browser tab and the live TaskLang console. The [language specification](../../DSL_SPEC.md) describes the artifacts you will show.

## Start a disposable demo

The commands below use PowerShell, Node.js 24, and local MongoDB 8.3.1. From the repository root, install the two packages once.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
```

In a MongoDB terminal, confirm port `27018` is free, then start a separate loopback instance. Keep this terminal open through the backend restart.

```powershell
$demoData = Join-Path ([IO.Path]::GetTempPath()) ('todopp-demo-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $demoData | Out-Null
Write-Output $demoData
mongod --bind_ip 127.0.0.1 --port 27018 --dbpath $demoData
```

In two more terminals opened at the repository root, start the backend and frontend. Use free ports `3000` and `5173` for the checked-in Vite proxy. Confirm `/api/tasks` initially returns an empty array before continuing.

```powershell
# Backend terminal
$env:MONGODB_URI = 'mongodb://127.0.0.1:27018/todopp_demo'
$env:PORT = '3000'
$env:FRONTEND_ORIGIN = 'http://localhost:5173'
$env:APP_TIMEZONE = 'Asia/Ho_Chi_Minh'
npm.cmd --prefix backend start
```

```powershell
# Frontend terminal
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run dev
```

```powershell
Invoke-RestMethod 'http://localhost:3000/api/health'
Invoke-RestMethod 'http://localhost:5173/api/health'
Invoke-RestMethod 'http://localhost:5173/api/tasks' | ConvertTo-Json -Depth 5
```

Open `http://localhost:5173`. The overview starts at zero and shows the date in `Asia/Ho_Chi_Minh`.

### When the default web ports are in use

Use free ports `13000` and `15173`, or choose another pair and update the commands together. In the backend terminal, set `$env:PORT = '13000'` and `$env:FRONTEND_ORIGIN = 'http://localhost:15173'` before `npm.cmd --prefix backend start`. In the frontend terminal, run the following from the repository root.

```powershell
$demoViteConfig = Join-Path ([IO.Path]::GetTempPath()) ('todopp-vite-' + [guid]::NewGuid().ToString('N') + '.mjs')
$projectConfig = (Resolve-Path './frontend/vite.config.js').Path.Replace('\', '/') | ConvertTo-Json -Compress
@"
import config from $projectConfig;

export default {
  ...config,
  server: { ...config.server, port: 15173, proxy: { '/api': 'http://localhost:13000' } },
};
"@ | Set-Content -Encoding Ascii -LiteralPath $demoViteConfig
$env:VITE_API_URL = '/api'
npm.cmd --prefix frontend run dev -- --config $demoViteConfig
```

Check direct health at `http://localhost:13000/api/health` and use `http://localhost:15173` everywhere below for the frontend, including the seed URL. Remove `$demoViteConfig` after stopping Vite.

## Walk through the language and GUI

1. Open **DSL Guide** to point out the eight commands. Close it and run **Analyze** on `add "  Study PPL  " #School @high in 3d #school`. Show the token types and text, the parse tree rooted at `program`, the raw AST with its relative deadline, and the semantic validation result. The task list and overview stay empty.
2. Analyze `add "Task" $` for a lexical error, `add` for a syntax error, and `add "Task" @urgent` for a semantic error. Show how the viewer retains artifacts from successful stages and identifies stages that were skipped. If you want to show the storage check, run the snapshot command below before step 1 and after step 2. The `tasks` and `counters` arrays match.
3. Enter the valid command from step 1 again and click **Execute**. Record the returned task number as `D`. Compare the raw AST with the task card to show what semantic normalization passed to the interpreter. The card has the trimmed title `Study PPL`, one lowercase `school` tag, and a deadline three calendar days ahead in the app timezone. In its **Actions** menu, choose **Edit** and change the title to `Review PPL`. Run `show D` with the actual number to demonstrate that TaskLang reads the GUI change.
4. Use **New Task** to create `Write demo notes`. Record its ID as `G` and run `show G` to read it through TaskLang. Run `edit D @medium no due no tags` to demonstrate that a TaskLang write updates the same card. Try `done D` and `reopen D` to move it between the task groups. Use the GUI status toggle on `G` to complete, reopen, and complete it again. Run `list` to return to All, expand **Completed**, and open the Delete dialog for `G`. Choose **Cancel** and show that the task remains.
5. Seed the pagination data below, then reload. With the two demonstration tasks plus the seed, All shows **23 total**, **11 pending**, and **12 completed**. Go to Pending page 2. Expand Completed, go to Completed page 2, then collapse and expand it to show page position is retained independently. Select the Completed status for direct access, then combine it with High priority. Run `filter completed @high` to show the equivalent TaskLang view, then `show G` to select the completed task directly. The overview keeps full-collection counts through all these views. Run `list` to reset the view.
6. Reload and locate both task IDs. Stop only the backend with Ctrl+C and run `npm.cmd --prefix backend start` again in the same terminal. Reload and show the same task data using `show D` and `show G`. To finish, run `remove D`, then open Delete for `G` from the Completed group or its selected view and confirm. The overview drops by two and neither ID appears in the task list.

Read-only snapshot for steps 1–2, using `mongosh` in a spare terminal.

```powershell
mongosh --quiet 'mongodb://127.0.0.1:27018/todopp_demo' --eval 'printjson({ tasks: db.tasks.find().sort({id: 1}).toArray(), counters: db.counters.find().sort({_id: 1}).toArray() })'
```

Run the following once at step 5. It uses the running backend's ordinary Task API and each created task's returned ID.

```powershell
$tasksUrl = 'http://localhost:5173/api/tasks'
foreach ($i in 1..21) {
    $priority = if ($i % 2 -eq 0) { 'high' } else { 'low' }
    $task = (Invoke-RestMethod -Method Post -Uri $tasksUrl -ContentType 'application/json' `
        -Body (@{ title = "Pagination demo $i"; priority = $priority } | ConvertTo-Json)).data
    if ($i -gt 10) {
        Invoke-RestMethod -Method Patch -Uri "$tasksUrl/$($task.id)" -ContentType 'application/json' `
            -Body '{"status":"completed"}' | Out-Null
    }
}
```

## Clean up

Stop Vite, the API, and the standalone `mongod` with Ctrl+C in their own terminals. Close the browser tab. In the MongoDB terminal, once the process has exited, remove the temporary directory printed at startup. A fresh run uses a new empty directory and takes task IDs from the UI or API again.
