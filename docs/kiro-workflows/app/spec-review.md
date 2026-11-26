**Review of Spec 3 `app` (requirements.md, design.md, tasks.md)**

I read all three Spec 3 files in full. I checked them against the code in `src/` and against the Spec 1 and Spec 2 drafts. I did not edit any file.

Spec 2 has no code yet. `src/workers`, `src/input`, `src/alignment`, `e2e/`, `playwright.config.ts` and `docs/kiro-workflows/image-input/task-6a/` do not exist. Every Spec 2 name the draft relies on is therefore checked against Spec 2's design text only.

## Findings

**1. HIGH. tasks.md task 4 vs task 5, and design.md §7.** Task 4 removes `builtRevision` and the `built` action from Spec 2's `slots.ts`. The page does not get the result reducer until task 5. After task 4, the Spec 2 Build handler still dispatches `built`, and "Out of date" has no source. That breaks the rule "each task leaves the app working". It also contradicts two Spec 2 statements:
- Spec 2 design §10 says "Spec 3 reuses the same flag for export blocking."
- Spec 2 R11.2 and its property test define out-of-date by `builtRevision`.

Fix: task 4 adds the pure `result.ts`, `exportPlan.ts`, `status.ts` and `file.ts` and leaves `slots.ts` alone. Task 5 removes `builtRevision` and `built` in the same commit that wires `useBuild`, and updates Spec 2's reducer tests there. Add a one-line "supersedes Spec 2 design §10 'reuses the same flag'" note in both specs. Alternatively keep `builtRevision` and set it from the accepted `done`. Choose one.

**2. HIGH. design.md §9, `exportFileName`, vs the §3 import rules.**
- §9 says the example id is "looked up in the list" in `examples.ts`. `src/export/file.ts` is declared DOM-free and may import only `reconstruction/`. `examples.ts` is in `ui/`. `structure.md` says `export` must not depend on `ui`, and the §3 purity test would reject the import.
- The regex `[a-z0-9-]+` in R8.2 is also weaker than "fixed list".

Fix: `exportFileName(exampleId: string | null, grid, older)` in `export/` checks only `/^[a-z0-9-]{1,24}$/` and otherwise returns `drawing`. The caller in `ui/` passes `EXAMPLES.find(...)?.id ?? null`. State where this lookup lives.

**3. MEDIUM. design.md §9 and §7 (`Displayed.exampleId`).** Nothing says when `exampleId` is non-null.
- A user can load an example and then edit a mask, a frame or the side camera, then Build.
- The file would still be named after the example, but it is no longer the example.
- Spec 2's `SlotsState` is only known from its design. I could not confirm whether it records an example id.

Fix: `exampleId` is non-null only if every slot is still the untouched example content at submit time. Otherwise it is null, giving `drawing`. Tie this to Spec 2's `SlotsState` field, naming it. Add a test with load, edit, build, then check the file name.

**4. MEDIUM. design.md §11 (`useBuild.build()`), tasks.md task 5.** `build()` must read the masks, frames, settings and `revision` from one `SlotsState` snapshot. Spec 2's `assembleViews(state)` returns the input but not the revision. Auto-build after `loadExample` is asynchronous. A stale closure could pair revision r with the masks of r+1, and the "fresh" or "stale" label would then be wrong, which can unblock export wrongly.

Fix: define `build(state: SlotsState)`, reading both from the same object. Add a test: load an example, edit a setting before the build effect runs, and the job revision equals the state it was built from.

**5. MEDIUM. requirements.md R2.3, tasks.md task 1 (hash check).** Spec 2 task 6a records hashes of the occupancy bytes and of the OBJ text.
- The worker never returns the occupancy (R2.2), so the occupancy hash cannot be checked through `runBuildJob`.
- The OBJ text hash depends on the `ObjMeta` (height, source note) used when it was recorded. Spec 3 introduces a new `objSourceNote`, so that hash will not match unless the meta is fixed.
- R2.3 also says "mesh byte for byte" and "hashes", which are two different checks.

Fix: the task 1 test runs `runPipeline` directly for the occupancy hash, and compares the mesh bytes plus `objParts(mesh, <same meta as task 6a>)` against the OBJ hash. Make Spec 2 task 6a record the exact `ObjMeta` it used. Reword R2.3 to say which hash is compared with what.

