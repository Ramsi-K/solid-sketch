# Tasks: Shape options and smoothing (Spec 4)

> **Status audit 2026-11-27.** Ramsi built an editor in commit `7c6c363` (`src/ui/Studio.tsx`, `src/workers/`, `src/reconstruction/smooth.ts`, `tools/studio-smoke.mjs`) outside this task list. Each task below carries a status line from reading that code against the task. `[x]` = done, `[-]` = not planned, `[ ]` = not done or partly done (the status line says which parts). Kiro did not re-run anything for this audit; Ramsi's checks are in `docs/kiro-workflows/studio-integration/implementation.md`.

Requirements: `requirements.md` (tiers in its Priority table). Design: `design.md`.

Rules for every task (from `.kiro/steering/specs.md` and `tech.md`):

- Small, and the app still builds and runs when the task ends.
- Run affected tests during the task. Run the full suite once before the review. Bound every command with a timeout. Never launch a bare `python`.
- One review per task. Save coder notes, review and verdict to `docs/kiro-workflows/shape-options/task-N/` with repo-relative paths.
- The `devlog-after-task` hook (`.kiro/hooks/devlog-after-task.json`, trigger PostTaskExec) adds a DevLog entry. Failures and corrections are recorded too.
- Stage specific paths, commit with explicit paths (`git commit -m "..." -- <paths>`), push. `npm run check:kiro` and `npm run check:deps` must pass.
- No runtime AI, no network calls, no development-tool dependency, no new dependency (R1).
- UI tasks follow `.kiro/steering/design.md`: text at least 17 px, icons at least 34 px, tooltips "Name: short plain action.", every state visible, keyboard operable, downloads match the visible result.
- Every property test names its property in the test title, so the requirement coverage table can be checked by search.
- Spec numbers: Spec 1 `reconstruction-core` (done), Spec 2 `image-input`, Spec 3 `app`, this spec, Spec 5 `submission`.

## Start conditions and parallel work

- Tasks 1 and 2 add new files in `src/reconstruction/` and `src/export/` and make two small edits (`obj.ts`, `MeshView.tsx`). They have no hard dependency on Specs 2 and 3 (task 1 checks whether `src/workers/protocol.ts` exists, see its first step) and can run in their own git worktree on their own branch while those specs run, then merge into main one at a time with the tests re-run after the merge (`tech.md`).
- Task 3 edits Spec 3's `src/workers/protocol.ts`, `pipeline.ts`, `job.ts`. It starts after **Spec 3 task 1 and task 2** are merged. Read the real files first; if a name differs from `design.md` section 6, the real name wins, and the difference is noted in the task records. Do not recreate a Spec 3 file that is missing: wait.
- Tasks 4a and 4b edit Spec 2's `slots.ts`, Spec 3's `facts.ts` and the page. They start after **Spec 3 task 7** (export, stale and empty states in the page) is merged, and after checking the diff for overlap with Spec 3 tasks 8a to 8c (`e2e/app/` is not touched).
- Playwright is set up by Spec 2 task 7d (there is no `e2e/` folder or config yet), so tasks 4b and 5 depend on it. This spec adds files under `e2e/shape-options/` and does not change the config.
- **Ask now (before task 4a starts):** which of C1 (revolve), C2 (hollow) or neither Ramsi chooses. Choosing either one drops GLB (tasks 7 and 8), the Compare page (task 6) and the measurements in task 5. Neither is built unless she answers in time.

## Schedule

Deadline: 4 Dec 2026, 2 PM PST. Spec 3 ends about 3 Dec noon (its own schedule), so Spec 4 must mostly run in parallel with it, in a worktree, or it does not fit. Budget in focused working days including the review. Dates are proposed and move with Specs 2 and 3.

