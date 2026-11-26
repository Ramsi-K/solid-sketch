# Review: Spec 2 `image-input` (requirements.md, design.md, tasks.md)

I read all three files, `src/reconstruction/{views,mask,hull,section,sizing,convention}.ts`, `src/ui/{examples,useExample}.ts`, `tools/check-deps.mjs`, `package.json`, the steering files and the Spec 1 task list.

## Findings

1. **HIGH. Frame coordinate space for the side view is undefined. Files: design.md §7 (`frameOverride`), §8 (side canvas drawn in canonical orientation), §10 (`assembleViews`); requirements.md R3.2, R8.1, R8.7.**
   - The core samples `frames.side` against the canonical (already mirrored) mask. `validateViews` calls `toCanonicalSide`, and `hull.ts` and `section.ts` use `tightFrame(views.side)`.
   - The design stores `frameOverride` per slot and builds masks from the source image. It never says whether the stored side frame is in source-image or canonical coordinates.
   - It also never says what happens to an override when the user flips Left/Right. A frame at x=10 in a 200-px image becomes x=200-10-w after mirroring.
   - If the override stays in source space and is passed straight to the core, a right-side drawing with a non-default frame is silently misaligned. The R3.2 test only covers default frames.
   - **Fix:** state this rule in design §7/§8: "Side `frameOverride` is stored in canonical coordinates. `setSideCamera` mirrors the override with `x' = width - (x + w)` and mirrors the mask. The side canvas, the numeric fields and the compatibility check all use canonical coordinates." Add a requirement (R3.9 or R8.8): "WHEN the user changes the side camera, THE SYSTEM SHALL keep the same physical alignment (mirror the frame)". Add a property test: for a random mask and frame, (right, frame F) builds the same occupancy as (left, mirrored mask, mirrored F).

2. **HIGH. Scope and schedule are not credible for the 4 Dec 2026 2 PM PST deadline. Files: all three; tasks.md Notes.**
   - Spec 1 Checkpoint C was on 27 Nov, so about one week is left.
   - This spec has 13 requirements and 12 tasks. Specs 3 (worker, export button, end-to-end runs), 4 (Rounded shapes switch, shape options) and 5 (README, Devpost) still follow. The MVP's OBJ export button sits in Spec 3.
   - Many items go beyond the stated scope of import, masks with preview and invert/reset, view assignment, alignment with grid and guides, and incompatible silhouettes:
     - R7 fill outline and speck removal.
     - R8.4 aspect lock.
     - Escape cancelling a drag.
     - Eight resize handles.
     - The almost-full warning (R6.5).
     - The 20 MiB, 8192 and 16-px limits plus the import queue.
     - The R6.6 pixel counts.
     - Hatched, labelled bands.
   - The cut order lists only speck removal, drag handles and bands. Fill outline and aspect lock stay in.
   - Neither tasks.md nor design.md has a date or time estimate. Neither names a "must ship by" line.
   - **Fix:** do three things.
     - Add a "Must / Should / Stretch" column to the coverage table. Must: R1 to R6, R8.1 to R8.3, R8.5, R9, R10, R11, R12.1 to R12.4. Stretch: R7 (both parts), R8.4, R8.6, Escape-cancel, R6.5, R6.6, handle drag.
     - Move the stretch items to tasks after the last must task.
     - Give each task a day budget that fits the remaining week with Specs 3 to 5.

3. **HIGH. Task 7 is not small. Files: tasks.md task 7; design.md §4, §11.**
   - It bundles `decode.ts`, `useSlots`, the import queue, request ids, drop zones, three slot states, the mask preview, automatic mode choice, the Build button, the out-of-date status, auto-build for examples, and a Playwright run with a custom PNG encoder and a network log. That breaks the steering rule "tasks are small, ordered, each leaves the app working".
   - **Fix:** split it into:
     - 7a: `decode.ts` plus a workspace showing one slot's image and mask, with Build still on examples.
     - 7b: three slots wired to Build, plus the out-of-date flag.
     - 7c: drag and drop plus the loading and invalid states.
     - 7d: the Playwright setup and runs.
   - Task 6 also mixes a pure reducer with the `runExample` refactor. Split it the same way.