**6. MEDIUM. tasks.md task 8 size and the schedule.** Task 8 is nine Playwright runs, a table of about 28 downloads (8 strict, 3 rounded, 3 two-view, each at two depths), measurements, a full suite run, a review, README evidence and DEVLOG, all budgeted at 0.35 day. That is not "small ordered tasks". Tasks 4 to 8 are also serial after Spec 2 task 12.
- Spec 2 Must is about 4.0 days, starting 28 Nov (a Saturday) and ending around 2 Dec.
- Tasks 4 to 8 add about 1.3 days.
- Specs 4 and 5 (README, Devpost, demo, hosting) are left with under a day before 4 Dec 2 PM PST.

Fix:
- Split task 8 into 8a (runs 1 to 4, export table cut to 8 strict, 2 rounded, 2 two-view, depth changed on 2 of them), 8b (runs 5 to 7) and 8c (styles sweep, measurements, wrap-up).
- Start tasks 4 to 7 once Spec 2 task 7b (Build wired) is merged, not after task 12, if the file overlap in `App.tsx` allows it.
- Add a dated calendar and decide now which items move to Stretch.

**7. MEDIUM. requirements.md R14.3 and design.md §11 data attributes.** R14.3 says the file's bounds "equal the numbers the page shows". The data-attribute list (`data-triangles`, `data-vertices`, and so on) has no bounds, and no tolerance is stated. OBJ is written to six decimals, while the page holds float32.

Fix: add `data-bounds` (or a visible size line) to §11. State the rule: each coordinate of the parsed file equals the page value rounded to six decimals. Use the same rule as R8's property.

**8. MEDIUM. requirements.md R14.5 and tasks.md task 8 run 5.** A 50 ms poll cannot show that "no earlier example appears at any time", because it misses states between polls.

Fix: install a `MutationObserver` through `page.addInitScript` that records every `data-job` and label value in order. Assert that the recorded sequence of `data-job` values never decreases and ends at the last job. Name the "slowed worker" parameter explicitly as `?stageDelayMs`.

**9. MEDIUM. requirements.md R2.4 and design.md §19.** The head at 128 builds in "a few hundred milliseconds", so a main-thread build might pass or fail 250 ms depending on the machine. The test cannot prove the worker is what keeps the page responsive. "A dense example" is not defined.

Fix: run the responsiveness check on a generated checkerboard set at 128 that builds to a done mesh near the triangle cap. The set must not exceed the cap, because then the run ends in an error instead. Also run the same check against a main-thread control build and assert that it does exceed 250 ms, so the test discriminates.

**10. MEDIUM. Spec 1 task 13 (moved), requirements.md R10.2 and R14.6.** Spec 1 task 13 gave this spec "views-used list and two-view warning". Spec 3 requires the views-used list only inside the empty message (R10.2), and tests the two-view warning only in R14.6. No requirement says the viewer area always shows:
- views used
- Spec 1 warnings
- the shape label (strict hull vs assumed round section)

Product rules say the assumption must be labelled and kept separate.

Fix: add R-level requirement text: "WHEN a result is displayed, THE SYSTEM SHALL show the views used, the Spec 1 warnings and notes, and 'Strict hull' or 'Assumed round section'". Add a property idea: the text is derived from `summary` only.

**11. LOW. design.md §4 and §13, requirements.md R6 property.** `ErrorCode` lists five codes and "any core code". Sections 6 and 13 add `worker-unavailable` and `worker-crashed`, and R6's property says "code from a fixed list". Fix: add both to `ErrorCode` and make the list closed (core codes enumerated).

**12. LOW. design.md §4, unparseable request.** A request without a readable `jobId` is ignored, so the page waits in Building forever, with only Cancel as an exit. Fix: the worker replies `{type:'error', jobId: 0, code:'invalid-request'}`, and the client maps jobId 0 to the active job. Alternatively, say a watchdog is out of scope.

**13. LOW. design.md §7 `done` rule.** `done` is rejected if `displayed.revision < state.displayed.revision`, but the phase then stays `building`. Fix: say what happens, such as "set phase to idle and drop the result", or state that the case is unreachable because submit revisions never decrease and add an assertion.

**14. LOW. design.md §13, out-of-memory regex.** The regex `/allocation failed|Invalid typed array length|Out of memory/i` matches V8 wording only. Firefox words these differently (for example "allocation size overflow"). Fix: also accept `/allocation size overflow|out of memory/i`, and map any unlisted `RangeError` in stage 3 or 4 to `out-of-memory`. Note that a real tab OOM does not raise an error event, which R6.4 cannot cover.