| Task                                                   | Tier                           | Budget (days)         | Proposed dates                              |
| ------------------------------------------------------ | ------------------------------ | --------------------- | ------------------------------------------- |
| 1 Smoothing filter (pure), measurements and level gate | Must                           | 0.25                  | 29 Nov (worktree)                           |
| 2 Normals, smooth shading, OBJ header                  | Must                           | 0.1                   | 30 Nov (worktree)                           |
| 3 Smoothing in the build request and job               | Must                           | 0.1                   | 30 Nov or 1 Dec, after Spec 3 tasks 1 and 2 |
| 4a Smoothing state, surface line, strings              | Must                           | 0.1                   | 2 Dec, after Spec 3 task 7                  |
| 4b Smoothing control, App wiring, Playwright smoke     | Must                           | 0.15                  | 2 Dec                                       |
| 5 End-to-end run, rounded-shapes tests, wrap-up        | Must (time measurement Should) | 0.15                  | 2 to 3 Dec                                  |
| Checkpoint F                                           |                                |                       | 3 Dec                                       |
| 6 Compare page: smoothed beside voxel faces            | Stretch                        | 0.1                   | not scheduled                               |
| 7 GLB writer (pure)                                    | Stretch                        | 0.2                   | not scheduled                               |
| 8 GLB export button and run                            | Stretch                        | 0.1                   | not scheduled                               |
| C1 revolve, C2 hollow                                  | Not scheduled                  | about 0.4 to 0.5 each | only if Ramsi chooses (ask now)             |

Must is about 0.85 day. Spec 5 needs the last day, so Stretch tasks start only if Ramsi says to continue at Checkpoint F **and** Spec 5's tasks are not at risk.

**The one cut order** (design question 9 refers here; proposed). Cut from the top of this list down until the schedule fits: (1) the Compare page (task 6), (2) GLB (tasks 7 and 8), (3) the time measurement (R10.2, in task 5), (4) the Playwright table in task 5 shrinks from three levels × two examples to Off and one level on the head, (5) the level set collapses to Off and On. Tasks 1, 2, 3, 4a and 4b are not cut.

**Review checkpoint F (after task 5):** show Ramsi the head and the crate at Off, Light, Medium and Strong, the label, the surface line and the exported file opened in Blender by hand. Stop. Record in the DevLog what she decided about the shift limit, sharp edges and the stretch items. The level set was already fixed by task 1's gate (she may still ask for a slider). The C1 / C2 / neither answer is asked before task 4a, not here; candidate tasks are written only after that answer.

## Must tasks