4. **MEDIUM. Playwright is relied on but not set up. Files: tasks.md tasks 6, 7, 8, 9, 10, 11, 12; design.md §17.**
   - `@playwright/test` is in `package.json`, but I found no `playwright.config.*`, no e2e folder, and no existing Playwright test (grep over `src/` and `tools/`). It is only mentioned in docs.
   - Task 6 already asks for "Playwright screenshot of `/`". Nothing says who installs browsers, configures `webServer` (dev versus `vite preview`), or which command runs it.
   - There is also no `npm run` script for it.
   - **Fix:** add a task before 6, or fold it into 7d: `playwright.config.ts` with `webServer: vite preview`, one smoke test, an `npm run e2e` script bounded by a timeout, and `npx playwright install chromium`. Alternatively, move all Playwright validation to one task and use Vitest-only validation until then.

5. **MEDIUM. The pure `alignment/` folder depends on `ui/` and `input/`, which contradicts structure.md. Files: design.md §3, §7, §10; tasks.md task 6.**
   - `alignment/slots.ts` uses `ExampleId`, which is defined in `src/ui/examples.ts`. `slots.ts` also holds `RgbaImage` and `MaskSettings` from `input/`.
   - structure.md says dependencies point inward and `ui` imports the others, not the reverse.
   - Task 6 also tests `runViews.ts` (in `ui/`) from `src/alignment`.
   - **Fix:** do four things.
     - Make `ExampleId` a plain `string` in the slot type, or move the type to `reconstruction/` or `input/`.
     - Declare explicitly that `alignment` may import `input`, and `input` may not import `alignment`.
     - Move `slots.ts` and `assemble.ts` to `src/ui/state/`, or keep them in `alignment/` with no `ui` imports.
     - Extend the source-text purity test (task 3) to ban imports from `../ui`.

6. **MEDIUM. Guide-line pairing for depth is wrong or ambiguous. Files: requirements.md R9.2; design.md §8 "Grid and guides" versus §9.**
   - R9.2 says "lines at the same fraction in views that share a dimension".
   - The canonical side maps `u → -Z` (`revIndex`). The top maps `v → +Z` (`fwdIndex`). So a side column at fraction f matches a top row at fraction 1-f.
   - §9 handles this correctly with "`side.cols` reversed". §8 says "side-column against top-row lines" with the same fractions. The two sections disagree, and the §8 reading gives wrong guides.
   - **Fix:** change R9.2 and §8 to: "for depth, side column at fraction f is paired with top row at fraction 1-f (same colour)". Add a property test that guide pairing agrees with `sidePixel` and `topPixel` for the same k.

7. **MEDIUM. Changing the Rounded switch, exponent or `grid` does not clearly mark the preview out of date. Files: requirements.md R11.2; design.md §7, §10, §11, §14 Q9.**
   - R11.2 lists slot content, mask setting, side camera, frame, two-view and "grid". The design uses "grid" for two things: the voxel resolution (`state.grid: number`) and the alignment overlay (R9.5, "Grid on/off").
   - The Rounded switch is "passed through" but is not in `SlotsState`. A toggle therefore will not bump `revision`, and the preview can show a stale mesh with no flag.
   - R11.1 says "the chosen grid" without saying which grids are offered for user images. Today's grids are 64, 96 and 128 for Blender examples and 8 for steps and cube.
   - **Fix:** rename them "resolution" and "overlay grid" throughout. Put `rounded` and `exponent` in `SlotsState` and in the R11.2 list. Say the resolution options for user images are 64, 96 and 128, with 64 the default.

8. **MEDIUM. Open questions block the spec but are baked into binding requirements. Files: design.md §14; requirements.md "(proposed)" values; tasks.md header.**
   - tasks.md says "Spec 2 starts after … the open questions in design.md §14 are answered". Eleven are open.
   - Several change scope: Q3 (cut speck removal), Q4 (opposite-side slot), Q5 (flip and rotate), Q7 (filename hints), Q10 (save session).
   - Requirements R2, R6.5, R7 and R10.3 state the proposed values as SHALL.
   - **Fix:** either record the answers before approval, or label them decided in the requirements. Cut Q4, Q5 (unless it costs under 2 hours), Q7 and Q10 as out of scope now. Q5 flip/rotate is probably the most useful, because real drawings of top views are often rotated.