**15. LOW. requirements.md R11.1 and design.md §7.** "At most three position buffers" is not exact. During the `done` reduction there can be four: the old displayed mesh, the old scaled mesh, the new displayed mesh and the new scaled mesh. Fix: say "at most four transiently, two at rest", or drop the bound. The numbers are small against 16 GB.

**16. LOW. design.md §9 `planExport` table.** The fresh row reports `older: blocked: stale`, which is the wrong reason. Fix: add `'fresh'` to `Blocked.reason` for the older plan when the result is fresh.

**17. LOW. requirements.md R7.3 and design.md §8.** `Number()` accepts `0x10`, `1e-1` and `Infinity`, and treats `""` as 0. The property says "finite number inside the range". Fix: state the accepted grammar, for example `/^\s*\d*\.?\d+\s*$/`, and list `0x10` in the hostile cases.

**18. LOW. tasks.md Stretch tasks 9 to 11.** They have no Validate line and no Records folder, and `specs.md` and the draft's own rule require both. Fix: add "Validate: …" and "Records: `docs/kiro-workflows/app/task-N/`" to each.

**19. LOW. tasks.md tasks 5 to 7.** Validation is manual with screenshots, although Playwright exists after Spec 2 task 7d. Fix: each UI task adds or extends one small `e2e/app/` smoke run (build state, depth, export) so the result is repeatable. Task 8 then only adds the table and the measurements.

**20. LOW. requirements.md R3.1 vs design.md §11.** R3.1 says "Step n of 4", while §11 shows "Starting the build" at stage 0. R3.2 "within one frame" cannot be tested. Glossary "Build" lists "count triangles" as a step, but the four stages do not. Fix: reword R3.1 to include stage 0, change R3.2 to "before the next render of the page", and align the glossary with the stage table.

**21. LOW. requirements.md R14.6 and R14.4.**
- "No download starts" needs a stated wait, for example `page.waitForEvent('download', {timeout: 1000})` expected to reject.
- "The exported file has no top" is not checkable from the mesh. Check the header source note, which says "front + side".
- Fix: state the checks in R14.6.

**22. LOW. tasks.md task 2 and design.md §5.** The claim that a progress message posted before synchronous work reaches the page immediately is an engine behavior. Fix: have task 2 record the measured delivery time of progress 2 while the worker is inside stage 2 on a heavy set. If it arrives only after the stage, the progress display is not "live" and R3 must be reworded.

**23. LOW. tsconfig.json include.** It covers `src`, `tools/**/*.ts` and `vite.config.ts`, not `e2e/`. The e2e files and `playwright.config.ts` are not type-checked. Fix: add an `e2e` entry to `include` in Spec 2 task 7d, or add a `tsconfig.e2e.json`. Name the owner.

**24. LOW. Priority table in requirements.md vs tasks.** R11.3 and R11.4 are tiered Should, but measurement steps sit inside Must tasks 5, 7 and 8. Fix: mark them "(Should)" in those tasks.

## Verified assumptions

- `src/workers/` does not exist, so no collision with existing files.
- `LIMITS` is `maxVoxels 2^24` and `maxTriangles 1,200,000` (`limits.ts`). `LimitError` carries `limit` and `requested`. `ReconstructionError` carries `code` and `field`.
- `buildMesh` returns the shared `EMPTY_MESH` when there are no faces, so the design's fresh zero-length arrays for transfer are correct.
- `buildMesh` checks the triangle cap before allocating, and the voxel cap is checked in the hull. The "caps checked first" claim is correct.
- `HullOptions.limits` exists, and its doc says never to forward it from a worker. The request without a `limits` field is correct.
- The depth premise holds. `reconstructSection` works in voxel index space and does not use `size.D`, so occupancy is independent of depth for the strict hull and the round section. Scaling z by `D/D0` equals `buildMesh` at the new D, because positions are centred on the origin.
- `MeshView` takes a `mesh` prop and rebuilds geometry from `mesh.positions` and `mesh.indices` with `useEffect` on `[mesh, size, mode]`, so the same-object link between the viewer and the export plan is workable.
- `objParts`, `parseObj`, `edgeReport` and `meshBounds` exist with the signatures the draft uses. `sanitizeComment` is applied inside `objHeader`. `ObjMeta` has `height` and `source`.
- `package.json` already has `@playwright/test` and `three`. The `check:deps` allowlist matches, so "no new dependencies" is feasible. `three/examples/jsm/loaders/OBJLoader.js` ships inside `three`.
- `vite.config.ts` has `base: './'` and two HTML inputs, so the worker-chunk and relative-path check in task 2 is a real risk and is correctly tested.
- The 4-stage split matches the actual call chain (`validateViews`, hull or section, `buildMesh`).
- The Spec 1 move notes (tasks 13 and 15) match what Spec 3 claims to own.
- Steering compliance:
  - EARS wording is used throughout.
  - R1.1 to R1.4 give an explicit no-AI and no-dev-tool requirement.
  - Every requirement R1 to R14 has a property-test idea.
  - Tooltips use the "Name: short plain action." form.
  - Records folders are `docs/kiro-workflows/app/task-N/`.