- [-] 1. Smoothing filter (pure), measurements and level gate
  - **Status 2026-11-27:** Partly done: `src/reconstruction/smooth.ts` (bounded Taubin smoothing, levels 0, 3 and 8) with one test in `smooth.test.ts`. **Status 2026-12-02:** Closed as shipped, remaining parts deferred (confirmed by Ramsi, 2026-12-03). Evidence: `smoothMesh` in `src/reconstruction/smooth.ts` (commit `7c6c363`), test `bounds displacement, preserves indices and never edits the source mesh` in `src/reconstruction/smooth.test.ts` passes (`npx vitest run src/reconstruction src/export`: 17 files, 238 tests passed). Not done and deferred: the measurement gate, `occupancyArb.ts`, the property tests, `invalid-smoothing` and `invalid-mesh` codes, the `SMOOTH_LEVELS` constants. The shipped levels are 0, 3 and 8 passes (Off, Light, Medium).
  - **First step:** check whether `src/workers/protocol.ts` exists. If yes, add `invalid-smoothing` and `invalid-mesh` to `ERROR_CODES` in this task. If not, throw the codes anyway and record in the notes that task 3 adds them (design section 9). Also check, on generated occupancy, that `buildMesh` makes only unit quads (design section 4, step 3).
  - **Second step (a gate, before the rest):** a throwaway measurement script run once (its output is the evidence, saved in the notes): |ΔV|/V at every level on the eight examples and on generated blobs of at least 6 × 6 × 6 voxels; the fraction of vertices at the clamp and the step height before and after at each level on the head and the crate; screenshots of the head and the crate at each level. Apply R4.6 (3% / 5%), R4.10 (fallback shift limit 0.3) and R4.13 (level set rule) exactly as written, and fix `SHIFT_LIMIT_VOXELS`, `MAX_MOVE_VOXELS` and `SMOOTH_LEVELS` before anything else is written. The coder does not change the percentages or the 10-point rule.
  - `src/reconstruction/occupancyArb.ts`: fast-check generators for occupancy (blobs, boxes, thin sheets, checkerboards under the cap), used by this and later tasks.
  - `src/reconstruction/smooth.ts` per design section 4: `SmoothOptions`, `smoothMesh`, `smoothOptionsFor`, constants `SMOOTH_LEVELS`, `SHIFT_LIMIT_VOXELS`, `MAX_MOVE_VOXELS`, `LAMBDA` (0.5), `MU` (-0.53), `SMOOTH_MAX_PASSES` (20). Errors `invalid-smoothing` and `invalid-mesh` as `ReconstructionError` with the field and numbers. No budget function.
  - Neighbour list over axis-aligned edges only, as arrays (`offsets`, `neighbours`), sorted and deduplicated per vertex, no `Map` or `Set`; two `Float64Array` working buffers that swap; the clamp and a single float32 rounding at the end; the input `indices` object returned as is; identity return for zero passes or an empty mesh; never mutates the input.
  - Tests (`src/reconstruction/smooth.test.ts`, property tests with fast-check over `occupancyArb` built with `buildMesh`): indices byte-identical; `edgeReport` equal before and after; all finite; per-axis displacement at most the shift limit (R4.12 tolerance); deterministic (twice, and after another run); |ΔV|/V within R4.6; a solid box keeps vertices more than 2 × passes graph hops from every box edge vertex; mirror symmetry within the R4.12 tolerance (or the replacement test, see first step); signed volume stays positive; minimum triangle area above zero; option and mesh validation matrix names the field; level 0 returns the same object; allocations inside `smoothMesh` do not grow with passes; source-text test: no DOM, React, worker, Three.js or network names, and no import outside `src/reconstruction/`.
  - Record in the notes: the measured peak heap at the triangle cap; the gap between two diagonal-touching cubes (design section 12).
  - Validate: `npx vitest run src/reconstruction/smooth.test.ts src/reconstruction/mesh.test.ts`, `npm run typecheck`, `npm run build`, and the full suite if the first step added to `ERROR_CODES`.
  - Records: `docs/kiro-workflows/shape-options/task-1/`.
  - _Requirements: R1.1, R1.2, R3.2, R3.3, R4, R10.1_

- [-] 2. Normals, smooth shading and the OBJ header
  - **Status 2026-11-27:** Not done: the viewer still uses flat shading and the OBJ has no normals.
  - **Status 2026-12-02:** Deferred (Ramsi, 2026-12-02, time is up). Checked: no `normals.ts` in `src/reconstruction/`; `src/preview/MeshView.tsx` uses `flatShading: true`; `src/export/obj.ts` writes no `vn` or `s` lines. Not a submission blocker: the OBJ export writes no normals; the Blender check of smoothed OBJs was not done (see task 5).
  - `src/reconstruction/normals.ts`: `computeVertexNormals` per design section 5 (area-weighted, zero vector for zero area, validation of array lengths).
  - `src/preview/MeshView.tsx`: add `shading?: 'flat' | 'smooth'`, default `'flat'` with the current code path unchanged; smooth sets the normal attribute and turns off flat shading. Add `shading` to the geometry effect's dependency array (currently `[mesh, size, mode]`) so a shading change rebuilds the geometry, and expose `data-shading` on the viewer root. Add an analytic helper `scaleNormalsZ(normals, ratio)` (design section 5) for depth changes. No caller changes yet.
  - `src/export/obj.ts`: `ObjMeta.smooth?: boolean`; `s 1` only when true.
  - Tests: unit length or exactly zero; no NaN; face normal at box face-interior vertices; mirrored mesh gives mirrored normals; deterministic; OBJ text with `smooth` absent or false equals the text from before this task for the three Spec 1 fixtures and hashes computed in the test from the unchanged writer; header lines for the smoothed case; `parseObj` round trip still equal; `scaleNormalsZ` gives unit normals equal (within tolerance) to normals recomputed on the depth-scaled mesh for boxes and blobs; source-text test for `normals.ts`.
  - Measure `computeVertexNormals` at the triangle cap. **Pass criterion: at most 50 ms.** If over, decide in this task and record it: normals are computed in the worker and transferred (design section 5). Do not leave it as a later fallback.
  - Validate: `npx vitest run src/reconstruction/normals.test.ts src/export`, `npm run typecheck`, `npm run build`, and a manual run of `npm run dev` showing the current pages unchanged.
  - Records: `docs/kiro-workflows/shape-options/task-2/`.
  - _Requirements: R1, R5, R8.2, R8.3_

