# Tasks: Reconstruction core (Spec 1)

Requirements: `requirements.md`. Design: `design.md`.

Rules for every task (from `.kiro/steering/specs.md` and `tech.md`):
- Small, and the app still builds and runs when the task ends.
- Run affected tests during the task. Run the full suite once before the review.
- One review per task. Save coder notes, review and verdict to `docs/kiro-workflows/reconstruction-core/task-N/` with repo-relative paths.
- The `devlog-after-task` hook adds a DevLog entry. Failures and corrections are recorded too.
- Stage specific paths, commit, push. `npm run check:kiro` must pass.
- No runtime AI, no network calls, no development-tool dependency (R1).

Three **review checkpoints** (A, B, C) stop the work for Ramsi's judgment. Spec 2 does not start before checkpoint C.

- [x] 1. Scaffold and tooling check
  - Scaffold Vite, React, TypeScript, Vitest, fast-check; add `three` and Playwright.
  - Confirm the versions in design §2 work together: one trivial test, one type check, one production build. If TypeScript 7 or Vite 8 fails, fall back to the previous major and record why.
  - Add `tools/check-deps.mjs`: fails if any dependency is outside a short allowlist (no AI, model, or network client libraries). Wire it to `npm run check:deps`.
  - Add `npm test`, `npm run dev`, `npm run build` scripts; set Vitest `maxWorkers` to 2.
  - Validate: test, type check, build and `check:deps` pass; the `test-on-save` hook script now finds Vitest.
  - _Requirements: R1.1, R1.3_

- [x] 2. Convention module
  - Write `src/reconstruction/convention.ts`: axes, voxel-center formulas, view mapping for front, left-side and right-side, top; frames; sizing from H and frame aspects.
  - Tests: projection to expected 2D position for hand-computed cases; the set of voxels that project to one pixel is exactly one ray (property over random sizes).
  - Validate: tests pass. Update `.kiro/steering/reconstruction.md` in the same task if anything differs.
  - _Requirements: R2, R4.2_

- [x] 3. Masks, generators and view validation
  - `mask.ts`: `Mask` type, validation (integer positive size, finite, array length, at least one true pixel), mirror and flip helpers, generators for rectangle, ellipse, polygon and unions.
  - `views.ts`: validate the view set (front and one side required, top and opposite side optional, no duplicates, valid names); convert a left or right side view to canonical orientation; opposite-side mirror comparison giving a warning fraction.
  - Tests: validation matrix with property generators over valid and invalid classes; mirror twice is identity; generator pixel counts match analytic values; single-view input rejected naming the missing view.
  - _Requirements: R3, R7.5_

- [x] 4. Sizing and depth
  - Compute W, default D0 and voxel center coordinates from H and frames. Add the adjustable D.
  - Tests: `W / H` equals the front frame aspect; for any positive D, occupancy is unchanged and every z coordinate scales by `D / D0` while x and y stay fixed; the top-view aspect warning triggers beyond the tolerance.
  - _Requirements: R4_

- [x] 5. Strict visual hull and the cube and stepped fixtures
  - `hull.ts` per design §5, returning occupancy, views used, constraint level (`two-view` or `three-view`), notes, warnings and status (`ok` or `empty intersection`).
  - Independent brute-force reference in the tests (second copy of the formulas).
  - `fixtures.ts`: cube and stepped masks with the expected-occupancy formulas from design §6.
  - Tests: occupancy is identical for any positive depth D, and only the physical z coordinates change (R4.4, deferred from Task 4); hull equals the brute-force reference on random small cases; adding top never adds voxels; view order does not matter; deterministic; stepped two-view (248) and three-view (218) match the formulas voxel by voxel; the four named transformations produce the exact expected differences; empty intersection; boundary-touching silhouette; `two-view` always carries the ambiguity note and no error; network-stub property for R1.2.
  - _Requirements: R1.2, R5, R6.1 to R6.3, R6.5, R6.6_

- [x] 6. Fixed head fixture and voxel diagnostic page
  - Add the head fixture (design §6) as versioned data (`HEAD_FIXTURE_VERSION = 1`) with a hash test; create `docs/fixtures/head-fixture-log.md` with the v1 entry.
  - Minimal page: fixture picker (cube, stepped, head), the input masks, an orbitable `InstancedMesh` voxel view, the views used, the ambiguity note, and the sentence that silhouettes do not recover eye sockets, nostrils or mouth detail.
  - Validate: tests plus a Playwright screenshot of each fixture; stepped fixture looks like the formula (stair from the front, L-step from the side).
  - **Review checkpoint A (diagnostic only):** show Ramsi the head as cubes. Stop. Note any real problems (axes, mirroring). Do not judge usefulness from cubes. Any fixture revision follows the log rule (R11.7).
  - _Requirements: R6.4, R11.1 to R11.3, R11.6, R11.7, R12.1_