## Unverified or wrong assumptions

- **Spec 2 names and behaviour.** `SlotsState`, `revision`, `assembleViews`, the `built` action, the `loadExample` action, the `resolution` field and the `example-hashes.json` file are known only from Spec 2's design. No Spec 2 code exists. See findings 1, 3, 4 and 5.
- **"The worker's progress message reaches the page during synchronous work."** This is plausible and unmeasured (finding 22).
- **"`done` can be rejected on revision" (R5.3).** It is unreachable under the draft's own monotone counters, and the reducer behaviour in that case is unspecified (finding 13).
- **"Head at 128 is long enough to prove responsiveness."** Wrong or unproven (finding 9).
- **"Hashes recorded by Spec 2 6a apply unchanged to worker output."** Wrong as stated (finding 5).
- **"A user's out-of-memory shows as an error."** Browsers often kill the tab without an error event (finding 14).
- **"Playwright and `parseObj` runs for 8 + 3 + 3 cases fit in 0.35 day."** Unlikely (finding 6).

VERDICT: CHANGES_REQUESTED

---

## Findings addressed

Edited: `.kiro/specs/app/requirements.md`, `design.md`, `tasks.md`. Nothing else was touched. Spec 2's files are outside this pass, so every item that needs a Spec 2 edit is listed under "Actions for Spec 2's owner" below.