- [x] 3. Smoothing in the build request, the job and the summary
  - **Status 2026-11-27:** Done in `7c6c363`: `smoothing` in `BuildInput`, applied in `build.ts`, and named in the OBJ source line.
  - After Spec 3 tasks 1 and 2 are merged. `protocol.ts`: `BuildRequest.smoothing?`, parse rule (`smoothing` integer 0 to `SMOOTH_LEVELS.length - 1` else `invalid-request` naming it), `BuildSummary.smoothing`, the two new codes in `ERROR_CODES` (unless task 1 already added them). `pipeline.ts` `surfaceOf`: call `smoothMesh` after `buildMesh` when the level is above 0. `job.ts`: map `invalid-smoothing` and `invalid-mesh` to `internal` per design section 9, and a `RangeError` to Spec 3's out-of-memory error.
  - Tests: for generated requests over many random masks, frames, grids, rounded on and off, and levels 0 to 3, `runBuildJob` equals `smoothMesh(buildMesh(...))` (level 0: equals `buildMesh`) byte for byte; counts equal the unsmoothed counts; occupancy hash unchanged by the level (rounded and strict); level 0 equals hashes computed in the test from `buildMesh` directly (also compared with `docs/kiro-workflows/image-input/task-6a/example-hashes.json` when that file exists; until then recorded as "blocked"); invalid levels end in `invalid-request` naming `smoothing`; the Spec 3 test that every core code is in `ERROR_CODES` passes; a simulated `RangeError` inside smoothing ends in the out-of-memory error and keeps the previous result.
  - Validate: `npx vitest run src/workers src/reconstruction/smooth.test.ts`, `npm run typecheck`, `npm run build`, `npm run check:worker` (Spec 3).
  - Records: `docs/kiro-workflows/shape-options/task-3/`.
  - _Requirements: R2.5, R3.2, R6.1, R6.2, R6.5 to R6.7_

- [-] 4a. Smoothing state, surface line and strings
  - **Status 2026-11-27:** Partly done: smoothing state and a note in `Studio.tsx`. Not done: the surface line and strings as specified.
  - **Status 2026-12-02:** Deferred (Ramsi, 2026-12-02, time is up). Checked: no `slots.ts`/`facts.ts`/`strings.ts` in this form. The shipped equivalent is the `smoothing` state in `src/ui/Studio.tsx`, the Smoothing note ("Smoothing moves the surface slightly...") and the e2e test "Smooth surface turns Smoothing off and keeps Rounded shapes; Blocks restores the earlier values (task 11, Q6)" in `e2e/studio.spec.ts`.
  - After Spec 3 task 7 is merged and the C1 / C2 / neither question is answered. `slots.ts`: `smoothing` field and `setSmoothing` (bumps `revision` only on a change; values outside the level set are ignored). `facts.ts`: `surfaceLine(summary)` ("Surface: voxel faces (not smoothed)" or "Surface: smoothed, <level>, largest move <x> voxel" from `summary.smoothing.maxMoveVoxels`) and the second label; the Spec 3 `build(state)` passes `smoothing` into the request from the same `SlotsState` snapshot. `strings.ts`: group tooltip "Smoothing: soften stair steps.", button tooltips "<Level>: smooth with <n> passes.", help lines (design section 8), all constants.
  - Tests: reducer property (`setSmoothing` changes `revision` iff the value changes; invalid values ignored); `surfaceLine` property (level name appears iff level above 0; the number shown equals `maxMoveVoxels`; no hostile text); the "Out of date" rule on a level change; every tooltip matches the "Name: short plain action." form (one sentence, name before a colon).
  - Validate: `npx vitest run src/ui src/workers`, `npm run typecheck`, `npm run build`.
  - Records: `docs/kiro-workflows/shape-options/task-4a/`.
  - _Requirements: R3.1, R3.4, R6.3, R7.1, R7.2, R7.3_

