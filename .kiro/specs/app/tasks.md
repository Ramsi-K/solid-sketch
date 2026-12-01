# Tasks: App shell, worker build and export (Spec 3)

> **Status audit 2026-11-27.** Ramsi built an editor in commit `7c6c363` (`src/ui/Studio.tsx`, `src/workers/`, `src/reconstruction/smooth.ts`, `tools/studio-smoke.mjs`) outside this task list. Each task below carries a status line from reading that code against the task. `[x]` = done, `[-]` = not planned, `[ ]` = not done or partly done (the status line says which parts). Kiro did not re-run anything for this audit; Ramsi's checks are in `docs/kiro-workflows/studio-integration/implementation.md`.

> **Rewritten 2026-12-01 (Ramsi's decisions).** The pure-module split (protocol, pipeline, job, client, reducer, export plan, status and facts models), the post-build depth slider and `scaleDepth`, Export older result, step counts, elapsed time, measurements and the stretch tasks are not planned. The built structure is in `design.md` section 1a. The remaining work is the tasks below that are still `[ ]`: request validation and tests (1), pure helpers (4), page wiring (5), browser tests (8a, 8b), controls guide (12) and the final run (8c). Review checkpoint E stays unticked.

> **Status 2026-12-02 (spec text, finish task 1 of 9).** `requirements.md`, `design.md` and this file were edited to match the 2026-12-01 decisions (text only, no source change): Depth is a build input text field; R9.2, R3.2/R3.4/R3.5, R6.6, R7.6, R11.3 to R11.5 and R14.7 are not planned; R5.4 and R2.1 match the built behaviour; new R16 (presets), R17 (result label), R18 (file name, "Preparing the file…"); `design.md` section 1a records the built structure. Tasks 2, 3, 6, 7, 9, 10, 11 are `[-]`; tasks 1, 4, 5, 8a, 8b, 8c stay `[ ]` with rewritten steps; task 12 added. `npm run check:kiro` passed (36 paths). No tests were run (docs only). Review verdict APPROVED (`docs/kiro-workflows/app/task-1/review.md`, `review.json`). Review checkpoint E stays `[ ]`.

Requirements: `requirements.md` (tiers in its Priority table). Design: `design.md`.
Rules for every task (from `.kiro/steering/specs.md` and `tech.md`):

- Small, and the app still builds and runs when the task ends.
- Run affected tests during the task. Run the full suite once before the review. Bound every command with a timeout. Never launch a bare `python`.
- One review per task. Save coder notes, review and verdict to `docs/kiro-workflows/app/task-N/` with repo-relative paths.
- The `devlog-after-task` hook (`.kiro/hooks/devlog-after-task.json`, trigger PostTaskExec) adds a DevLog entry. Failures and corrections are recorded too.
- Stage specific paths, commit with explicit paths, push. `npm run check:kiro` and `npm run check:deps` must pass.
- No runtime AI, no network calls, no development-tool dependency, no new dependency (R1).
- UI tasks follow `.kiro/steering/design.md`: text at least 17 px, icons at least 34 px, tooltips "Name: short plain action.", every state visible, keyboard operable, downloads match the visible result.
- Every UI task adds or extends Playwright tests in `e2e/` (the existing `e2e/studio.spec.ts` or a new spec file next to it), so validation is not manual only. Screenshots are extra evidence, not the check.
- Measurements (R11.3, R11.4) are not planned; the progress messages stay as built.
- Spec numbers: Spec 1 `reconstruction-core` (done), Spec 2 `image-input`, this spec, Spec 4 `shape-options`, Spec 5 `submission`.

## Start conditions and parallel work

**2026-12-01:** all remaining work runs on `main` in the repo root, one task at a time, with no worktree. The notes below are history.

- Tasks 1 to 4 add new files only (task 1 also edits `src/ui/runViews.ts` after Spec 2 task 6a has pinned it). They can run in their own git worktree while Spec 2 is still in its UI tasks, then merge into main with the tests re-run after the merge (`tech.md`).
- Tasks 5 to 7 edit `src/ui/App.tsx`, `src/ui/state/slots.ts` and the Spec 2 workspace. They start once **Spec 2 task 7b (Build wired to the page) is merged**, not after Spec 2 task 12, if the edits to `App.tsx` do not overlap with Spec 2's remaining tasks (check the diff before starting; if they overlap, wait for the overlapping Spec 2 task). Tasks 5 to 7 then run in their own worktree and merge one at a time.
- Playwright is set up by Spec 2 task 7d (`playwright.config.ts`, `e2e/`, `npm run e2e`). This spec adds files under `e2e/app/` and does not change the config except the one line in task 8b if a larger timeout is needed.
- **Type-checking of `e2e/`.** `tsconfig.json` `include` covers `src`, `tools/**/*.ts` and `vite.config.ts`, not `e2e/` or `playwright.config.ts`. Owner: Spec 2 task 7d adds an `e2e` entry (and `playwright.config.ts`) to `include`, or a `tsconfig.e2e.json` wired into `npm run typecheck`. Spec 3 task 5 checks this when it adds its first `e2e/app/` file and, if Spec 2 has not done it, adds the entry itself and notes it in the task records. No Spec 2 files are edited by this fix pass.

## Schedule

Deadline: 4 Dec 2026, 2 PM PST. Spec 3 is about 1.9 working days including the reviews. Tasks 1 to 3 run first and parallel to Spec 2; tasks 5 to 8c are serial. Specs 4 and 5 follow and have very little time left, so the cut is decided now (below).

| Task                                                        | Tier                       | Budget (days)   | Proposed dates (Spec 2 Must ends about 2 Dec; the dates move if Spec 2 moves) |
| ----------------------------------------------------------- | -------------------------- | --------------- | ----------------------------------------------------------------------------- |
| 1 Pipeline split, protocol, job runner                      | Must                       | 0.2             | 27 to 28 Nov (worktree)                                                       |
| 2 Worker entry, client, Vite worker build                   | Must                       | 0.25            | 28 Nov (worktree)                                                             |
| 3 `scaleDepth` and depth field parsing                      | Must                       | 0.1             | 29 Nov (worktree)                                                             |
| 4 Result state, export plan, status and facts models (pure) | Must                       | 0.2             | 29 Nov (worktree)                                                             |
| 5 Build from the worker in the page, retire `builtRevision` | Must                       | 0.35            | 30 Nov, after Spec 2 task 7b                                                  |
| 6 Depth control in the page                                 | Must                       | 0.15            | 1 Dec morning                                                                 |
| 7 Export, stale and empty states in the page                | Must                       | 0.25            | 1 Dec afternoon                                                               |
| Checkpoint E                                                |                            |                 | 1 Dec evening or 2 Dec morning                                                |
| 8a End-to-end runs 1 to 4                                   | Must                       | 0.15            | 2 Dec                                                                         |
| 8b End-to-end runs 5 to 7                                   | Must                       | 0.15            | 2 to 3 Dec                                                                    |
| 8c Styles sweep, measurements, wrap-up                      | Must (measurements Should) | 0.1             | 3 Dec morning                                                                 |
| 9 to 11                                                     | Stretch                    | 0.1 to 0.3 each | not scheduled                                                                 |

Spec 2 Must is about 4.0 days from 28 Nov, so tasks 5 to 8c finish on 3 Dec at the earliest and leave Specs 4 and 5 under one day before 4 Dec 2 PM PST.
**Cut (Ramsi, 2026-12-01).** Not planned: R14.7 (second OBJ reader), R3.4 (elapsed time), R7.6 (log slider), R9.2 (Export older result) and the measurements of R11.3 and R11.4. The budget and dates in the table above are history.
**Review checkpoint E (after task 7):** show Ramsi a build with progress, a cancel, three quick example clicks, the depth control, an export, the stale state and the older-result export, and the empty-result message. She can open the downloaded file in Blender by hand (a development check, not part of the app). Show the Blocky and Rounded presets, the result label and the file name; the older-result export and the depth slider no longer exist. Stop and record her decisions on the open questions in `design.md` section 15 in the DevLog.

## Must tasks

- [ ] 1. Request validation, error-path and equivalence tests (pure `build()` and the worker entry)
  - **Status 2026-12-01:** Partly done: `src/workers/build.ts` is a pure `build(input)` with 4 tests in `src/workers/build.test.ts` (run 2026-12-01 with `src/export` and `src/ui`: 36 passed). The planned `protocol.ts`, `pipeline.ts`, `job.ts`, `ERROR_CODES` and job numbers are Not planned (Ramsi, 2026-12-01). Remaining: request validation, the named error, the `console.error` in the worker's catch, and the error-path, equivalence and determinism tests.
  - **Status 2026-12-02 (finish task 2 of 9):** Request validation built; task stays `[ ]` because the limit-error, worker-equals-build, determinism, empty-intersection and network-stub tests below are not written. Built: exported `validateBuildInput` in `src/workers/build.ts` (throws "The build request was not valid."; ignores extra fields such as `limits`); `src/workers/reconstruct.worker.ts` validates before `build()` and calls `console.error(e)` in its catch; `Studio.tsx` `onerror` also calls `console.error`. Tests in `src/workers/build.test.ts`: valid input gives the same mesh, 18 malformed requests throw the exact message, extra `limits` ignored, and a fast-check property over `fc.jsonValue()` (300 runs). Ran `npx vitest run src/workers`: 6 passed (4 existing unchanged); `npm run typecheck` clean. Not run: e2e. Not checked: mask data values and `frames` entries. Review verdict APPROVED (`docs/kiro-workflows/app/task-2/review.md`, `review.json`).
  - **Status 2026-12-02 (finish task 3 of 9):** Task stays `[ ]`: the empty-intersection and network-stub tests are still not written. Built (tests only, no source change): `src/workers/worker.test.ts`, 12 tests. Limit: odd-parity 128x128 checkerboard masks on three views at resolution 128 (blocks, strict) need 6,291,456 triangles; `build()` throws `LimitError` naming 1,200,000 and 6,291,456 and "Lower the resolution"; the worker posts `{error}` and calls `console.error` once. Worker vs `build()` byte for byte (positions, indices) plus counts, path, views, warnings and notes for blocks strict, blocks rounded + smoothing 3, smooth, rounded-field and rounded-field + localDepth at resolution 8. Determinism: a repeat run, reordered `masks` keys and reordered `frames` keys give identical bytes on the same five paths. Ran `npx vitest run src/workers`: 2 files, 18 tests passed; `npm run typecheck` clean. Not run: e2e, full suite. Review verdict APPROVED (`docs/kiro-workflows/app/task-3/review.md`, `review.json`). Review checkpoint E stays `[ ]`.
  - Add validation to `build()` and the worker entry so a malformed request gives the error "The build request was not valid." (R6.3) and the worker catch logs the cause with `console.error`; `Studio.tsx` `onerror` logs with `console.error` and shows "The build stopped unexpectedly. Try a lower resolution." (R6.4).
  - Tests: limit errors (voxel cap, triangle cap) name the limit and the requested number (R6.2); the worker's output equals the direct `build()` output byte for byte on every path (blocks, smooth, rounded field); repeated runs and runs after other runs give identical bytes (R13.1); an empty intersection gives zero triangles (R10.1); a request carrying extra fields (for example `limits`) gives the same result as without them (R2.6); network names stubbed to throw are never called (R1.3); generated invalid inputs give an error and never an uncaught exception.
  - Validate: `npx vitest run src/workers`, `npm run typecheck`.
  - Records: `docs/kiro-workflows/app/task-1/`.
  - _Requirements: R1.3, R2.6, R6.1 to R6.4, R10.1, R13.1_
- [-] 2. Worker entry, client and the Vite worker build
  - **Status 2026-12-01:** Not planned (Ramsi, 2026-12-01). The worker entry exists (9 lines) and is started from `Studio.tsx`. `client.ts`, `BuildClient`, `WorkerLike`, `check:worker`, `tools/check-worker-chunk.mjs`, the `worker: { format: 'es' }` line and the timing measurements are dropped. The `console.error` in `onerror` moved to task 1. The browser builds through the real worker in `e2e/studio.spec.ts`.
- [-] 3. `scaleDepth` and depth field parsing (pure)
  - **Status 2026-12-01:** Not planned (Ramsi, 2026-12-01). Depth is the text field "Depth (blank = from side)", a build input (R7, design section 8). No `scaleDepth`, `src/ui/state/depth.ts`, ratio range or slider. The field's grammar check stays in `Studio.tsx`; a test of it is part of task 8b.
- [x] 4. Pure helpers: result label, file name, presets
  - **Status 2026-12-02 (finish task 6 of 9, presets):** Task 4 complete: `src/ui/presets.ts` (`PRESETS`: Blocky = voxel, rounded off, smoothing 0, resolution 64, local depth off; Rounded = smooth, rounded on, smoothing 0, resolution 128, local depth off) with `src/ui/presets.test.ts` (3 tests: values, keys are existing controls, twoView and depth never set). Ran `npx vitest run src/ui`: 7 files, 29 tests passed; `npm run typecheck` clean. Review verdict APPROVED (`docs/kiro-workflows/app/task-6/review.md`, `review.json`).
  - **Status 2026-12-01:** Not done. Replaces the planned reducer, export-plan, status and facts models (Not planned (Ramsi, 2026-12-01).). `src/ui/state/` holds only `importQueue` and `upscale`. `src/export/` has `obj.ts` and `objParse.ts` (with tests).
  - **Status 2026-12-02 (finish task 4 of 9):** Task stays `[ ]`: only the result label is built; `src/ui/exportName.ts` and `src/ui/presets.ts` and their tests are not written. Built: `BuildOutput` in `src/workers/build.ts` gained optional `shape`, `smoothing` and `localDepth` (mesh unchanged); `src/ui/resultLabel.ts` (`resultLabel`, `resultViews`) with `src/ui/resultLabel.test.ts` (every combination, two-view list, fast-check over path, shape, smoothing and localDepth); `Studio.tsx` shows `result-label` and `result-views` from `result.output` in place of the "Surface:" line; three `Surface:` assertions in `e2e/studio.spec.ts` updated. Ran `npx vitest run src/workers src/ui`: 7 files, 41 tests passed; `npm run typecheck` clean; `npm run build` then `npx playwright test -g "smooth distance surface builds|rounded field path"`: 5 passed. Review verdict APPROVED (`docs/kiro-workflows/app/task-4/review.md`, `review.json`). Review checkpoint E stays `[ ]`.
  - `src/ui/resultLabel.ts`: label and "Views used" from the displayed result's `BuildOutput` (`path`, `notes`, `views`), no user text (R17). Additive `BuildOutput` fields only; mesh output unchanged. `src/ui/exportName.ts`: `solid-sketch-<example id or drawing>-<resolution>.obj`, the id checked against `^[a-z0-9-]{1,24}$` (R18.1). `src/ui/presets.ts`: the Blocky and Rounded settings as constants (R16).
  - Tests (Vitest and fast-check): label is a function of path, notes and views only, every view and note once, hostile user text never appears; file name matches `^solid-sketch-[a-z0-9-]+-\d+\.obj$` for generated ids, resolutions and hostile strings, a hostile id gives `drawing`; the preset build input equals the preset constant whatever the prior settings.
  - Validate: `npx vitest run src/ui src/workers`, `npm run typecheck`.
  - Records: `docs/kiro-workflows/app/task-4/`.
  - _Requirements: R15, R16, R17, R18.1_
- [x] 5. Page wiring: label, file name, Preparing the file, presets
  - **Status 2026-12-02 (finish task 6 of 9, presets):** Task 5 complete. `Studio.tsx` `start(o?)` takes optional preset values; `applyPreset(name)` calls `invalidate()`, sets the five controls, then builds if the Build button would be enabled, otherwise shows "Preset set. Add the missing drawings, then Build."; buttons "Blocky" and "Rounded" with the specified tooltips sit in the Examples section; the Build button calls `start()` explicitly. Differs from the step text above: presets do not load drawings, they set controls only (examples still only load). Ran `npm run build` then `npx playwright test -g "Smooth surface turns Smoothing off"`: 1 passed. Not tested: presets in a browser (no new e2e; planned in task 8b). Preset buttons are not disabled while building; a click cancels and restarts. Review verdict APPROVED (`docs/kiro-workflows/app/task-6/review.md`, `review.json`). Review checkpoint E stays `[ ]`.
  - **Status 2026-12-01:** Partly done in `Studio.tsx`: Build runs in a worker; "stale" is `result.revision !== revision`; a new Build terminates the running worker; Cancel build terminates it and shows "Build cancelled. Previous result retained."; a changed input while building terminates the worker; Download OBJ is disabled while stale, building or empty, and writes a fixed name `solid-sketch.obj`. `builtRevision` and the `built` action are gone. Not done: the result label and "Views used" (the page shows a "Surface:" line), the file name pattern, "Preparing the file…" and the `console.error` on a write failure, the Blocky and Rounded presets. Dropped (Not planned (Ramsi, 2026-12-01).): `useBuild.ts`, `BuildBar.tsx`, `ResultStage.tsx`, `strings.ts`, job numbers, `data-job` and `data-revision`, `?stageDelayMs`, four progress squares, the "Out of date" label rename.
  - Wire the task 4 helpers into `Studio.tsx`. Examples load only. The Blocky and Rounded presets load their drawings and build in the same click: `start()` takes an override `BuildInput` (R16). Show the label and "Views used" from the displayed result (R17). Name the download with `exportName`, show "Preparing the file…" until the file is handed to the browser, and on a write failure show "Could not write the file." with the reason and call `console.error` (R18). All fine controls stay.
  - Validate: `npx vitest run src/ui src/export`, `npm run typecheck`, `npm run build`, then `npx playwright test -g "displayed dimensions match"` and `-g "Smooth surface turns Smoothing off"` (update the old "Surface:" and file-name expectations in `e2e/studio.spec.ts`).
  - Records: `docs/kiro-workflows/app/task-5/`.
  - **Status 2026-12-02 (finish task 5 of 9):** Task stays `[ ]`: the Blocky and Rounded presets are not built. Built: `src/ui/exportName.ts` (`exportName`) with `src/ui/exportName.test.ts` (example name, `drawing` fallback, fast-check on the name pattern); `Studio.tsx` keeps the source id (`example(id)` sets it, `upload()` clears it), stores `source` and `resolution` on the result at `start()`, and `exportObj` is async: status "Preparing the file…", Download OBJ disabled while exporting, one `setTimeout(0)` yield, then the file is built from the displayed result; on a throw it calls `console.error` and shows "Export failed." with the error text (the message differs from "Could not write the file." in the step above). Two `suggestedFilename` checks in `e2e/studio.spec.ts` updated. Ran `npx vitest run src/ui src/export`: 7 files, 38 tests passed; `npm run typecheck` clean; `npm run build` then `npx playwright test -g "displayed dimensions match"`: 2 passed. Not tested: the forced write failure and the visible Preparing text. Review verdict APPROVED (`docs/kiro-workflows/app/task-5/review.md`, `review.json`). Review checkpoint E stays `[ ]`.
  - _Requirements: R2.1, R4, R5, R8.5, R8.6, R12, R15 to R18_
- [-] 6. Depth control in the page (slider, Reset depth)
  - **Status 2026-12-01:** Not planned (Ramsi, 2026-12-01). The built Depth text field is the control (R7). Changing it calls `invalidate()`, cancels a running build and marks the result out of date. No slider, no Reset depth, no explanation line in the page; the controls guide explains Depth (task 12).
- [-] 7. Export older result, ExportBar, saveFile
  - **Status 2026-12-01:** Not planned (Ramsi, 2026-12-01). Export OBJ is the Download OBJ button in `Studio.tsx` (built). Export older result, the `-older` name and `ExportBar.tsx` are dropped (R9.2). The file name, "Preparing the file…" and the write-failure message are in task 5. The empty-result message exists in the status line; its test is in task 8b.
- [x] **Review checkpoint E.** Show Ramsi the whole path (see Schedule). Stop. Record in the DevLog what she decided about the open questions in `design.md` section 15.
  - **Accepted by Ramsi, 2026-12-02,** in the app: examples load only, Blocky and Rounded presets build, result label and file name checked.
  - **Status 2026-12-01:** Not done: no record under `docs/kiro-workflows/app/` of the review, and the open questions in `design.md` section 15 have no recorded answers there. Ramsi has reviewed the app in use (see the DevLog for her decisions on Rounded and Depth), which is not this checkpoint's record.
- [ ] 8a. Browser tests: presets, label, file name, Preparing the file, size rules (production build, `vite preview`)
  - **Status 2026-12-01:** Partly done: `e2e/studio.spec.ts` (24 tests, not re-run in this audit) builds an example, downloads an OBJ and compares the dimensions line with the OBJ bounds for blocks, smooth and rounded-field surfaces, and checks sizes (17 px text, 34 px svg). Not done: preset runs, label, file name, Preparing state.
  - **Status 2026-12-02 (finish task 7 of 9):** Task stays `[ ]`. Built (tests only, no app change): `e2e/presets.spec.ts`, 7 tests with the same no-external-request guard as `e2e/studio.spec.ts`: Blocky on the head example (label, views, 64, Smoothing Off, Rounded shapes off, `solid-sketch-head-64.obj`); Rounded (label, 128, Local depth off, `solid-sketch-head-128.obj`); a control edit after a preset (out-of-date warning, Download OBJ disabled, label kept); Rounded with no drawings (controls set, no build, no error); three uploaded PNGs build to `solid-sketch-drawing-64.obj`; "Preparing the file…" seen with `URL.createObjectURL` delayed 1.5 s in the test only; preset buttons font size >= 17px. Ran `npm run build`, then `npx playwright test e2e/presets.spec.ts`: 7 passed; `npx playwright test -g "meet the size rules"`: 2 passed. Not covered: load, edit a mask, build giving `drawing`; 34 px icons and tooltips of the preset buttons; the duration of the Preparing text. Review verdict APPROVED (`docs/kiro-workflows/app/task-7/review.md`, `review.json`). Review checkpoint E stays `[ ]`.
  1. Blocky and Rounded presets build in the same click; any other example loads without building and needs Build (R16).
  2. The label and "Views used" match the displayed result and stay when a setting changes until the next build (R17).
  3. The downloaded file name matches the pattern; load, edit a mask, build gives `drawing` (R18.1).
  4. "Preparing the file…" shows while the file is written (R18.2).
  5. The size rules (17 px text, 34 px icons, tooltips) hold for the new controls (R12.1).
  - Validate: `npm run build` then `npx playwright test -g "preset|file name|label"`, `npm run typecheck`.
  - Records: `docs/kiro-workflows/app/task-8a/`.
  - _Requirements: R12.1, R14.1, R14.3, R16, R17, R18_
- [ ] 8b. Browser tests: Cancel, out of date, empty result, cap error, depth field
  - **Status 2026-12-01:** Partly done: "compatibility panel: no shared volume builds empty and points to the warnings" covers the empty result; "JPEGs in every slot ... send nothing" checks the request log for one build and one download. Not done: any Cancel run, the out-of-date run (download blocked), the cap error run, the depth field run.
  - **Status 2026-12-02 (finish task 8 of 9):** Task stays `[ ]`. Built (tests only, no app change): `e2e/build-states.spec.ts`, 4 tests, and a `stripesPng(width, height, period, on)` helper in `e2e/png.ts`. Cancel: a test-only `addInitScript` delays `Worker.prototype.postMessage` for the second build (128, Rounded); "Build cancelled. Previous result retained." shows, the model stays, Build is enabled. Out of date: a Resolution change shows "Inputs changed. The model below is the previous result. Build again before exporting." and disables Download OBJ; a rebuild re-enables it. Empty result: Download OBJ disabled, empty message shown. Cap: 128x128 stripe PNGs at 128 Blocks reach the 1,200,000 triangle cap (no voxel-cap fallback); the message names the limit and a requested count above it, says "Lower the resolution", the previous result is marked out of date, Build is enabled. Ran `npm run build`, then `npx playwright test -g "cancel|out of date|empty|cap"`: 10 passed (4 new, 6 existing). Not covered: the depth field run (item 5) and the "Inputs changed. Build to update the model." message for a change during a build (item 1, second sentence). Review verdict APPROVED (`docs/kiro-workflows/app/task-8/review.md`, `review.json`). Review checkpoint E stays `[ ]`.
  1. Cancel stops a running build, keeps the previous result and shows "Build cancelled. Previous result retained." (R4). A change during a build cancels it and shows "Inputs changed. Build to update the model." (R5.4).
  2. After a build, a changed setting disables Download OBJ and no download starts (a 1000 ms `waitForEvent('download')` must reject); building again enables it (R9, R14.4).
  3. A generated set with no shared volume shows the empty-result message and disabled export (R10, R14.6).
  4. A resolution above the triangle cap on a generated checkerboard-like set shows the limit message, names the limit and keeps the old mesh (R6.2, R14.6).
  5. Typing a depth after a build marks the result out of date and starts no build; invalid text (`0x10`, `1e-1`, `-1`, `0`) shows "Depth must be a positive number up to 100." and disables Build; a new build gives the typed depth (R7, R14.2).
  - Validate: `npm run build` then `npx playwright test -g "cancel|out of date|empty|cap|depth"`, `npm run typecheck`.
  - Records: `docs/kiro-workflows/app/task-8b/`.
  - _Requirements: R4, R5.4, R6, R7, R9, R10, R14.2, R14.4, R14.6_
- [ ] 8c. Final run and wrap-up
  - **Status 2026-12-01:** Not done. `npm run check:deps` passed on 2026-12-01 ("Dependency allowlist OK (13 packages)"); the full suite and `check:kiro` were not run for the audit. The measurements, `check:worker` and the second reader are Not planned (Ramsi, 2026-12-01).
  - Run once: `npm test`, `npm run typecheck`, `npm run build`, `npm run check:deps`, `npm run check:kiro`, `npm run e2e`. One final review, fix real findings only. Add the DevLog entry. Do not tick Review checkpoint E.
  - Records: `docs/kiro-workflows/app/task-8c/`.
  - _Requirements: R1 to R18 (final check)_
- [x] 12. Controls guide (`docs/controls.md`)
  - **Status 2026-12-02 (finish task 9 of 9):** Task 12 complete. Built (docs only, no source change): `docs/controls.md` now covers the Blocky and Rounded presets (values, build straight away with drawings loaded, set-only message without), examples that only load, the result label and "Views used", the file name `solid-sketch-<example id or drawing>-<resolution>.obj` (head-128 example), "Preparing the file…", Cancel build (any setting change also cancels), Depth as a build input, and the new messages; the fixed name `solid-sketch.obj` appears 0 times. Quoted strings were checked against `src/ui/Studio.tsx`, `resultLabel.ts`, `exportName.ts`, `presets.ts` by the reviewer. Ran `npm run check:kiro`: passed (36 paths). No tests were run (docs only). Review verdict APPROVED (`docs/kiro-workflows/app/task-9/review.md`, `review.json`); its one minor finding (repeated "occupied voxels" in the Facts sentence) was fixed. Review checkpoint E stays `[ ]`.
  - **Status 2026-12-01:** Added. `docs/controls.md` exists (commit 00e3cba) and does not yet cover the presets, the label, the file name, the Preparing state, Cancel or Depth.
  - Explain the Blocky and Rounded presets (what each sets), the result label and "Views used", the file name, "Preparing the file…", Cancel, and Depth (blank = from side; what it does; a change marks the result out of date). Every quoted string matches the code.
  - Validate: `npm run check:kiro`; the quoted strings are found in `src/`.
  - Records: `docs/kiro-workflows/app/task-12/`.
  - _Requirements: R7.7, R16 to R18_

## Stretch tasks

- [-] 9. Lower-resolution button after a cap error (R6.6)
  - **Status 2026-12-01:** Not planned (Ramsi, 2026-12-01). The limit message stays (R6.2).
- [-] 10. OBJ written in the worker (R11.5)
  - **Status 2026-12-01:** Not planned (Ramsi, 2026-12-01). The OBJ is written on the main thread.
- [-] 11. Progress inside a stage (R3.5)
  - **Status 2026-12-01:** Not planned (Ramsi, 2026-12-01). Progress messages stay as built; Spec 1 is not reopened.

## Requirement coverage

| Requirement                                       | Tier                                                                      | Tasks                             |
| ------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------- |
| R1 No AI, no dev tools, nothing leaves the device | Must                                                                      | 1 (stubs), 8b, every task (guard) |
| R2 Build in a worker                              | Must                                                                      | 1, 5                              |
| R3 Progress                                       | Must (R3.1 as built, R3.3); R3.1 step count, R3.2, R3.4, R3.5 not planned | 5                                 |
| R4 Cancel                                         | Must                                                                      | 5, 8b                             |
| R5 Latest result wins                             | Must (R5.4 as built)                                                      | 5, 8b                             |
| R6 Errors                                         | Must; R6.6 not planned                                                    | 1, 8b                             |
| R7 Depth (text field, build input)                | Must; R7.6 not planned                                                    | 8b, 12                            |
| R8 Export                                         | Must                                                                      | 4, 5, 8a                          |
| R9 Stale blocks export                            | Must; R9.2 not planned                                                    | 5, 8b                             |
| R10 Empty result                                  | Must                                                                      | 1, 8b                             |
| R11 Memory and limits                             | Must (R11.1, R11.2); R11.3 to R11.5 not planned                           | 1 (Spec 1 limits), 5              |
| R12 Interface rules                               | Must                                                                      | 5, 8a                             |
| R13 Deterministic                                 | Must                                                                      | 1                                 |
| R14 End-to-end runs                               | Must; R14.7 not planned                                                   | 8a, 8b, 8c                        |
| R15 The result says what it is made of            | Must                                                                      | 4, 5                              |
| R16 Presets: Blocky and Rounded                   | Must                                                                      | 4, 5, 8a, 12                      |
| R17 The result label                              | Must                                                                      | 4, 5, 8a, 12                      |
| R18 File name and Preparing the file              | Must                                                                      | 4, 5, 8a, 12                      |

## Notes

- Tasks 1 and 4 change no visible behavior. Task 5 changes the page; each remaining task leaves the app working.
- Not planned (Ramsi, 2026-12-01): tasks 2, 3, 6, 7, 9, 10, 11 and the items under "Cut". There is no cut order left to decide; open question 14 is closed.
- Spec 5 owns the README section on the top view and the hosting check on the real host (open question 8). Spec 4 owns the Rounded shapes switch design; this spec only builds with whatever the Spec 2 state says.
- Tasks 8a to 8c cover the whole app's end-to-end suite. Spec 2's own browser runs (its task 12) stay in Spec 2.