9. **MEDIUM. The user's request for a small-image limit or warning is not in the requirements. Files: design.md §14 Q1; requirements.md R2.4.**
   - Original request message 4: "we can easily set lower limit or at least give user warning" for small pixel-size drawings.
   - R2.4 only rejects a short side under 16 px. Q1 says a "mild warning below about 64 px silhouette height" is proposed but "not written into the requirements yet".
   - **Fix:** add a requirement: "WHEN a mask's tight frame is shorter than 64 pixels (or its long side), THE SYSTEM SHALL show a warning that the result will be coarse. The mask stays usable." Add a property-test idea for it. The compat panel already shows frame sizes.

10. **MEDIUM. Import queue contradicts "latest request wins" and the memory claim. Files: design.md §4; requirements.md R2.7, R2.8, R13.2; tasks.md task 6 test.**
    - Imports run one at a time through a promise queue. A superseded import still decodes (up to 256 MiB transient) before the reducer discards it.
    - The task 6 test "random completion orders of overlapping imports" cannot happen with a serial queue. It is only meaningful as a reducer-level test.
    - A queued import has no defined loading state. R2.7 says "while being decoded".
    - The claim that 8192² × 4 bytes "stays under the 512 MiB budget in `limits.ts`" is not verified. `PEAK_BUDGET_BYTES` is the voxel/mesh budget. A canvas draw plus `getImageData` adds a second buffer.
    - **Fix:** do two things.
      - Drop superseded queued imports before they start, and say the slot shows "Waiting" while queued.
      - Use `createImageBitmap(blob, {resizeWidth, resizeHeight, resizeQuality:'high', imageOrientation:'from-image'})` so the full-size bitmap is never held. Or measure peak memory for an 8192² image and record the number.
    - Also set `imageOrientation` explicitly for R2.6, because the design relies on a default.

11. **MEDIUM. Frame minimum size needs the default frame, but `clampFrame` does not receive it. Files: requirements.md R8.2; design.md §8 `clampFrame(frame, image)`.**
    - R8.2 says width and height are at least "8 pixels, or the default frame's size if smaller". Design §8 uses `minW = min(8, default size)` but the signature has no default frame or mask.
    - The default frame changes with the mask settings (R8.7).
    - R8.2 only requires overlap with the image, not with the silhouette. A frame placed over empty image area builds an empty intersection with no specific warning.
    - **Fix:** use `clampFrame(frame, image, tight)`, or simplify to a fixed minimum of 1 pixel. Re-clamp the stored override when the mask changes. Add a rule: "WHEN a frame contains no inside pixel, THE SYSTEM SHALL warn and mark it (crop share 100%)". R8.6 gives only a share. State explicitly that 100% means the view contributes nothing.

12. **MEDIUM. The default mode rule for images with partial transparency is fragile. Files: requirements.md R4.1, R4.3, R5.1; design.md §5, §15.**
    - A single pixel with alpha < 255 selects alpha mode. A PNG with opaque white paper and anti-aliased or rounded transparent corners becomes "almost full" (the §15 edge case).
    - A JPEG downscaled through a canvas never has alpha, so that case is fine. A PNG downscaled through a canvas can gain a few semi-transparent edge pixels.
    - **Fix:** change R4.1 to "alpha mode by default when at least 1% of pixels (or a stated count) have alpha below 128. Otherwise background mode. The user can still switch." Update R4.3's disabling rule to match, or keep disabling only when no pixel has alpha < 255.

13. **MEDIUM. The compatibility check can fire false positives and its 5% threshold is coarse. Files: requirements.md R10.1 to R10.3; design.md §9.**
    - It uses 64 lines, so one disagreeing line is 1.6% and 3 lines is 4.7%. The threshold has a granularity problem. A thin feature (a mug handle row) can flip several lines.
    - The `share` denominator (lines where at least one view is non-empty) excludes empty lines. A pair with only 4 non-empty lines gets a huge share from one line.
    - The design states "the three equations it checks are exactly those under which a non-empty hull can exist". That is not verified. It is a necessary condition for a non-empty hull, and the doc admits it is not sufficient.
    - **Fix:**
      - Define the threshold in lines (for example `> 3 lines`) and state the denominator is always 64, or use the union count and also require at least 2 disagreeing lines.
      - Reword the claim to "necessary, not sufficient".
      - Add a test on the head example and the chair that the share is under the threshold, so the shipped examples never warn.

