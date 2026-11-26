# Review: Spec 4 `shape-options` (requirements.md, design.md, tasks.md)

I read all three files, then checked them against `src/reconstruction/{mesh,errors,limits,meshCheck,section,fixtures}.ts`, `src/export/obj.ts` and `src/preview/MeshView.tsx`. I also read the steering rules, the `app` and `image-input` drafts, `docs/ideas.md` and checkpoint-c.

## Verified assumptions
- `Mesh` has `positions`, `indices`, `vertexCount` and `triangleCount`. `ReconstructionError(code, msg, field)`, `assertPositiveFinite`, `Dims`, `Size`, `edgeReport`, `signedVolume`, `minTriangleArea` and `meshBounds` all exist as the design uses them.
- `objHeader` writes a fixed `s off` line and `sanitizeComment` exists. The single optional `smooth` field is a small edit, and the unsmoothed bytes can stay identical.
- `section.ts` runs `reconstructHull` first and keeps only voxels the hull kept, so the subset claim in R2.4 is true. The default exponent and `invalid-exponent` below 1 match the design. The checkpoint-c numbers (head 15% → 3.7%, torso 16.8% → 5.7%, "about a fifth" of crate and chair) are in `README.md`.
- `buildMesh` shares vertices at lattice corners and splits them at edge and corner touches. The core is closed under index-only smoothing, so `edgeReport` stays equal.
- `Compare.tsx`, `compare-main.tsx`, `limits.ts` (1.2M triangle cap) and `check-deps.mjs` exist. The `app` draft has stage 3 "Building the surface", `planExport`, `scaleDepth` and `ERROR_CODES`, as the design says.
- The scope you gave is respected. The Rounded switch is recorded as existing. C1 and C2 are labelled "Open question" and not scheduled. GLB is Stretch. R1 has the no-AI, no-network, no-dev-tool and no-new-dependency requirement. Every requirement has a property-test idea. Every task names validation and a `docs/kiro-workflows/shape-options/task-N/` folder.

## Unverified or wrong assumptions
- **Mirror symmetry:** (h) assumes smoothing is mirror-symmetric. `mesh.ts` lines 248-249 split every quad along a fixed diagonal, `(q0,q2)`, so the neighbour graph is not mirror-symmetric. See finding 3.
- **256 MB budget:** the design assumes it can be hit. The triangle cap prevents that. See finding 5.
- **Float tolerance:** "1e-6 voxel" is not achievable with Float32 storage at the 128 grid. See finding 4.
- **Hash file:** the design relies on `docs/kiro-workflows/image-input/task-6a/example-hashes.json`. It does not exist yet. Only `spec-review.md` is in that folder.
- **Occupancy generators:** the design says to "reuse Spec 1's occupancy generators". They are private to `mesh.test.ts` (`occArb`) and `limits.test.ts`, and `fixtures.ts` has masks only. There is no `e2e/` folder or Playwright config yet. That is Spec 2 task 7d, so it is a dependency.
- **Normals cost:** "30 to 60 ms at the cap" is unmeasured, though the design marks it as measured later.

## Findings

1. **HIGH. requirements.md R7.1, R3.4, R7.2; design.md §4 "Why a per-axis clamp", §8.** The shift-limit claims contradict each other and the real geometry.
   - The clamp is 0.4 voxel per axis, so a vertex can move up to 0.4·√3 ≈ 0.69 voxel.
   - The R7.1 tooltip says "Moves the surface less than half a voxel". The surface line says "moved up to 0.4 voxel". Design §4 itself says "one voxel at most, in the diagonal".
   - R3.4 asks for the limit "in model units", but with a stretched depth the three axes differ.
   - "Moved up to <x>" does not say whether x is the limit or the measured maximum.
   - After Spec 3 depth scaling, z moves by 0.4·ratio default voxels.
   - **Fix:** define one quantity, "largest vertex move: X voxel", computed as the maximum Euclidean displacement from `smoothMesh` (or fixed as `0.4·√3 = 0.7`). Put it in `BuildSummary.smoothing.maxMoveVoxels`. Change the tooltip to "Smoothing: soften the stair steps. Moves the surface under 1 voxel." Drop the model-unit requirement, or state it for the Y axis only. Say that depth scaling is applied afterwards and that the line describes the pre-scale mesh.

