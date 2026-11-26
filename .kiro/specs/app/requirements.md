# Requirements: App shell, worker build and export (Spec 3)

## Introduction

Make the build path of Solid Sketch behave like a finished app: the reconstruction runs in a Web Worker so the page stays responsive, the user sees progress and can cancel, an old result can never replace a newer one, the depth can be changed without rebuilding, and the mesh the user sees is the mesh they can download as OBJ. When the inputs change after a build, the preview says so and export is blocked unless the user explicitly chooses to export the older result. When the drawings share no volume, the page says so plainly. A few purposeful browser runs, including downloading the OBJ and reading it back, prove it on the production build.
**Where this sits.** Spec 1 (`reconstruction-core`) is the pure core: `validateViews`, `reconstructHull`, `reconstructSection`, `buildMesh`, `objParts`, `parseObj`. Spec 2 (`image-input`) supplies the slots, masks, frames, the revision counter (`revision`, `builtRevision`, "Out of date") and an interim build on the main thread (`runViews`). This spec replaces that main-thread build with a worker build and adds the depth control, the export button, the stale rule, the empty-result message and the end-to-end runs. These are Spec 1 task 13 and the end-to-end part of Spec 1 task 15 (see the "Spec split" note in `.kiro/specs/reconstruction-core/tasks.md`).
**Later specs (out of scope here).** Spec 4 `shape-options`: the Rounded shapes switch design, revolve, hollow, smoothing. Spec 5 `submission`: README, Devpost, demo, hosting checks.
**Target (from `product.md`).** Normal input is front, side and top. Front plus side alone is an explicit two-view mode with a warning. Silhouettes do not recover internal facial features, and this spec does not promise them.

## Glossary

- **Build:** one run of the four stages (check the drawings, intersect the views, build the surface, pack the result), for one set of inputs.
- **Job:** one build request sent to the worker. It has a job number that only goes up.
- **Latest job:** the job with the highest number. Only its result may be shown.
- **Superseded job:** a job that was replaced by a newer job or cancelled. Nothing it produces is ever shown.
- **Displayed result:** the mesh in the viewer, with the revision of the inputs it was built from, its summary and its label.
- **Revision:** Spec 2's counter of input changes. A result built from revision r is **fresh** while the current revision is r, and **stale** (shown as "Out of date") when it is not.
- **Default depth (D0):** the depth derived from the side frame's aspect ratio (Spec 1, R4). **Depth ratio:** D divided by D0.
- **Empty result:** a build whose intersection holds no voxel (`status: 'empty intersection'`, zero triangles).
- **Older result:** a displayed result that is stale.
- **Stage:** one of the four steps of a build (check the drawings, intersect the views, build the surface, pack the result).

## Priority

Deadline: 4 Dec 2026, 2 PM PST. Spec 3 has a budget of about 1.8 working days (see `tasks.md`). Stretch items are built only after every Must task is done and reviewed.
| Tier | Requirements |
|---|---|
| Must | R1; R2; R3.1 to R3.3; R4; R5; R6.1 to R6.5; R7.1 to R7.5; R8; R9; R10; R11.1, R11.2; R12; R13; R14.1 to R14.6; R15 |
| Should | R3.4 (elapsed time), R7.6 (log-scale slider), R11.3 and R11.4 (measured numbers), R14.7 (second OBJ reader) |
| Stretch | R3.5 (progress inside a stage), R6.6 (lower-resolution button), R11.5 (OBJ written in the worker) |

## Assumptions

My reading of an ambiguous brief. Values marked "(proposed)" are listed as open questions in `design.md`, section 15, and are not decided. Each lives in one named constant so an answer changes one line.