14. **MEDIUM. R11.5 and the task 6 test are weak. Files: requirements.md R11.5; design.md §10; tasks.md task 6.**
    - `runExample` is changed to delegate to `runViews`. A test comparing `runViews` with `runExample` compares the same code to itself.
    - The real risk is the pre-refactor behaviour of `src/ui/examples.ts` and `examples.test.ts`.
    - **Fix:** compare against `reconstructHull` called directly with no frames, and against a pre-refactor hash of the OBJ or occupancy for each example. Record those hashes in task 6 before changing `runExample`.

15. **LOW. Requirement wording and testability gaps.**
    - R7.2: "leave the result as the flood allows" is vague. Say: "output the flood result unchanged and show the hint".
    - R8.4: "within one pixel of rounding" is ambiguous. State `|w' * h - h' * w| <= max(w, h)`, or `round(h * w0 / h0) = w'`.
    - R12.1 (17 px, 34 px) has no test. Add a Playwright computed-style check for every `button, input, label` (font-size at least 17 px, svg icon at least 34 px).
    - R1's property test (stubbing `fetch` and friends) is nearly vacuous for pure code. State that the Playwright request log is the real check.
    - R2.2: add that the sniff must accept a JPEG whose first segment is not APP0, and reject GIF, WebP and BMP.
    - R9.4 repeats the core's top-aspect warning, which also appears in the build result's `warnings`. Say the panel shows it once (de-duplicate).