2. **MEDIUM. design.md §4, R4.6, R4.10, R4.7.** The requirements are defined by test outcomes and can be rewritten by the coder.
   - R4.6 says the volume bound is "replaced by a measured one if a generator finds a counterexample". The 3% figure is "proposed, measured in task 1".
   - Test (j) says a counterexample "lowers the shift limit", which changes the headline 0.4 value, the tooltip and the label.
   - The first-order bound `surface area × max displacement` is vacuous. For a 10-voxel cube it allows about 24% of the volume, so it tests nothing.
   - The R4.7 "flat region" rule says "edge steps" without a unit.
   - **Fix:** before approval, run a throwaway measurement and write fixed numbers. Use "|ΔV|/V ≤ X% at Medium on the eight examples, and ≤ Y% on generated blobs of at least 6³ voxels". State the unit for (g) and R4.7 as graph hops, or as voxels. Write "minimum triangle area > 0" as a requirement, with a named fallback rule (for example "if it fails, SHALL clamp to 0.3"). Do not leave it as a post-hoc edit.

3. **MEDIUM. R4 property (h), design §4 step 4.** The mirror-symmetry property (1e-5 voxel) will fail.
   - `buildMesh` splits each quad along a fixed diagonal. A uniform average over triangle edges counts one diagonal per quad. The filter is therefore biased along the diagonal direction, and a mirrored shape does not smooth to the mirrored result.
   - The same bias gives visibly direction-dependent smoothing.
   - **Fix:** choose one of three options and say which.
     - Weight neighbours so that diagonals are excluded. Detect them as edges whose two triangles are coplanar and share a quad.
     - Drop (h) and replace it with a symmetry test over axis-aligned symmetric shapes using a measured tolerance.
     - Accept the bias and record it.
   - Make the choice in task 1.

4. **MEDIUM. design.md §12 "Float32"; R4 (d), (h).** The tolerances are below float32 resolution.
   - At the 128 grid a voxel is about 0.0078 model units. A float32 ulp at coordinate 0.5 is about 6e-8, which is about 7.6e-6 voxel.
   - So "the clamp checked within 1e-6 voxel" and "mirror within 1e-5 voxel" are about 1 ulp or less, and they will flake.
   - §4 "Determinism" also says float32 rounding "happens only on store". The two working buffers are `Float32Array`, so it rounds on every step.
   - **Fix:** state the tolerance as `2 × ulp32(|coordinate|) + 1e-9`. Say that rounding happens on every step. Or use `Float64Array` working buffers and round once at the end, which costs about 14 MB more at the cap.

5. **MEDIUM. R6.7, R10.1, R10.2, design §9, §11, tasks 1 and 3.** The smoothing budget machinery is dead code.
   - The triangle cap is 1,200,000. The neighbour list is at most 6T × 4 B ≈ 29 MB. Three position buffers at V ≈ 600k are about 22 MB. The total is under about 60 MB, so a 256 MB budget can never trip.
   - That makes `estimateSmoothBytes`, `assertSmoothBudget`, the `smoothing-too-large` code, the "counting allocator" test, the "over a lowered budget throws before allocation" test and design question 10 unreachable scope for a 4 Dec deadline.
   - **Fix:** delete R6.7, R10.1, R10.2, the `smoothing-too-large` code and question 10. Replace them with one sentence: "smoothing memory is bounded by the Spec 1 triangle cap; task 1 records the measured peak at the cap". Keep only the `RangeError` to `out-of-memory` mapping that Spec 3 already has.

6. **MEDIUM. R4 and R7, design §4 (Taubin λ=0.5, μ=-0.53, clamp 0.4).** No acceptance criterion shows the four levels are distinguishable or that the result looks smooth.
   - Steps are 1 voxel high and the clamp is 0.4. After about 5 passes most step vertices sit at the clamp, so Medium (5) and Strong (10) probably look the same.
   - The residual step is still about 0.2 voxel and faceted, and smooth normals will show that faceting.
   - Task 5 only says "check the level values by eye", after the UI is built.
   - **Fix:** put a measurement in task 1 and make it a gate. Record the fraction of vertices at the clamp, and the step height before and after, on the head and the crate at each level, with screenshots. State a rule such as "Medium and Strong differ by at least N% in clamped-vertex fraction, otherwise collapse to Off, Light and Strong (or Off and On)". Decide the level set at Checkpoint F, not after task 4.