- [x] 7. Rounded-section experiment and voxel comparison
  - `section.ts` per design §7, separate from `hull.ts`. Exponent parameter.
  - `/compare.html` stage 1: strict hull beside assumed round section, linked camera, labeled "assumed round section", exponent slider, on head and stepped fixtures.
  - Tests: assumed-section occupancy is a subset of the strict hull; very large exponent matches the strict hull within one voxel layer; exponent 2 satisfies the ellipse inequality on single-interval rows.
  - **Review checkpoint B (diagnostic only):** show Ramsi the voxel comparison. Stop. Adoption is not decided here (R10.6).
  - _Requirements: R10.1 to R10.5_

- [x] 8. Limits and measured memory
  - `limits.ts`: voxel cap, triangle cap, exposed-face count without allocation, errors that state limit and requested size.
  - Measure peak heap with `process.memoryUsage()` at the caps on a full box and on a checkerboard; record the numbers in the DevLog and set the final caps.
  - Tests: above the voxel cap errors before allocation; checkerboard rejected by the triangle cap; at the cap a full-box fixture succeeds.
  - _Requirements: R7_

- [x] 9. Extraction spike and mesh
  - Spike: compare options A, B, C from design §10 on cube, stepped, head and a noise occupancy. Record closedness, triangle count, time, memory and screenshots in `docs/kiro-workflows/reconstruction-core/task-9/spike.md`. Choose a method and say why.
  - If the choice is not option A, update design §10 before implementing.
  - Implement `mesh.ts` for the chosen method: outward winding, finite coordinates, valid indices, no zero-area triangles, empty occupancy gives an empty mesh, deterministic bytes.
  - Implement and test the edge-touch, corner-touch and one-voxel-thin rules.
  - Wire `assertTriangleBudget` (Task 8) after the hull and before any mesh buffer is allocated, with a test that a rejected request allocates no mesh buffer (R7.4).
  - Re-measure peak memory with the real mesher (`npm run measure:limits`), using the real vertex count. If the method is not culled faces with shared quad corners, use up to 3 vertices per triangle. Record the numbers in the spike notes and in design section 9 (R7.1, R7.6).
  - Tests: closed on cube, stepped and head including boundary contact; solid box has exact bounds and every edge shared by two triangles; face counts asserted only now that the method is chosen.
  - _Requirements: R7.1, R7.4, R7.6, R8_

- [x] 10. OBJ export and round trip
  - `src/export/obj.ts`: header comment (axes, units, scale), `v` and `f` lines, chunked build; test helper that parses counts and bounds.
  - Tests: serialize then parse gives equal vertex count, face count and bounds on random meshes and on the three fixtures.
  - Re-measure peak memory for the real OBJ writer at the triangle cap, and build the file as `Blob` parts if the text-join peak is too close to the 512 MB budget. If the real measurement leaves too little margin, lower `maxTriangles` and record why (R7.1).
  - _Requirements: R7.1, R9.1, R9.2, R9.4_

- [x] 11. Mesh viewer and surfaced head preview
  - Replace the cubes with a surfaced mesh viewer: solid and wireframe, orbit, reset camera, front, side, top and isometric presets.
  - Surfaced head preview of the strict hull and the assumed round section, side by side, same camera (`/compare.html` stage 2).
  - Validate: Playwright screenshots of head and stepped fixtures, solid and wireframe, from front, side and top.
  - **Review checkpoint C (usefulness decision):** show Ramsi the surfaced head and the surfaced comparison. Stop. Record in the DevLog whether the strict hull alone is useful, whether the assumed round section is adopted (and with which default exponent), and why. Spec 2 does not start before this decision.
  - _Requirements: R10.5, R10.6, R11.5, R12.2_

- [x] 12. Three views by default, Blender examples and the Rounded shapes switch (Checkpoint C revision)
  - `views.ts`: require front, side and top; accept front and side alone only with an explicit two-view mode, and say so in the missing-top error (R3.1, R3.2, R3.5).
  - `hull.ts`: the two-view note becomes a warning with the wording of R5.4.
  - Examples: the Blender test shapes (head, torso, bottle, mug, crate, chair) join the cube and the stepped fixture on `/` and `/compare.html`; their data is loaded only when picked (R11.6). The hand-placed head v1 and v2 stay in tests and the fixture log as history.
  - Pages: show all three masks; a two-view mode toggle with the warning; a Rounded shapes switch, off by default, exponent 2, tooltip as in R10.3; `/compare.html` keeps the side-by-side comparison.
  - Tests: the view rules, the warning, the switch off equals the strict hull, the examples load and reconstruct, the data is not in the first-load bundle (check the build output).
  - Validate: Playwright screenshots of a Blender shape with three views, in two-view mode with the warning, and with the switch on.
  - _Requirements: R3, R5.4, R6.4, R10, R11.1, R11.6, R12.1 to R12.3_