- Spec 2 task 7b (Build wired to the page) is merged before the page tasks of this spec (tasks 5 to 7) start; Spec 2's later tasks may run in parallel if the edits to `App.tsx` do not overlap (see `tasks.md`). The names used here (`SlotsState`, `revision`, `builtRevision`, `assembleViews`, `runViews`, the `built` action) are the ones in Spec 2's design; no Spec 2 code exists yet, so they are unverified. If Spec 2 renames them, this spec follows the renames.
- **Supersedes Spec 2 design section 10** ("Spec 3 reuses the same flag for export blocking") and the `builtRevision` definition in Spec 2 R11.2: this spec derives "out of date" from the displayed result's revision (design section 7) and removes `builtRevision` and the `built` action in task 5, in the same commit that wires the worker build. Until then Spec 2's flag keeps working. Spec 2's files are outside this fix pass; Spec 2's owner must add the matching one-line note to Spec 2 (recorded in `docs/kiro-workflows/app/spec-review.md`, "Findings addressed").
- "Re-import of the downloaded OBJ" means reading the downloaded file back with an independent reader and checking that it is the mesh on screen. The app has no "open OBJ" feature, and this spec does not add one.
- Progress is by stage (step n of 4), not a percentage inside the hull or surface step. The core is synchronous and is not changed. A percentage would need callbacks inside Spec 1 code.
- Cancel stops the worker (the browser ends the thread) and the next build starts a fresh worker. This is the only way to stop synchronous code.
- Depth is a property of the displayed result, not of the build inputs. Changing it does not make the preview out of date and does not start a build.
- Examples keep working on the Compare page (`compare.html`) through the existing main-thread `runExample`. That page is not part of this spec.

## Requirements

### R1. No AI, no development tools, nothing leaves the device

**User story:** As an artist and as a judge, I want the finished app to be plain deterministic geometry that runs on my machine, so that I can trust and repeat it.

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the finished app, including the worker, the progress display, the export and the empty-result message.
2. THE SYSTEM SHALL NOT depend at runtime on any development tool. Kiro, MCP servers and Blender are development aids only.
3. WHEN the user builds, cancels, changes depth, or exports, THE SYSTEM SHALL NOT make any network request. The worker script and the example data are static files of the same site, loaded as part of the page and the first use of an example.
4. THE SYSTEM SHALL NOT add any dependency: `dependencies` and `devDependencies` in `package.json` are unchanged by this spec, and `npm run check:deps` passes.
   _Property-test idea:_ with `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` and `importScripts` replaced by stubs that throw, `runBuildJob` over many generated requests (random masks, frames, grids, rounded on and off, exponents) never calls any stub and returns the same result as with no stubs. A source-text test over `src/workers`, `src/export/download` and the new `src/ui` files finds none of those names. Playwright records every request on the production build and asserts that, after the page and its static assets have loaded, the only requests are same-origin GETs of the worker script and example data chunks, and none during build, cancel, depth and export. A test compares the `package.json` dependency lists with the baseline from Spec 2 task 1.

### R2. Build in a worker

**User story:** As an artist, I want to press Build and still be able to scroll, orbit and read the page, so that a big resolution never makes the page look frozen.

1. WHEN the user presses Build (or an example loads and builds automatically, Spec 2 R3.4), THE SYSTEM SHALL run the whole build (validate the views, intersect them, count triangles, build the mesh) inside a Web Worker and SHALL NOT run any part of it on the page's main thread.
2. THE SYSTEM SHALL send the worker the raw view masks, the side camera, two-view mode, the frames, the resolution, the Rounded shapes switch and exponent, and a job number, and SHALL NOT send the occupancy back. The worker SHALL return the mesh buffers by transfer (no copy) and a summary: dimensions, size, views used, warnings, status, filled voxel count.
3. THE SYSTEM SHALL run the same functions as the main-thread path, so that an example built through the worker equals the Spec 1 result byte for byte. Two different checks, against the file Spec 2 task 6a recorded (`docs/kiro-workflows/image-input/task-6a/example-hashes.json`): (a) the hash of the occupancy bytes is compared with the occupancy from `runPipeline` called directly in Node (the worker never returns the occupancy); (b) the hash of the OBJ text is compared with `objParts(mesh, meta)` where `mesh` is the mesh the worker returned and `meta` is the exact `ObjMeta` (height and source note) that Spec 2 task 6a recorded in that file. Spec 3's own `objSourceNote` is not used for this check.
4. WHILE a build runs at the largest offered resolution on the production build, THE SYSTEM SHALL keep the page responsive: a timer on the page keeps firing, and no gap between ticks exceeds 250 ms (proposed). The check uses a generated checkerboard set at the largest offered resolution that builds to a `done` mesh near, and not over, the triangle cap, so that the build is long enough to matter. The same check run on a main-thread control build of the same set SHALL show a gap above 250 ms, otherwise the test does not prove that the worker is what keeps the page responsive.
5. THE SYSTEM SHALL keep at most one worker alive at a time and SHALL create it on the first build, not at page load.
6. THE SYSTEM SHALL keep the Spec 1 limits unchanged and SHALL NOT let a message from the page choose or raise them. The request has no field for limits.
   _Property-test idea:_ for random generated view sets, frames, grids and settings, `runBuildJob(request)` (the function the worker runs, called directly in Node) returns a mesh whose bytes equal `buildMesh(reconstructHull(...))` or the section equivalent called directly; the summary equals the direct result's fields. A request carrying an extra `limits` field gives the same result as without it. With a fake worker factory, over random sequences of submits and cancels at most one fake worker is alive at any moment, and none is created before the first submit. The responsiveness check is a Playwright run (see R14).