7. **MEDIUM. R6.1 vs design §8 and tasks.md task 6; design §5.** The main-thread rule is contradicted.
   - R6.1 says smoothing SHALL NOT run on the main thread. Task 6 and §8 call `smoothMesh` directly on the main thread in Compare.
   - `computeVertexNormals` also runs on the page on every mesh or depth change, at an unmeasured cost, and smoothing a 1.2M-triangle result on the main thread would freeze the page.
   - **Fix:** scope R6.1 to "the main app page". In R7.5, limit Compare to examples at their first grid, or run `smoothMesh` in the worker. Put the normals timing in task 2's pass criteria: if it is over 50 ms at the cap, normals move to the worker or use the analytic depth scaling, decided in task 2, not left as a fallback.

8. **MEDIUM. requirements.md Priority table; tasks.md Schedule and cut order; design §17 Q9.** The tier and cut lists conflict.
   - The Must row lists R7 and R11, but R7.5 is "Should" and R11.3 depends on the Compare page, which is Stretch task 6.
   - Must lists R10, but tasks.md says R10.3 and R10.4 are "Should" and cut first.
   - There are three different cut orders: tasks.md ("measurements, then Surface line, then On/Off; tasks 1 to 4 are not cut"), design Q9 ("Compare, GLB, measurement, On/Off") and the tasks table.
   - **Fix:** split the table by requirement item (R7.1-4, R7.6 Must; R7.5, R11.3 Stretch; R10.3, R10.4 Should). Keep one cut order in one place (tasks.md), and have design Q9 reference it.

9. **MEDIUM. tasks.md Start conditions, task 1; design §9, §3.** A worktree merge risk is not handled.
   - Task 1 adds `invalid-smoothing` and `invalid-mesh` as `ReconstructionError` codes in `src/reconstruction/`. The Spec 3 test fails when a code thrown there is not in `ERROR_CODES`. Task 3 is where they are added.
   - If Spec 3 task 1 merges first, the full suite fails after task 1's merge, and the "run full suite once before review" step is red.
   - **Fix:** add a step to task 1: "if `src/workers/protocol.ts` exists, add the two codes in this task; otherwise reuse `invalid-number` and `invalid-integer` and add the new codes in task 3." Pick one.

10. **MEDIUM. tasks.md Schedule, task 4, task 5, Checkpoint F; requirements C1 and C2.** The schedule is likely infeasible, and the candidates question is asked too late.
    - Must is estimated at 0.65 day, including about 100 properties, a Playwright run and a full-suite review. Task 4 (reducer, `facts.ts`, a component, `App.tsx`, `MeshView` and Playwright) is budgeted at 0.15 day. Task 5 bundles a 13-download Playwright table, rounded tests, measurements, Blender screenshots, a full suite and a review into 0.1 day.
    - Task 5 edits `docs/devpost/README.md`, which Spec 5 owns.
    - Checkpoint F is 3 Dec. C1 and C2 cost 0.4 to 0.5 day each and Spec 5 needs the last day, so neither can be built after Checkpoint F.
    - **Fix:** ask the C1 / C2 / neither question now. Add an explicit line that choosing either drops GLB, the Compare page and the measurements. Move the Devpost README edit to Spec 5. Split task 4 into 4a (state, `surfaceLine`, strings) and 4b (component, App, Playwright). Move the table-driven Playwright run in task 5 down to three levels × two examples.

11. **LOW. design §8, tasks 2 and 4, §13.** Test hooks are referenced but no task creates them.
    - Task 4's Playwright check uses `data-shading="smooth"` and §13 uses `data-smoothing`. No task adds either attribute, and Spec 3's list of data attributes has neither.
    - The `MeshView` effect depends on `[mesh, size, mode]`. `shading` must be added or a shading change will not rebuild the geometry.
    - **Fix:** add both attributes to task 4's list and name the dependency array change in task 2.

12. **LOW. R3.2, task 3.** Spec 4 depends on `example-hashes.json`, which does not exist yet. Spec 3 added a "blocked" fallback for this. **Fix:** add the same fallback here, or compare against hashes computed in the test from `buildMesh` directly.