| # | Result | What changed or why left |
|---|---|---|
| 1 | Fixed | Chose "remove the flag, later". Tasks 1 to 4 leave `slots.ts` alone. Task 5 removes `builtRevision` and `built` in the same commit that wires `useBuild`, and updates Spec 2's tests there. The supersede note is in requirements Assumptions and design §7. The matching note in Spec 2 is an action for its owner. |
| 2 | Fixed | `exportFileName(exampleId: string \| null, grid, older)` in `export/` checks only `^[a-z0-9-]{1,24}$`, else `drawing`. The lookup in the fixed list happens in `ui/` (design §3, §7, §9, §14, §17; R8.2). |
| 3 | Fixed, with a different mechanism | The reviewer asked to name a Spec 2 `SlotsState` field. No Spec 2 code exists and its field is unknown, so Spec 3 uses only the revision counter: `exampleMark = { id, revision }` is recorded by the auto-build effect from the post-load state, and `exampleId` is non-null only if `state.revision` still equals it at submit. Tests: load, edit, build gives `drawing` (task 4, task 5, task 8a, R8 property). |
| 4 | Fixed | `build(state: SlotsState)` reads masks, frames, settings and revision from one snapshot (design §11, task 5). Test: edit before the build effect runs. |
| 5 | Fixed | R2.3 now names two checks. The occupancy hash is compared with `runPipeline` called directly. The OBJ hash is compared with `objParts(mesh, meta)` using the exact `ObjMeta` Spec 2 task 6a recorded (task 1). Spec 2 task 6a must record that `ObjMeta`; if it does not, the check is recorded as blocked. |
| 6 | Fixed, decision left open | Task 8 split into 8a, 8b, 8c with the cut table (12 downloads). Tasks 5 to 7 start after Spec 2 task 7b if the `App.tsx` edits do not overlap. A dated calendar is added. Items moved to Stretch now: R14.7, R3.4, R7.6, the (Should) measurements; two-view and failed-build browser runs become unit tests if short. Whether Ramsi accepts this stays open question 14. The calendar leaves Specs 4 and 5 under one day, and the tasks say so. |
| 7 | Fixed | `data-bounds` added (six numbers, `toFixed(6)`). One rule for R8 and R14.3: each parsed coordinate equals the page value rounded to six decimals. |
| 8 | Fixed | `MutationObserver` through `page.addInitScript`; the `data-job` sequence never decreases and ends at the last job. The parameter is named `?stageDelayMs=<ms>` (R14.5, design §12, task 8b). |
| 9 | Fixed | R2.4 and design §19: a checkerboard set at the largest resolution near and not over the triangle cap, plus a main-thread control that must exceed 250 ms (task 8b run 7). |
| 10 | Fixed | New R15: views used, Spec 1 warnings and notes, and "Strict hull" or "Assumed round section" shown for every displayed result, derived from `summary` only, with a property idea. Added `factsModel` (`ui/state/facts.ts`), design §11, tasks 4, 5, 8a, coverage tables, Must tier. |
| 11 | Fixed | `ERROR_CODES` is a closed list with `worker-unavailable`, `worker-crashed` and the enumerated core codes. A core code not in the list maps to `internal`, and a test fails if the core throws a code not in the list. R6 property updated. |
| 12 | Fixed | Unreadable `jobId` gives `invalid-request` with `jobId: 0`; the client maps it to the active job. A watchdog for a silently dead worker is stated as out of scope (design §4, §6, §13). |
| 13 | Fixed | Defensive branch: drop the result, set `phase` to `idle`, `console.error`. Stated as unreachable with a non-decreasing revision, with a property test and a direct unit test (design §7, task 4). |
| 14 | Fixed | Pattern widened (`allocation size overflow`, `out of memory`), and any other `RangeError` in stage 3 or 4 maps to `out-of-memory`. R6.4 states that a real tab OOM raises no event and is not covered. |
| 15 | Fixed | R11.1 and design §7: at most two position buffers at rest, four transiently during `done`. Test and property updated. |
| 16 | Fixed | `'fresh'` added to `Blocked.reason`; the fresh row of the table says "blocked: fresh (hidden)". |
| 17 | Fixed | Grammar `/^\s*(\d+\.?\d*\|\.\d+)\s*$/` in R7.3, design §8 and §14, task 3. `0x10`, `1e-1` and `Infinity` are in the hostile cases. |
| 18 | Fixed | Tasks 9 to 11 have Validate and Records lines. |
| 19 | Fixed | Tasks 5, 6 and 7 each add a small `e2e/app/*.smoke.spec.ts` run. Task 8 keeps the table, the cancel run and the measurements. |
| 20 | Fixed | R3.1 includes "Starting the build" at stage 0. R3.2 reads "in the next render of the page", conditional on the task 2 measurement. The glossary "Build" now lists the four stages. |
| 21 | Fixed | R14.4: `waitForEvent('download', { timeout: 1000 })` must reject. R14.6: the two-view check reads the header source note ("front + side", no "top"). |
| 22 | Fixed | Task 2 measures the delivery time of progress 2 during stage 2 on the near-cap checkerboard. If it is late, add a `setTimeout(0)` yield and re-measure, then reword R3.2 if still not live (design §5). |
| 23 | Fixed in this spec's text, owner outside it | Owner named: Spec 2 task 7d adds `e2e` and `playwright.config.ts` to `tsconfig.json` `include` (or a `tsconfig.e2e.json`). Spec 3 task 5 checks it and adds the entry if missing. |
| 24 | Fixed | R11.3 now names tasks 5 and 7 (it said 4 and 6). Measurement steps in tasks 5, 6, 7 and 8c are marked "(Should)". |

### Actions for Spec 2's owner (not done here, outside this pass)

1. Add a one-line note to Spec 2 design §10 and R11.2: "superseded by Spec 3 `app`: out of date is derived from the displayed result's revision; `builtRevision` and the `built` action are removed in Spec 3 task 5." (finding 1)
2. Spec 2 task 6a records the exact `ObjMeta` (height and source note) used for the OBJ-text hash. (finding 5)
3. Spec 2 task 7d adds `e2e` and `playwright.config.ts` to the type-checked set. (finding 23)

### Open questions still open (for Ramsi)

- Design §15 questions 1 to 14 are unchanged and unanswered. Question 14 (cut order and the calendar) now has a concrete proposal in `tasks.md`: R14.7, R3.4, R7.6 and the (Should) measurements are Stretch unless task 8c ends before 3 Dec noon.
- No new open question was added. Finding 3 did not need a user decision, because it is solved with the revision counter.

VERDICT after fixes: not re-reviewed. Needs one re-review before approval.