### R3. Show progress

**User story:** As an artist, I want to see that the build is moving and which step it is on, so that I never wonder if the app is stuck.

1. WHILE a build runs, THE SYSTEM SHALL show a "Building" state with an icon of at least 34 px, the text "Starting the build" from the submit until the first stage report (stage 0), then "Step n of 4: <stage name>", and a progress bar made of squares or a line, where n is the stage the worker last reported.
2. WHEN the worker reports a stage, THE SYSTEM SHALL show it in the next render of the page, and the stage numbers shown for one job SHALL only go up. This holds only if a progress message posted before a synchronous stage reaches the page while that stage runs; task 2 measures this. IF it does not, THEN the progress display is not live during a stage and this requirement is reworded to "shown when the worker next yields" before Ramsi approves.
3. THE SYSTEM SHALL show the "Building" state, not a blank screen, from the moment the build starts until its result, error or cancellation is shown, and SHALL keep the previous mesh visible, marked as out of date, in that time.
4. (Should) WHILE a build runs, THE SYSTEM SHALL show the seconds elapsed since the job started, updated at least twice a second.
5. (Stretch) THE SYSTEM SHALL report progress inside the intersect and surface stages as a percentage.
   _Property-test idea:_ for random requests, the list of progress messages emitted by `runBuildJob` has stage numbers that strictly increase from 1, never exceed 4, and are followed by exactly one `done` or one `error`. For random action sequences on the result reducer, the shown stage of the current job never decreases, and progress for a job that is not the current job never changes the state. Every reachable build phase maps to a non-empty status text (a test enumerates the reducer's states).

### R4. Cancel

**User story:** As an artist who pressed Build at the wrong resolution, I want to cancel and get my previous view back at once.

1. WHILE a build runs, THE SYSTEM SHALL show a Cancel button, reachable by keyboard.
2. WHEN the user presses Cancel, THE SYSTEM SHALL stop the worker, discard the job, return to the state before the build (the previous mesh and its fresh or stale marking), and show "Build cancelled" until the next action.
3. WHEN the user cancels, THE SYSTEM SHALL NOT change any input, setting or slot.
4. AFTER a cancel, THE SYSTEM SHALL ignore every later message from the cancelled job, including one already queued.
5. WHEN the user builds after a cancel, THE SYSTEM SHALL start a new worker and build normally.
   _Property-test idea:_ with a fake worker that can deliver messages at any time (before, at and after a cancel), for random sequences of submit, cancel, progress, done and failed events in any order, the displayed result is never one that belongs to a cancelled job; after a cancel the phase is idle; a cancelled job's late `done` leaves the state equal to the state before that event. The fake worker records `terminate` calls: every cancel and every supersede terminates exactly the worker that was running.

### R5. The latest result wins

**User story:** As an artist who loads one example after another quickly, I want to see the last one I asked for, never an earlier one that finished late.

1. WHEN the user starts a build while another build is running (including by loading another example or pressing Build again), THE SYSTEM SHALL supersede the running job: stop its worker, and start the new job.
2. THE SYSTEM SHALL accept a worker result only if its job number equals the latest job number and no cancel has happened for it. Every other message (progress, done, failed) SHALL be ignored without changing the state.
3. THE SYSTEM SHALL NOT replace the displayed result with a result built from an older revision than the displayed one.
4. WHEN a build finishes after the inputs changed during the build, THE SYSTEM SHALL show its result marked as out of date (Spec 2 R11.2), because the result's revision is older than the current revision.
5. THE SYSTEM SHALL report the displayed result's job number and revision in the page's data attributes (`data-job`, `data-revision`) so that tests can check which build is on screen. These are not shown to the user.
   _Property-test idea:_ for random interleavings of `submit`, `done` (from any job, any order, duplicated), `failed`, `cancel` and input changes, applied to the reducer: (a) the displayed job number never decreases; (b) the displayed job is never a superseded or cancelled job; (c) the displayed revision never decreases; (d) a `done` is accepted if and only if its job is the current job. A Playwright run clicks three examples in quick succession with a slowed worker and checks that the page ends on the last one and that `data-job` equals the last job number.

### R6. Errors are named and recoverable

**User story:** As an artist, I want a build that cannot finish to tell me why and what to do, and to leave my work alone.

1. IF the core rejects the input (`ReconstructionError`, for example a missing view or an invalid mask), THEN THE SYSTEM SHALL show the core's message beside the preview, keep the previous mesh marked out of date, leave every input unchanged, and enable Build.
2. IF a limit is exceeded (`LimitError`: voxel cap or triangle cap), THEN THE SYSTEM SHALL show the message with the limit and the requested number and say to lower the resolution, with the same keeping and enabling as in 6.1.
3. IF the worker's request fails validation (a malformed message), THEN THE SYSTEM SHALL treat the job as failed with the message "The build request was not valid." and SHALL log the cause with `console.error`.
4. IF the worker stops unexpectedly (script load failure, crash, out of memory), THEN THE SYSTEM SHALL show "The build stopped unexpectedly. Try a lower resolution." (or the out-of-memory wording), log the cause with `console.error`, discard that worker, and let the next build start a new one. A real tab out-of-memory kill raises no error event in the page, so this requirement cannot cover it; it covers only a `RangeError` thrown inside the worker.
5. WHEN a build fails, THE SYSTEM SHALL NOT change the displayed result, except that it becomes stale if the revision differs. The error message SHALL stay until the next build starts or the inputs change.
6. (Stretch) WHEN the voxel cap or triangle cap rejects a build, THE SYSTEM SHALL offer the largest resolution of the list that is lower than the requested one, as a button.
   _Property-test idea:_ for generated invalid inputs (masks with wrong length, no true pixels, missing views, resolution 0, negative, fractional, above the cap, a checkerboard that exceeds the triangle cap, a malformed request object, random JSON), `runBuildJob` ends with a typed `error` message whose `code` is a member of the closed `ERROR_CODES` list of design section 4 (worker, protocol and enumerated core codes), never an uncaught exception, and for limit errors the message text contains the limit and the requested number. The reducer on `failed` keeps `displayed` equal to its value before. A fake worker that throws on load, one that emits an `error` event, and one that emits an unknown message each lead to a visible error state and a working next build.

### R7. Depth control

**User story:** As an artist, I want to make the model deeper or shallower without waiting for a rebuild, so that I can fit it to my character.

1. THE SYSTEM SHALL provide a depth control next to the viewer, with a slider and a number field showing the depth in model units (H = 1), and a Reset depth button. Its default is the default depth D0 of the displayed result (ratio 1).
2. WHEN the user changes the depth, THE SYSTEM SHALL update the displayed mesh without running a build: only the z coordinate of every vertex is multiplied by the depth ratio, x, y and the indices are unchanged, and the voxel occupancy, the triangle count and the filled count are unchanged.
3. THE SYSTEM SHALL limit the depth ratio to 0.25 to 4 (proposed). WHEN the user types text that does not match the accepted grammar, or a number outside the range, THE SYSTEM SHALL keep the last valid depth and mark the field invalid with the allowed range. The accepted grammar is a plain decimal, `/^\s*(\d+\.?\d*|\.\d+)\s*$/` (digits with an optional decimal point). Empty text, hexadecimal (`0x10`), exponent notation (`1e-1`), `Infinity`, signs and any other text are invalid, whatever `Number()` would make of them.
4. THE SYSTEM SHALL NOT make the preview out of date because of a depth change, and SHALL NOT start a build.
5. THE SYSTEM SHALL keep the depth ratio when a new result of the same inputs arrives, and SHALL reset it to 1 when the user loads an example. WHEN a new result arrives with a different D0, the same ratio applies to the new D0.
6. (Should) THE SYSTEM SHALL map the slider on a log scale (equal steps are equal factors), with the keyboard keys moving by a fixed factor.
7. THE SYSTEM SHALL tell the user what depth does: "Stretches the model front to back. The side silhouette is stretched, not redrawn."
   _Property-test idea:_ for random occupancy grids, sizes and ratios in range: `scaleDepth(mesh, r)` has positions whose x and y are bit-identical to the input's, whose z equals the input z times r within one float32 rounding, and whose index array is the same array; its z bounds equal `±D0·r/2` for a full-depth shape; it agrees with `buildMesh(occupancy, dims, {W, H, D: D0·r})` within 1e-5 relative on every coordinate; `scaleDepth(scaleDepth(m, r), 1/r)` returns the original within the same tolerance; ratio 1 returns the same mesh object. For random typed strings (empty, spaces, `NaN`, `Infinity`, `0x10`, `1e-1`, `1e999`, negative, `abc`, `0.62abc`, in range), the field parser returns the last valid ratio unless the text matches the grammar and its ratio is inside the range; for every text generated from the grammar, the result equals the parsed number.

### R8. Export the mesh on screen

**User story:** As an artist, I want one button that saves the shape I am looking at as an OBJ file for Blender.

1. THE SYSTEM SHALL provide an Export OBJ button next to the viewer, with an icon of at least 34 px, a tooltip, and keyboard operation.
2. WHEN the user presses Export OBJ while the displayed result is fresh and not empty, THE SYSTEM SHALL write the OBJ with Spec 1's writer from exactly the mesh the viewer shows (including the chosen depth), hand it to the browser as a download, and name the file `solid-sketch-<example id or "drawing">-<resolution>.obj`. The file name SHALL NOT contain any text the user typed or any name of the user's file. The example id is used only if every slot is still the untouched content of that example when the build is submitted (no mask, frame, side camera, resolution, switch or mode edit since the load); otherwise the name uses `drawing`. The lookup of the id in the fixed example list happens in `src/ui`; `src/export` only checks the shape `^[a-z0-9-]{1,24}$` and otherwise uses `drawing`.
3. THE SYSTEM SHALL fill the OBJ header with the axes, the units and the overall height as Spec 1 specifies, and a one-line source note that names the shape type (strict hull or assumed round section), the views used and the depth ratio when it is not 1.
4. THE SYSTEM SHALL write the file from the same mesh object the viewer was given, through one function that both use, so that the downloaded vertex count, triangle count and bounds equal what the page shows.
5. WHILE the file is being prepared, THE SYSTEM SHALL show "Preparing the file" and disable the export buttons, and SHALL release the download's temporary address after the click.
6. IF writing the file fails (for example `RangeError` for a coordinate that cannot be written, or the browser cannot allocate), THEN THE SYSTEM SHALL show "Could not write the file." with the reason, keep the page usable, and log the cause with `console.error`.
   _Property-test idea:_ for random occupancy grids (including empty, one voxel, checkerboard under the cap), random sizes and depth ratios: build, scale, `objParts`, `parseObj` gives the same vertex count and triangle count as the displayed mesh, and every coordinate of every parsed vertex equals the displayed float32 coordinate rounded to six decimals (the one rule used for bounds too: the file's bounds equal the page's bounds rounded to six decimals); the file name for an example loaded, then edited, then built is `drawing`, not the example id; the file name matches `^solid-sketch-[a-z0-9-]+-\d+(-older)?\.obj$` for every generated example id and resolution; the export plan's mesh is the same object as the viewer's mesh (identity check) for random reducer states.

### R9. Stale results block export

**User story:** As an artist who just moved a frame, I must not export a model that no longer matches what I changed, unless I say so.

1. WHEN the displayed result is stale (Spec 2's "Out of date"), THE SYSTEM SHALL disable Export OBJ, say why in text beside it ("The preview does not match your settings. Press Build, or export the older result."), and show it with an icon, not by colour alone.
2. WHILE the displayed result is stale and not empty and no build is running, THE SYSTEM SHALL show a second button, "Export older result", that exports the displayed mesh. The file name SHALL end with `-older` and the OBJ header SHALL say that the mesh was built before later changes to the inputs.
3. THE SYSTEM SHALL NOT export any mesh other than the displayed mesh, and SHALL NOT export a mesh whose job was superseded or cancelled.
4. WHILE a build runs, THE SYSTEM SHALL disable both export buttons and say "Building: export is available when it finishes, or cancel."
5. WHEN there is no displayed result, THE SYSTEM SHALL disable export and say "Nothing to export yet. Load an example or press Build."
6. WHEN the stale result becomes fresh again (a new build of the current inputs finishes, or the user's changes happen to restore the revision through a new build), THE SYSTEM SHALL enable Export OBJ and hide Export older result.
   _Property-test idea:_ for random action sequences (input changes, builds, cancels, errors, depth changes, example loads), with `plan = planExport(state)`: Export OBJ is allowed if and only if a non-empty result is displayed, no build runs, and `displayed.revision === revision`; Export older result is allowed if and only if a non-empty result is displayed, no build runs, and the revisions differ; the two are never both allowed; the plan's mesh is always `selectDisplayedMesh(state)` by identity; after any input change that bumps the revision, plain export is not allowed until a build whose revision equals the current one is accepted. The Playwright run (R14) changes a setting after a build and checks that the button is disabled and no download starts.

### R10. Empty result message

**User story:** As an artist whose drawings do not overlap, I want to be told that, and what to try, instead of seeing a blank page.

1. WHEN a build finishes with an empty intersection, THE SYSTEM SHALL show an empty-result state in the viewer area (a plain outlined square and the text) and a message beside it: "The drawings share no volume, so there is no shape to show." followed by what to check: the compatibility warnings of Spec 2, the frames (Reset frame), whether a view is mirrored, and two-view mode.
2. THE SYSTEM SHALL list the views that were used, so the user can see which views took part.
3. THE SYSTEM SHALL disable both export buttons for an empty result and say why.
4. WHEN the next build produces a shape, THE SYSTEM SHALL replace the empty-result state with the mesh.
5. THE SYSTEM SHALL NOT treat an empty result as an error: Build stays enabled, no error is logged, and the result is displayed as the latest result (so the old mesh is not shown as if it matched).
   _Property-test idea:_ for random pairs of masks that cannot intersect (front and side occupying disjoint heights, generated by construction), `runBuildJob` returns `status: 'empty intersection'` with zero triangles and an empty position array, and the reducer's selector gives the empty state with both export plans refused; for random masks that do intersect, the empty state never appears. The message text is derived from the status only, with no user text.

### R11. Memory and limits on a 16 GB machine

**User story:** As the maintainer, I want the worker path to stay inside the memory budget Spec 1 measured.

1. THE SYSTEM SHALL pass the mesh from the worker to the page by transfer, not by copy, and SHALL keep at most two mesh position buffers alive on the page at rest (the displayed mesh and its depth-scaled copy, which are one buffer at ratio 1) and at most four transiently while a `done` is applied (the old displayed and scaled meshes and the new displayed and scaled meshes).
2. THE SYSTEM SHALL offer the resolutions of Spec 2 (64, 96, 128 for user images, examples keep their own list) and SHALL NOT offer one the core rejects for the shipped examples at the default depth.
3. (Should) Task 5 SHALL measure and record the worker build time and the main-thread heap change for the largest offered resolution on the head example and on a worst-case checkerboard, and Task 7 SHALL measure the export of the largest real mesh, and record the numbers in the task records.
4. (Should) THE SYSTEM SHALL keep the measured peak of the page plus worker for the largest offered resolution below 512 MB above baseline (the core's budget).
5. (Stretch) THE SYSTEM SHALL write the OBJ in the worker if the main-thread write of the largest real mesh blocks the page for more than 250 ms (proposed).
   _Property-test idea:_ for random mesh sizes up to the triangle cap (synthetic buffers), `scaleDepth` allocates exactly one new position array of the same length and shares the index array; the state after any action holds at most two distinct position buffers (displayed and scaled), and the `done` reduction constructs at most four (checked by counting distinct buffers reachable from the state before and after random sequences); a transferred buffer is detached on the sending side (the worker's `done` message construction test).

### R12. Interface rules, states and keyboard

**User story:** As a judge testing alone, I want every state to be visible and every control to be reachable from the keyboard.

1. THE SYSTEM SHALL use text of at least 17 px and icons of at least 34 px in every new control, build the interface from squares, lines, circles, CSS and SVG, and use no generated art. A Playwright computed-style check covers every `button`, `input`, `label` and `select` and every control `svg`.
2. THE SYSTEM SHALL give every new control a short plain tooltip in the form "Name: short plain action." (for example "Cancel: stop the build and keep the last result.").
3. THE SYSTEM SHALL show these states visibly, with text and an icon: no result yet, building (with the step), cancelled, build failed (with the reason), fresh, stale, empty result, preparing the file, and file written.
4. THE SYSTEM SHALL allow every new action from the keyboard with a visible focus outline: Build, Cancel, depth slider and field, Reset depth, Export OBJ, Export older result. WHEN a build finishes, fails or is cancelled, THE SYSTEM SHALL announce it with a polite live region.
5. THE SYSTEM SHALL NOT copy the user's requests or file contents into the interface or the file name.
6. THE SYSTEM SHALL keep one click loading an example, and the next step (Export OBJ) visible once the example has built.
   _Property-test idea:_ every tooltip string the new components can produce matches `^[A-Z][^:]*: .+\.$` and is at most 80 characters (a test imports the string table). For every reachable reducer state, the derived status model has non-empty `text`, a non-empty `icon` id and a `live` flag; the export buttons' enabled state in the model equals `planExport`. The computed-style sweep of Spec 2 task 7d is extended to the new controls.

### R13. Deterministic

**User story:** As the maintainer, I want the same inputs to give the same file every time.

1. THE SYSTEM SHALL give identical mesh bytes and identical OBJ text for identical inputs, whether the build ran in the worker or directly, and regardless of how many times the worker was restarted.
2. THE SYSTEM SHALL give identical OBJ text for identical displayed mesh, source note and depth ratio.
   _Property-test idea:_ for random requests, two runs of `runBuildJob` give equal bytes; a run after random earlier runs in the same module gives equal bytes (no state leaks between jobs); `objText` twice on the same mesh is equal; building at ratio r in one step equals building at 1 then scaling by r.

### R14. Purposeful end-to-end runs

**User story:** As Ramsi, I want a few browser runs on the production build that prove the whole path, so that I can trust the demo.

1. THE SYSTEM SHALL have a Playwright run that loads an example in one click, waits for the mesh, checks that the Build state appeared and went away, and that the viewer shows the example's label.
2. THE SYSTEM SHALL have a Playwright run that changes the depth with the slider and with the field, and checks that no build ran (the job number is unchanged), that the page's reported depth changed, and that the preview is not marked out of date.
3. THE SYSTEM SHALL have a Playwright run that exports the OBJ: it reads the download, checks the file name, parses the file with `parseObj`, rebuilds a mesh from it, and checks that it is closed (`edgeReport`), and that its vertex count and triangle count equal the numbers the page shows for the displayed mesh, and that its bounds equal the page's `data-bounds` values rounded to six decimals (the OBJ is written to six decimals, the page holds float32), at default depth and at a changed depth.
4. THE SYSTEM SHALL have a Playwright run that makes the result stale (changes a setting after a build) and checks that Export OBJ is disabled and that no download starts (`page.waitForEvent('download', { timeout: 1000 })` is expected to reject), then chooses Export older result and checks that the file equals the displayed mesh and its name ends with `-older.obj`, then builds again and checks that Export OBJ is enabled.
5. THE SYSTEM SHALL have a Playwright run for cancel and supersede with the worker slowed by the stage delay of design section 12: start a build and cancel it (previous mesh kept, "Build cancelled" shown); click three examples quickly and check that the page ends on the last one and `data-job` equals the last job number. "No earlier example appears at any time" is checked by a `MutationObserver` installed with `page.addInitScript` that records every value of `data-job` and of the example label in order; the recorded `data-job` sequence never decreases and ends at the last job, and the recorded labels never show an earlier example after a later one. A poll is not used, because it misses states between polls. The slowed worker is the `?stageDelayMs=<ms>` URL parameter of design section 12.
6. THE SYSTEM SHALL have Playwright runs for the empty-result message (a generated set with no shared volume, built through the page), for the two-view warning (the Spec 1 warning text appears and the exported file's header source note says "front + side" and does not say "top"; the mesh itself cannot show which views were used), and for a failed build (a resolution above the triangle cap on a checkerboard-like generated set shows the limit message and keeps the old mesh), plus the responsiveness check of R2.4 (checkerboard set near the triangle cap, with the main-thread control that must exceed 250 ms) and the request log of R1.3.
7. (Should) THE SYSTEM SHALL also read the downloaded OBJ with a second, independent reader (the `OBJLoader` that ships inside the already installed `three` package) and check that its triangle count equals the page's.
   _Property-test idea:_ the export run is parametrised over all eight examples in strict mode and over three of them in Rounded shapes mode and in two-view mode: for every case, the downloaded file parses, is closed (or has no more non-manifold edges than the pinched-edge count, as Spec 1 allows for self-touch), and its counts equal the page's. This is a property over many inputs, run as a table, not a single hand-picked case. The same table checks that the downloaded bytes equal `objParts` of a mesh built directly in Node from the same example, grid and depth.

### R15. The result says what it is made of

**User story:** As an artist, I want to see which views were used, what the core warned about, and whether the shape is the strict hull or an assumed round section, so that I know how far to trust it. (Spec 1 task 13 moved the views-used list and the warnings to this spec; `product.md` requires an assumption to be labelled and kept separate from the strict hull.)

1. WHEN a result is displayed (including an empty result and a stale result), THE SYSTEM SHALL show in the viewer area the views used (for example "Views used: front, side, top"), the Spec 1 warnings and notes from the result's summary (including the two-view warning), and the shape label "Strict hull" or "Assumed round section".
2. THE SYSTEM SHALL derive this text from the displayed result's `summary` only, and SHALL NOT copy any user-typed text into it.
3. THE SYSTEM SHALL show the shape label for the result on screen, not for the current switch: a result built strict and then a switch turned on shows "Strict hull" until the next build finishes.
   _Property-test idea:_ for random summaries (any views subset that Spec 1 accepts, any warnings list, rounded on or off, empty or not), `factsModel(summary)` lists exactly the views in `summary.viewsUsed`, contains every warning and note string of the summary once, and the label is "Assumed round section" if and only if `summary.rounded`; two summaries that differ only in a field outside those three give the same text; the text never contains characters from a generated hostile user string placed in the page state outside the summary.

## Out of scope

- A percentage inside the intersect or surface stage. It needs progress callbacks inside Spec 1 code, which this spec does not change (R3.5 stays Stretch and reopening Spec 1 needs Ramsi's approval).
- Opening an OBJ file in the app, other export formats (GLB, STL), vertex colors (Spec 4 and later).
- The Rounded shapes switch design, revolve, hollow, smoothing (Spec 4). The existing switch is carried by Spec 2's state.
- Saving the session, saving the depth between page loads, undo.
- Hosting on itch.io or GitHub Pages, and testing worker loading inside an itch iframe (Spec 5). This spec tests the production build served by `vite preview`.
- README, Devpost, demo video, blog (Spec 5).
- The Compare page's builds (they stay on the main thread).
- Recovering internal detail such as eye sockets, nostrils or mouths.