- [-] 13. MOVED to Spec 3 (`.kiro/specs/app/`): preview page controls and states
  - Depth control (changes only z, no reconstruction), views-used list and two-view warning, export button, stale state (export disabled unless "Export older result" is chosen), empty-result message.
  - Follow `.kiro/steering/design.md`: text at least 17px, icons at least 34px, short plain tooltips.
  - Validate: Playwright: load an example, move depth, export, check the downloaded file matches the displayed mesh; make an input stale and confirm export is blocked; empty intersection message.
  - _Requirements: R4.4, R9.2, R9.3, R12.3, R12.4_

- [x] 14. Blender development acceptance check
  - Script the check (`tools/blender-check.md` plus the Python snippet run through the Blender MCP): read the importer's enum identifiers from the installed Blender, import with `forward_axis = NEGATIVE_Z`, `up_axis = Y`, record the settings used.
  - Compare dimensions, the three axis directions and at least three landmark vertices with an independently computed expected list (stepped fixture; also the Blender head's exported mesh against its own model's bounds).
  - Save screenshots, measured values and settings to `docs/kiro-workflows/reconstruction-core/blender-check/`. Show the step only in views where the fixture exposes it (design §12).
  - This is a development check. The app has no connection to Blender or MCP.
  - _Requirements: R11.4, R13_

- [-] 15. MOVED: the README section to Spec 5 (`.kiro/specs/submission/`), the end-to-end runs to Spec 3 (`.kiro/specs/app/`). README, end-to-end run and wrap-up
  - README section "What happens without a top view": the slice picture of the ear strips, the six-shape chart, a plain explanation, and when the Rounded shapes switch helps or hurts, with the measured numbers. No other products named (R14).
  - A few purposeful Playwright runs: example, depth change, two-view warning, Rounded shapes switch, wireframe, export download, re-import of the downloaded OBJ.
  - Full test suite once, then one final review. Fix real findings only.
  - Update `docs/devpost/README.md` evidence table and `DEVLOG.md` with concrete Kiro usage for this spec (specs, hooks that fired, MCPs used, property tests, any failures).
  - _Requirements: R1 to R14 (final check)_

## Requirement coverage

| Requirement | Tasks |
|---|---|
| R1 No AI, no dev tools | 1, 5, 15 |
| R2 Convention | 2 |
| R3 Views and validation | 3, 12 |
| R4 Size and depth | 2, 4, 13 |
| R5 Visual hull | 5, 12 |
| R6 Fixtures | 5, 6, 12 |
| R7 Limits | 3, 8, 9, 10 |
| R8 Mesh | 9 |
| R9 OBJ | 10, 13 |
| R10 Rounded shapes switch | 7, 11, 12 |
| R11 Head history and Blender shapes | 6, 11, 12, 14 |
| R12 Preview | 6, 11, 12, 13 |
| R13 Blender check | 14 |
| R14 README | 15 |

## Spec split (2026-11-27)
Spec 1 had grown past the reconstruction core. Ramsi asked for separate specs, each run as a workflow with the orchestrator coordinating. Spec 1 now ends with task 14 (the Blender import check). Moved out: task 13 and the end-to-end runs to Spec 3 `app`; the README section (R14) and the wrap-up to Spec 5 `submission`. Specs: 1 `reconstruction-core`, 2 `image-input`, 3 `app`, 4 `shape-options`, 5 `submission`.

## Checkpoint C outcome (2026-11-27)
Ramsi decided: front, side and top are required on the normal path, front plus side stays available as an explicit two-view mode with a warning, and rounding stays as an off-by-default switch for rounded shapes. Evidence: `docs/kiro-workflows/reconstruction-core/checkpoint-c/`. Requirements R3, R5, R6, R10, R11, R12 and R14 were revised accordingly. Spec 2 may start once tasks 12 to 15 are done.

## How workflows will be used

Ramsi's preference is one workflow per spec with the orchestrator coordinating. When she asks, each task (or a short run of tasks) is launched as an implement-and-review workflow, and its coder notes, review and verdict are saved as described above. The workflow brief will name the task number, the files to read, the validation, and the checkpoint rule. Nothing is launched without her request.