13. **LOW. requirements R2, design §2, §17 Q2.** The Rounded switch handling has loose ends.
    - You have told us to record the switch as existing, so Q2 is no longer open. R2 states "exponent 2" while Spec 2 keeps `setExponent` in state.
    - R2.3 and R2.5 use the label "Assumed round section" and also "assumed round section". The code constant is lowercase.
    - R2.6 is a documentation item, not a testable "SHALL".
    - **Fix:** close Q2. State that the exponent is fixed at 2 in the UI and that the state field is unused. Pin the label string to `ASSUMED_ROUND_LABEL` with a capitalised display form. Move R2.6 to a note.

14. **LOW. R9.7, R10.3, R10.4, R2.6.** These are process steps phrased as system requirements. R10.4 misuses WHERE, which is for optional features. **Fix:** move them to task notes or rewrite as a testable behaviour ("Strong SHALL finish within 3 s at the cap on the reference machine").

15. **LOW. R3.3 vs design §4 step 1.** R3.3 says smoothing "returns a new mesh". The design returns the same object for 0 passes or an empty mesh. **Fix:** change R3.3 to "returns a mesh and never mutates its input".

16. **LOW. Task 1 property tests.** Occupancy generators do not exist in shared form. **Fix:** task 1 creates `src/reconstruction/occupancyArb.ts` (or similar) with blobs, boxes, thin sheets and checkerboards, instead of "reuse Spec 1's generators".

17. **LOW. R9, design §7.** GLB units are "meters" while the OBJ header says "no physical unit", so a model one unit tall arrives as 1 m. **Fix:** state this in one sentence in the GLB help text, or make both files say the same.

18. **LOW. design §6, R6.3.** Changing the level forces a full rebuild and an "Out of date" step for a cheap post-process, because the worker drops the occupancy. This is acceptable for the schedule. **Fix:** record it as a known cost and keep the Build button label obvious for the judge flow. A later optimisation would cache the unsmoothed mesh.

19. **LOW. design §15 and requirements C1 and C2.** The candidates are framed as open questions, as you asked. Design §15 already gives function signatures and algorithm detail (the chamfer distance transform, the "open at the top" rule) for options that are not chosen. The C2 thickness rule is ambiguous: a 6-neighbour chamfer distance is not "thickness in voxels". **Fix:** shorten §15 to one paragraph each, and leave the algorithm for the follow-up pass if she chooses one.

20. **LOW. design.md §8, requirements R7.1.** The tooltips do not all follow the "Name: short plain action." rule. "Medium: 5 passes." is a fact, not an action, and the Smoothing tooltip is two sentences. **Fix:** "Medium: smooth with 5 passes." and "Smoothing: soften stair steps."

VERDICT: CHANGES_REQUESTED

---

## Findings addressed

One fix pass over `requirements.md`, `design.md` and `tasks.md`. Nothing was run; no code changed.