- [-] 4b. Smoothing control, App wiring and Playwright smoke
  - **Status 2026-11-27:** Partly done: the Smoothing select (Off, Light, Strong) in `Studio.tsx`; the smoke script covers it per Ramsi's notes. Not done: wiring into `App.tsx`.
  - **Status 2026-12-02:** Deferred (Ramsi, 2026-12-02, time is up). Checked: no `ShapeOptions.tsx`, no `e2e/shape-options/`. The Smoothing select (Off, Light, Medium) and the Rounded shapes switch work in `src/ui/Studio.tsx`; e2e tests "smooth distance surface builds, is labelled, and switches off smoothing" and the task 11 test above cover them. The radio group, `data-smoothing` and `data-shading` are not built.
  - `src/ui/ShapeOptions.tsx`: the radio group (one button per level in `SMOOTH_LEVELS`) beside the Rounded shapes switch, text and tooltips from `strings.ts` (constants only). `App.tsx`: mount it; pass `shading` to `MeshView` from the displayed summary; scale normals with `scaleNormalsZ` on a depth change; pass `smooth: true` and the source note suffix to the OBJ writer from the displayed summary. Add the page's `data-smoothing` attribute (the displayed result's level).
  - Follow `.kiro/steering/design.md`: each button at least 44 px high, text at least 17 px, visible focus ring, arrow-key operation, every state visible (Off, chosen but not built shown as "Out of date", building, built, error, empty).
  - Tests: a source-text test that the new component interpolates no user text; component test for arrow-key selection.
  - Playwright smoke `e2e/shape-options/smoothing.spec.ts` (production build): load the head example, choose Medium, see "Out of date", build, see the label and the surface line, `data-shading="smooth"` and `data-smoothing` equal to the chosen level.
  - Validate: `npx vitest run src/ui`, `npm run typecheck`, `npm run build`, `npx playwright test e2e/shape-options --project=chromium` (bounded with a timeout).
  - Records: `docs/kiro-workflows/shape-options/task-4b/`.
  - _Requirements: R7.1 to R7.4, R7.6, R11.1, R11.2, R11.4_

- [-] 5. End-to-end run, rounded-shapes tests and wrap-up
  - **Status 2026-11-27:** Not done.
  - **Status 2026-12-02:** Partly covered, rest Deferred (Ramsi, 2026-12-02, time is up). Rounded shapes tests exist: `src/reconstruction/section.test.ts` ("property: the assumed section is always a subset of the strict hull", "the strict hull is never labeled or changed by this module", "results are labeled as an assumed round section and carry the note"), `src/reconstruction/roundField.test.ts`, and e2e "rounded field path (Q6): ..." in `e2e/studio.spec.ts`; rounded field work in commits `90225c8`, `8dc4a20`, `996e9b2`. Not done: the Off/Medium/Strong by head/crate OBJ run, the smoothing time measurement, the Blender check of smoothed OBJs. No `e2e/shape-options/`.
  - Playwright run on the production build over three levels (Off, Medium, Strong, or the set fixed by R4.13) × two examples (head, crate), plus the head with Rounded shapes on at Medium: the downloaded OBJ parses with `parseObj`, is closed (or has no more non-manifold edges than the unsmoothed mesh), counts equal `data-triangles` and `data-vertices`, the surface line matches; level Off gives bytes equal to `objParts` of a mesh built directly.
  - Rounded shapes switch tests (R2): switch off equals strict hull over generated views; assumed section subset of the hull; both labels shown when rounded and smoothed; build order (occupancy first, smoothing last) via the occupancy hash. No change to `section.ts`.
  - (Should, first cut) Measure smoothing time for the head at the largest offered grid and for a worst-case checkerboard at the triangle cap at Strong; the limit is 3 seconds (R10.2); if over, lower Strong's passes and record. Record the numbers.
  - Open the smoothed OBJ and the strict OBJ in Blender through the Blender MCP as a development check; save screenshots and the measured dimensions (not part of the app).
  - Full suite once, then the review. Fix real findings only.
  - Do not edit `docs/devpost/README.md`: Spec 5 owns it. Leave a list of real evidence (property test names, hooks that fired) in the task records for Spec 5 to use. Do not edit `DEVLOG.md` by hand beyond what the hook writes.
  - Validate: `npm test`, `npm run typecheck`, `npm run build`, `npm run check:deps`, `npm run check:kiro`, `npx playwright test e2e/shape-options`.
  - Records: `docs/kiro-workflows/shape-options/task-5/`.
  - _Requirements: R1, R2, R8, R10.2, R11.4_

