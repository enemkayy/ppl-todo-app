
# Gate 1 · ANTLR 4.9.2 compatibility passed

Verified December 15, 2026 on Windows x64 against foundation commit `93de0056d8dae818447f48d840c6712829bdc134`. Node.js `24.14.1`, npm `11.11.0`, Java `25.0.2` LTS, and Git `2.53.0.windows.2` were used. Both the Java tool and the npm runtime reported `4.9.2`. The owner approved the results after independent review.

## Reproduce

Use the [official ANTLR 4.9.2 complete JAR](https://www.antlr.org/download/antlr-4.9.2-complete.jar). Its SHA-256 is `bb117b1476691dc2915a318efd36f8957c0ad93447fb1dac01107eb15fe137cd`. From the repository root, run the commands below, setting the JAR path for your machine.

```powershell
$env:ANTLR_JAR = 'C:/antlr/antlr4-4.9.2-complete.jar'
npm --prefix backend ci
npm --prefix backend ls antlr4 --depth=0
npm --prefix backend run generate:antlr
Push-Location backend
node --trace-warnings --test --test-reporter=tap tests/unit/antlr-smoke.test.js
Pop-Location
```

The original smoke test ran in a scratch ESM package with `npm install --save-exact antlr4@4.9.2` and `java -jar <jar> -Dlanguage=JavaScript -visitor -no-listener TaskDSL.g4`. A fresh replay used `npm ci`. The [permanent suite](../../backend/tests/unit/antlr-smoke.test.js) carries forward all 11 checks. It also compares the checked-in grammar to the [approved fenced grammar](../DSL_SPEC.md#formal-grammar), accounting for checkout line endings. The generation script verifies the tool banner and emits the lexer, parser, visitor, two token files, and two interpreter metadata files.

## Results

The 11 smoke checks passed. All valid commands produced a complete token stream through EOF, parsed with `program`, serialized their trees, and returned the command rule from a custom visitor. The custom listeners reported the expected diagnostics for all invalid commands. Runtime stderr was empty under `--trace-warnings`.

| Input or check | Evidence |
| --- | --- |
| Native ES Module imports and metadata | Lexer, parser, and visitor load directly, and the artifacts carry the `4.9.2` generator header. |
| `add "Study PPL" @high in 3d #school #ppl` | Visitor returned `addTask`. |
| `list` | Visitor returned `listTasks`. |
| `edit 1 no due` | Visitor returned `editTask`. |
| `filter pending @high` | Visitor returned `filterTasks`. |
| `add "Ôn tập môn PPL"` | The exact Unicode token text was preserved and the visitor returned `addTask`. |
| `add "Task" $` | Lexer diagnostic at line 1, column 11. |
| `add "Task` | Lexer diagnostic at line 1, column 4. |
| `add` | Parser reported missing STRING at line 1, column 3. |
| `remove @high` | Parser expected INTEGER at line 1, column 7. |
| `list done 1` | Parser expected EOF at line 1, column 5. |

For bare `add`, the JavaScript runtime looks up the inserted token label in the literal-name table. `STRING` has a symbolic name and no literal-name entry, so the recovered tree contains `<missing undefined>`. The listener reports `missing STRING at '<EOF>'`, and the syntax check fails as intended. The initial run expected different diagnostic wording. After correcting the harness assertion, the complete suite passed twice. Initialization verified byte-for-byte regeneration with Windows and Ubuntu.

The 52 planned application scenarios remain pending. See the [initialization checks](project-initialization.md) and the [roadmap](../../TASKS.md).