1. **Shift limit (fixed).** One figure, "largest move", fixed at `MAX_MOVE_VOXELS = 0.7` (0.4 × √3, rounded up), stored as `BuildSummary.smoothing.maxMoveVoxels`. Tooltip help line "Moves the surface under 1 voxel."; surface line "largest move 0.7 voxel". The model-unit requirement is dropped. Depth scaling is stated as applied afterwards, and the line describes the pre-scale mesh (R3.4, R7.1, R7.2, design §4, §6, §8).
2. **Fixed numbers and fallback (fixed, with a limit).** R4.6 now has fixed numbers: 3% at Medium on the eight examples, 5% at each level on generated blobs of at least 6³ voxels. The vacuous first-order bound is removed. R4.10 makes positive volume and non-zero triangle area a requirement with a named fallback (shift limit 0.3, largest move 0.6). R4.7 and property (g) use graph hops. I did not run the throwaway measurement before approval, because this pass writes only specs. Task 1 now runs it as a gate first, with the coder barred from changing the percentages.
3. **Mirror symmetry (fixed).** Chose option 1: the neighbour list uses axis-aligned edges only, so the quad diagonals are excluded (R4.2, design §4 step 3). Task 1 first checks that `buildMesh` makes only unit quads. If it does not, property (h) is replaced by a symmetry test over symmetric boxes, with the reason recorded.
4. **Float tolerance (fixed).** Working buffers are `Float64Array`, rounded to float32 once at the end. Tolerance is `2 × ulp32(|coordinate|) + 1e-9` (new R4.12, design §4 and §12).
5. **Budget machinery (fixed).** Removed `estimateSmoothBytes`, `assertSmoothBudget`, `smoothing-too-large`, the counting-allocator and over-budget tests, old R6.7 budget text, old R10.1 and R10.2, and design question 10. R10.1 is now the one-sentence bound by the triangle cap; task 1 records the measured peak. R6.7 is now only the `RangeError` to out-of-memory mapping.
6. **Levels distinguishable (fixed).** New R4.13 and a level gate in task 1 before any UI work: clamped-vertex fraction and step height on head and crate at each level, with screenshots. Rule: if Medium and Strong differ by under 10 percentage points, use Off, Light, Strong; if Light and Strong also differ by under 10 points, use Off and On. Decided in task 1, not at Checkpoint F. The residual faceting is noted in the help-text wording ("softens").
7. **Main-thread rule (fixed).** R6.1 is scoped to the main app page. Compare is limited to built-in examples at the 64 grid (R7.5, task 6, design §8). Normals: depth change uses analytic scaling (`scaleNormalsZ`, decided now). Task 2 has a pass criterion of 50 ms at the cap for `computeVertexNormals`; if over, normals move to the worker, decided in task 2.
8. **Tiers and cut order (fixed).** The Priority table is split by requirement item (R7.1 to R7.4 and R7.6 Must; R7.5 and R11.3 Stretch; R10.2 Should). One cut order lives in `tasks.md` Schedule; design Q9 points to it.
9. **`ERROR_CODES` merge risk (fixed).** Rule picked in task 1's first step and design §9: if `src/workers/protocol.ts` exists, task 1 adds the two codes; otherwise task 3 (or whichever spec merges second) adds them. Only two codes remain, since `smoothing-too-large` is gone. Note: the reviewer offered reusing `invalid-number` and `invalid-integer` instead. I did not, to avoid changing the thrown codes between tasks.
10. **Schedule (partly fixed; one question stays open).** The C1 / C2 / neither question is now asked before task 4a, with the explicit line that choosing either drops GLB, Compare and the measurements. Task 4 is split into 4a and 4b. Task 5 table is three levels × two examples. The Devpost README edit moved out to Spec 5 (task 5 leaves an evidence list in its records). Budgets raised: Must is about 0.85 day. **Open question:** C1, C2 or neither stays with Ramsi.
11. **Test hooks (fixed).** Task 2 adds `data-shading` and the `shading` dependency in the `MeshView` effect. Task 4b adds `data-smoothing`. Design §8 and §13 name them.
12. **Hash file (fixed).** R3.2, task 3 and design §13 compare against hashes computed in the test from `buildMesh`, and compare against `example-hashes.json` when it exists, reporting "blocked" until then.
13. **Rounded switch (fixed).** Q2 closed. The exponent is fixed at 2 in the interface; `exponent` and `setExponent` stay unused. One label constant, `ASSUMED_ROUND_LABEL`, with the capitalised display form. R2.6 moved to a note.
14. **Process steps as requirements (fixed).** R9.7 and R2.6 became notes. Old R10.3 and R10.4 became R10.2: "Strong SHALL finish within 3 s at the cap on the reference machine", with the lowering of passes as a task note.
15. **R3.3 (fixed).** "Returns a mesh and never mutates its input."
16. **Occupancy generators (fixed).** Task 1 creates `src/reconstruction/occupancyArb.ts`; design §3 and §13 say so.
17. **GLB units (fixed).** The OBJ header says "no physical unit"; the GLB help text and `extras` say "Read as meters: a model 1 unit tall is 1 m tall." (R9.1, design §7).
18. **Full rebuild cost (recorded).** Added as a known cost in design §6. No change to behavior; a cached unsmoothed mesh is a later optimisation.
19. **Candidates (fixed).** Design §15 shortened to one paragraph each, with no algorithms. C2's thickness measure is explicitly left to the follow-up pass.
20. **Tooltips (fixed).** "Smoothing: soften stair steps." and "Medium: smooth with 5 passes." A task 4a test checks every tooltip against the "Name: short plain action." form.

**Open questions left open:** C1 / C2 / neither (now to be asked before task 4a); levels as buttons or a slider; default Off or On at Light; shift limit 0.4 or 0.5; edge protection; `-smooth` file name; GLB versus Compare; confirm the cut order.