- [x] 9. Mask edge enlargement before thresholding
  - **Status:** Done in `ba36d8c`, review approved (`docs/kiro-workflows/shape-options/task-9/review.json`).
  - In `src/input/`, enlarge small images with smooth interpolation to a working size of about 1024 px on the longest side before thresholding; keep the 2048 cap and the limits in `src/input/limits.ts`. The mask preview shows the enlarged mask. No new dependency, no network.
  - Tests: the R12 property ideas (size rule, determinism, fewer stair steps than nearest-neighbour, empty mask still rejected).
  - Validate: `npx vitest run src/input`, `npm run typecheck`, `npm run build`.
  - Records: `docs/kiro-workflows/shape-options/task-9/`.
  - _Requirements: R12, R1_
- [x] 9b. Upscale toggle
  - **Status 2026-12-01:** Done; review approved (`docs/kiro-workflows/shape-options/task-9b/review.md`), no findings.
  - Add an "Upscale" toggle, **off by default** (Ramsi), next to the mask controls. Off: threshold at original size, no interpolation (pixel art keeps hard edges). On: the task 9 enlargement. Tooltip: "Upscale: enlarge small images before masking so slanted edges are not stepped. Turn off for pixel art." Changing it rebuilds the masks and marks the result Out of date.
  - Tests: the R12.6 and R12.7 property ideas.
  - Validate: `npx vitest run src/input src/ui`, `npm run typecheck`, `npm run build`, one Playwright check with Ramsi's `front-1.png` on and off.
  - Records: `docs/kiro-workflows/shape-options/task-9b/`.
  - _Requirements: R12.6, R12.7, R1_
- [x] 10. Distance-based smooth surface
  - **Status 2026-12-01:** Done, commit `b991fe7`; review approved (`docs/kiro-workflows/shape-options/task-10/review.md`), two minor findings left open.
  - Pure code in `src/reconstruction/`: per-view signed distance, maximum, zero-level surface with interpolated vertices; triangle cap checked before allocating mesh buffers. Selectable next to the voxel-face surface, built in the existing worker. OBJ export and the voxel-face path unchanged.
  - Tests: the R13 property ideas (finite, closed and oriented, deterministic, voxel-face hashes unchanged, over-cap error before allocation).
  - Validate: `npx vitest run src/reconstruction src/workers`, `npm run typecheck`, `npm run build`, `npm run check:deps`.
  - **Decision (Ramsi):** when Surface = Smooth, the Smoothing and Rounded shapes controls are disabled (greyed out, with a tooltip saying they apply to Blocks only); they stay active for Blocks.
  - **Decision (Ramsi):** the default surface is Blocks (voxel faces).
  - Records: `docs/kiro-workflows/shape-options/task-10/`.
  - _Requirements: R13, R1_