16. **LOW. The tight-frame and "common height" model is only half explained. Files: design.md §8; requirements.md R9.1.**
    - R9.1 says front and side heights are the same physical H. The user can change a frame's width to move W (`W = H · front.w / front.h`). That rescales the model's proportions, not just the alignment. The design does not say so.
    - The brief asked for alignment of "common height". Nothing helps the user link the front and side heights, such as a "match heights" action that sets the side frame's y/h to the front's feature lines.
    - **Fix:** add a sentence that resizing a frame changes W or D. Optionally add a "Match side height to front" button that copies the vertical fraction (cheap, pure, and the most direct meaning of the user's "common height").

17. **LOW. Spec hygiene.**
    - Requirements R1.4 says "SHALL NOT add a dependency that `check:deps` rejects". That is correct, but the allowlist is closed. Say "no new dependency" so it is testable.
    - The coverage table omits R12 and R13 for tasks 8 to 11. R5.1 to R5.3 are in task 2, which is fine, but R10.6 is listed only in task 11, whose validation does not exercise an empty intersection after Build.
    - The tasks reference a "`devlog-after-task` hook". I did not verify it exists under `.kiro/hooks`. Confirm the name.
    - Task 6's records folder and the others are named correctly (`docs/kiro-workflows/image-input/task-N/`). Task 12 says it updates `docs/devpost/README.md` and DEVLOG, which is fine.

## Verified Assumptions
- Spec 1 tasks 1 to 14 are marked done, so the stated prerequisite is met.
- The core accepts `frames?: Partial<Record<ViewName, Frame>>` in `HullOptions`. `SectionOptions` extends it, and `reconstructSection` calls `reconstructHull(views, options)`, so frames flow through (design §10).
- `sizeFromFrames`, `topAspectWarning` (5% tolerance, the quoted text), `assertFrame`, `tightFrame`, `mirrorHorizontal`, `flipVertical` and `toCanonicalSide` exist with the signatures the design uses.
- `validateMask` rejects an empty mask, and `validateViews` rejects missing front, side or top (unless `twoViewMode`). R3.5 and R3.6 can mirror it.
- View conventions match steering. The left-side view has the face on the image left, and the top's image top is the back (-Z). The `side.cols` reversed against `top.rows` rule in §9 is correct.
- `check:deps` uses a closed allowlist. No new dependency is feasible without editing it.
- `examples.ts` currently builds with `reconstructHull` or `reconstructSection` and no frames. The proposed `runViews` extraction is feasible.
- EARS form, a no-AI/no-dev-tool requirement (R1), a property-test idea per requirement, and records folders per task are present.
- The Spec 1 `useExample` hook exists and has the failure and retry behaviour the design relies on.

## Unverified / Wrong Assumptions
- **Wrong or unspecified:** side `frameOverride` space under the right camera (finding 1).
- **Wrong:** the §8 depth guides at "the same fraction" (finding 6). The §9 rule disagrees.
- **Unverified:** that `createImageBitmap(blob)` applies EXIF orientation by default in the target browsers (finding 10).
- **Unverified:** that an 8192² decode "fits under the 512 MiB budget". That budget is for voxels and mesh.
- **Unverified:** that the main thread stays interactive when a slider drags over a 3 M pixel image with fill outline and specks. `buildMask` allocates several n-sized buffers per change, and no measurement is given. Add a debounce or `requestAnimationFrame` throttle, or measure it.
- **Unverified:** that Playwright is configured (finding 4).
- **Unverified:** the `devlog-after-task` hook.
- **Unverified:** that the head and chair examples show "Views agree" at a 5% line threshold. Task 11's Playwright check will find out late. Test it in task 5.

VERDICT: CHANGES_REQUESTED

---

# Findings addressed

Fix pass on `requirements.md`, `design.md` and `tasks.md` in `.kiro/specs/image-input/`. The review text above is unchanged.

1. **Side frame space (HIGH): fixed.** Design §7 now states that the side mask and side `frameOverride` are stored in canonical coordinates, that `setSideCamera` rebuilds the mask with the mirror and replaces the override with `mirrorFrame` (`x' = width - (x + w)`), and that `assembleViews` passes `camera: 'left'` so the core does not mirror twice. New R3.9 and R8.9. Property tests are in R3.9, task 4 and task 6b (right plus F equals left plus mirrored mask plus mirrored F; camera twice is identity). Swap also mirrors overrides when the camera is right (§8).
2. **Scope and schedule (HIGH): fixed, with one open question.** Requirements have a Priority table (Must, Should, Stretch). Stretch: R6.5, R6.6, R7, R8.4, R9.6, handle drag and Escape, hatched bands, and the cropped percentage. Stretch items moved to tasks 13 to 16 after the last Must task. `tasks.md` has a Schedule section with a day budget per task (Must about 4.0 days, assuming work starts 28 Nov). Left open: which Must item moves to Stretch if Specs 3 to 5 do not fit in the remaining 3 days. I did not decide it, and it is recorded as an "Open question" in tasks.md. I kept Fill outline and speck removal in Stretch as the review listed R7 there, so the cut order now covers them.
3. **Task 7 too big (HIGH): fixed.** Split into 6a (pin hashes, extract `runViews`), 6b (reducer and assembler), 7a (decode and one slot), 7b (three slots wired to Build and out of date), 7c (drag and drop, queue, states), 7d (Playwright setup and runs).
4. **Playwright not set up (MEDIUM): fixed.** Task 7d creates `playwright.config.ts` (Chromium, `webServer` on `vite preview`), `e2e/`, `npm run e2e` and a smoke test, and records `npx playwright install chromium`. Tasks 1 to 7c use Vitest, typecheck and build only. Design §17 describes the setup and notes that none exists today.
5. **`alignment/` depending on `ui/` (MEDIUM): fixed.** `slots.ts` and `assemble.ts` moved to `src/ui/state/`. `exampleId` is a plain `string`. Design §3 states the import rules (`input` imports `reconstruction` only; `alignment` may import `input`; `input` never imports `alignment`; `alignment` never imports `ui`). The purity test (tasks 3 and 4) bans `ui/` imports. `runViews` is tested from `src/ui/`.
6. **Depth guide pairing (MEDIUM): fixed.** R9.2 and design §8 now pair the side column at f with the top row at 1 - f. New `pairedFraction` in `grid.ts`, so canvases and the compatibility check share one definition. The property test compares it with `sidePixel` and `topPixel` (R9 test idea, task 4).
7. **Rounded, exponent, resolution not marking out of date (MEDIUM): fixed.** "Resolution" (voxel size) and "overlay grid" (guide drawing) are separate terms everywhere. `rounded` and `exponent` are in `SlotsState`, and R11.2 lists them with the resolution. The overlay grid and Show image do not bump `revision`. User-image resolutions are 64, 96 and 128, default 64. Tests in task 6b.
8. **Open questions block the spec (MEDIUM): partly fixed, the rest stays open.** The questions are Ramsi's to answer, so they stay open. Changes: each proposed value is one named constant; tasks no longer wait for the answers; questions 4, 5, 7 and 10 are labelled "Open question:" and kept out of scope; requirements say "(proposed, open question N)". Q5 (flip and rotate) is an optional Stretch task 14, started only if she says yes (about 2 hours).
9. **Small-image warning missing (MEDIUM): fixed.** New R6.7: warn when the longer side of the tight frame is below 64 px, mask stays usable, Build stays enabled. `buildMask` returns `small`. Property-test idea added. Whether it should ever refuse a drawing stays an "Open question" (Q1).
10. **Import queue, memory and orientation (MEDIUM): fixed, with two measurements deferred to task 7a.** Superseded queued imports are dropped before decoding, and a "Waiting" state exists (R2.7, R2.8, design §4). The ordering test is now reducer-level plus a queue test with a counting fake decoder. Decode uses `createImageBitmap` with explicit `imageOrientation: 'from-image'` and resize options. The "under the 512 MiB budget" claim is removed (that budget is for voxels and mesh). Whether resize plus orientation behaves correctly and the 8192² peak memory are unverified, so task 7a measures both and records a fallback. Also added: the slider throttle and the 50 ms measurement (from the Unverified list).
11. **Frame minimum and empty frames (MEDIUM): fixed.** `clampFrame(frame, image)` uses a fixed minimum of 1 px (the simpler option in the finding). Overrides are re-clamped when the mask changes (R8.7). New R8.8: a frame with no inside pixel (share 100%) shows "this view contributes nothing", and Build stays enabled.
12. **Alpha mode default (MEDIUM): fixed.** R4.1 and design §5: alpha mode by default when at least 1% of pixels have alpha below 128, using an integer comparison. Alpha stays disabled only when no pixel has alpha below 255 (R4.3). Test cases include an opaque image with faint corners.
13. **Compatibility threshold (MEDIUM): fixed, value still open.** The threshold is in lines: more than 3 of 64, denominator always 64. The "exactly those" claim is reworded to "necessary, not sufficient". New R10.8 and a task 5 test that all eight examples (head and chair named) have at most 3 disagreeing lines. A mug-handle case can still warn, which design §9 accepts. The threshold value stays an "Open question" (Q8).
14. **R11.5 test was circular (MEDIUM): fixed.** Task 6a records OBJ and occupancy hashes of the current code before touching `examples.ts`. The test compares the refactored `runExample` with those hashes and `runViews` with the core called directly without frames.
15. **Wording and testability (LOW): fixed.** R7.2 now says "output the flood result unchanged". R8.4 uses `|w' * h0 - h' * w0| <= max(w0, h0)`. R12.1 has a Playwright computed-style sweep (task 7d). R1's weak stub test is relabelled as weak, and the Playwright request log is named as the real check. R2.2 accepts a JPEG whose first segment is not APP0 and refuses GIF, WebP and BMP. R9.4 shows the aspect warning once (design §8). Correction to the review's suggestion: the core's warnings are plain strings with no code, so de-duplication matches the exact string from `topAspectWarning`.
16. **Common height model (LOW): fixed.** R9.1 and design §8 state that resizing a frame changes W or D. "Match side height to front" is added as Stretch R9.6 with a pure `matchHeight` function (task 15).
17. **Spec hygiene (LOW): fixed.** R1.4 now reads "no new dependency", with a test against a baseline of `package.json` recorded in task 1. The coverage table has tier and task columns and includes R12 and R13. R10.6 has a Playwright run in task 11 (empty intersection after Build). The `devlog-after-task` hook is verified to exist at `.kiro/hooks/devlog-after-task.json` (trigger PostTaskExec).

**Unverified items from the review:** the head and chair "Views agree" check moved to task 5. The 3 M pixel slider measurement and the decode checks moved to task 7a. Playwright and the hook are covered above.

## Open questions still open (for Ramsi)
- Design §14 Q1 to Q11, with the draft's proposed values in named constants. Scope questions Q4 (opposite-side slot), Q5 (flip and rotate, optional task 14), Q7 (file name hints) and Q10 (saving a session) are out of scope until she answers.
- Q1 addition: should the small-drawing warning (64 px) ever refuse a drawing?
- Schedule (tasks.md): which Must item moves to Stretch if Specs 3 to 5 do not fit in the remaining days.