- [x] 11. Fix: Smooth surface controls contradict their note
  - **Status 2026-12-01:** Done in commit `b726f98` (`src/ui/Studio.tsx`: the Rounded shapes switch shows off and Smoothing shows 0 while Surface is Smooth; the stored values and the build input are unchanged, so Blocks restores them). Regression test: e2e "Smooth surface shows Rounded and Smoothing off, and Blocks restores the earlier values (task 11)" in `e2e/studio.spec.ts`; before the fix it failed at `toHaveText(/Rounded shapes: off/)` (received "Rounded shapes: on"). Ran: `npm run typecheck` pass; `npm run build` then `npx playwright test` 18 passed; `npx vitest run src/ui src/workers` 5 files, 20 tests passed. Not run: `npm run check:deps`, the property idea. Review: APPROVED, no findings (`docs/kiro-workflows/shape-options/task-11/review.md`). Reported by Ramsi from manual testing.
  - Reproduce first. **Decision (Ramsi):** while Smooth is selected, the disabled controls display off. The user's earlier values are kept and restored when switching back to Blocks. Worker behaviour is already correct; do not change it.
  - Regression test that fails without the fix: set Rounded on and Medium, switch to Smooth, expect both controls to display off and disabled; switch to Blocks, expect on and Medium again. Property idea: for any sequence of surface switches and control changes, the stored values equal the last values set while Blocks was selected, and the build request is unchanged.
  - Scope: no runtime AI, no new dependency, UI text at least 17px, tooltips "Name: short plain action.". Keep the fix to its scope.
  - Validate: `npx vitest run src/ui src/workers`, `npm run typecheck`, `npm run build`, `npm run check:deps`.
  - Records: `docs/kiro-workflows/shape-options/task-11/`.
  - _Requirements: R12, R13_
- [x] 12. Fix: displayed dimensions differ from the exported mesh
  - **Status 2026-12-01:** Done in commit `ac28066` (`src/reconstruction/bounds.ts` `meshExtents`; `src/ui/Studio.tsx` shows the mesh extents, falling back to the volume size for an empty mesh). Reported by Ramsi from manual testing: the distance-surface torso showed depth 0.355, its OBJ measured about 0.3531. Regression test: e2e "displayed dimensions match the downloaded OBJ bounds, smooth surface (task 12)" in `e2e/studio.spec.ts` (and a voxel twin); before the fix the smooth test failed with `Expected <= 0.0006, Received 0.001898999999999984` (depth). The voxel twin did not run against the unfixed code (wrong option value, timed out); the volume equals the voxel mesh bounds, so no failure was expected. Ran: `npx vitest run src/reconstruction/bounds.test.ts src/ui` 5 files, 19 tests passed; `npm run typecheck` pass; `npm run build` then `npx playwright test -g "task 12"` 2 passed; `npm run check:deps` OK. Not run: the full vitest and Playwright suites. Review: APPROVED, no findings (`docs/kiro-workflows/shape-options/task-12/review.md`).
  - Reproduce first. **Decision (Ramsi):** compute the actual mesh bounds (one pass over the vertices) and display those, so the numbers match the downloaded OBJ for both surfaces.
  - Regression test that fails without the fix: build the distance-surface torso and compare the displayed dimensions with the bounds parsed from the OBJ text, within the OBJ's printed precision. Property idea: for any built mesh and either surface, the displayed width, height and depth equal the vertex min/max extents, and the pass allocates no copy of the vertex buffer.
  - Scope: no runtime AI, no new dependency, UI text at least 17px, tooltips "Name: short plain action.". Keep the fix to its scope.
  - Validate: `npx vitest run src/reconstruction src/export src/ui`, `npm run typecheck`, `npm run build`, `npm run check:deps`.
  - Records: `docs/kiro-workflows/shape-options/task-12/`.
  - _Requirements: R13, R12_
- [ ] **Review checkpoint F.** Show Ramsi the result (see Schedule). Stop. Record her decisions in the DevLog.
  - **Status 2026-12-02:** Left unticked on purpose: Ramsi owns this checkpoint. Not done for any of the Off, Light, Medium comparison on head and crate.

## Stretch tasks (only after Ramsi says to continue and Spec 5 is not at risk)

- [-] 6. Compare page: smoothed beside voxel faces (R7.5)
  - **Status 2026-11-27:** Not done.
  - **Status 2026-12-02:** Deferred (Ramsi, 2026-12-02, time is up): stretch, not built.
  - `src/ui/Compare.tsx`: a mode "Voxel faces | Smoothed" with the same camera, two labels, level chosen by the same control; `smoothMesh` called directly on the main thread as the page already builds there, so it is limited to built-in examples at the 64 grid (other grids show the unsmoothed mesh and a note). The main app page never smooths on the main thread (R6.1).
  - Tests: the two meshes share indices (same object); labels derived from the data; the 64-grid limit shows the note on another grid; a Playwright screenshot of each state as evidence.
  - Validate: `npx vitest run src/ui`, `npm run typecheck`, `npm run build`, one Playwright run.
  - Records: `docs/kiro-workflows/shape-options/task-6/`.
  - _Requirements: R7.5, R11.3_

- [-] 7. GLB writer (pure)
  - **Status 2026-11-27:** Not done.
  - **Status 2026-12-02:** Deferred (Ramsi, 2026-12-02, time is up): stretch, not built.
  - `src/export/glb.ts` per design section 7: `glbParts(mesh, meta)`, `GlbError` codes `empty-mesh`, `big-endian`, `non-finite`. A test-only independent parser `src/export/glbParse.test-util.ts` written without importing the writer.
  - Tests: property over random meshes, with and without normals: counts, bounds, index values and unit normals read back; accessor `min` and `max` equal the bounds; chunk lengths are multiples of 4 and add up to the total length; identical bytes twice; hostile `source` text sanitised; source-text test (no DOM, no network, imports `reconstruction/` only).
  - Validate: `npx vitest run src/export/glb.test.ts`, `npm run typecheck`, `npm run build`.
  - Records: `docs/kiro-workflows/shape-options/task-7/`.
  - _Requirements: R1, R9.1 to R9.4, R9.6_

- [-] 8. GLB export button and run
  - **Status 2026-11-27:** Not done.
  - **Status 2026-12-02:** Deferred (Ramsi, 2026-12-02, time is up): stretch, not built.
  - `src/export/file.ts`: `buildGlbBlob`. `ExportBar.tsx`: "Export GLB" driven by `planExport` exactly as OBJ (disabled when empty; "Export older result" applies to both). File name per Spec 3's rule with `.glb`.
  - Playwright: download the GLB for an example at Off and Medium, parse with the independent parser, compare counts and bounds with `data-triangles`, `data-vertices`, `data-bounds`; stale state blocks it.
  - Blender development check: import the GLB, record measured dimensions and a screenshot (not part of the app).
  - Validate: `npx vitest run src/export src/ui`, `npm run typecheck`, `npm run build`, `npx playwright test e2e/shape-options`.
  - Records: `docs/kiro-workflows/shape-options/task-8/`.
  - _Requirements: R9.1 to R9.7, R11.4_

## Candidates (not tasks)

- **C1 Revolve from one profile** and **C2 Hollow with a wall thickness** are described in `requirements.md` and `design.md` section 15. **Open question (ask now):** which of them, if any, Ramsi chooses. Choosing either drops GLB, the Compare page and the measurements; both together do not fit. No task, budget or date exists for either until she answers; then requirements with property-test ideas, a design and small tasks are written for the chosen one.

## Requirement coverage

| Requirement                           | Tasks                        |
| ------------------------------------- | ---------------------------- |
| R1 No AI, no dev tools, no network    | 1, 2, 3, 4a, 4b, 5, 7, 9, 10 |
| R2 Rounded shapes switch (existing)   | 3, 5                         |
| R3 Optional, off by default, separate | 1, 3, 4a                     |
| R4 Smoothing filter                   | 1                            |
| R5 Normals and shading                | 2                            |
| R6 Build path                         | 3, 4a                        |
| R7 Control and labels                 | 4a, 4b, 6                    |
| R8 OBJ export                         | 2, 4b, 5                     |
| R9 GLB export (stretch)               | 7, 8                         |
| R10 Time and memory                   | 1, 5                         |
| R11 Interface, states, keyboard       | 4b, 5, 6, 8                  |
| R12 Mask edges follow blended colours | 9                            |
| R13 Distance-based smooth surface     | 10                           |

## Notes

- Spec 3's tasks file says "Spec 4 owns the Rounded shapes switch design". This spec records the switch as existing behavior (requirements R2); Ramsi confirmed this, so it is closed. The exponent is fixed at 2 in the interface.
- `DEVLOG.md` is written by the hook after each task. These tasks do not edit it by hand.
- This spec makes no change to `src/reconstruction/section.ts`, `hull.ts`, `mesh.ts` or `limits.ts`.
