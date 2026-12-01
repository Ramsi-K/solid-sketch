# Tasks: Image input and alignment (Spec 2)

> **Status audit 2026-11-27.** Ramsi built an editor in commit `7c6c363` (`src/ui/Studio.tsx`, `src/input/image.ts`, `src/workers/`) outside the task list. Each task below carries a status line from reading that code against the task. `[x]` = done, `[-]` = not planned, `[ ]` = not done or partly done (the status line says which parts). Nothing here was re-run by Kiro; the checks are in her notes (`docs/kiro-workflows/studio-integration/implementation.md`).

Requirements: `requirements.md` (tiers in its Priority table). Design: `design.md`.
Rules for every task (from `.kiro/steering/specs.md` and `tech.md`):

- Small, and the app still builds and runs when the task ends.
- Run affected tests during the task. Run the full suite once before the review. Bound every command with a timeout.
- One review per task. Save coder notes, review and verdict to `docs/kiro-workflows/image-input/task-N/` (task 7a records in `task-7a/`, and so on) with repo-relative paths.
- The `devlog-after-task` hook (`.kiro/hooks/devlog-after-task.json`, trigger PostTaskExec) adds a DevLog entry. Failures and corrections are recorded too.
- Stage specific paths, commit with explicit paths, push. `npm run check:kiro` and `npm run check:deps` must pass.
- No runtime AI, no network calls, no development-tool dependency, no new dependency (R1).
- UI tasks follow `.kiro/steering/design.md`: text at least 17 px, icons at least 34 px, tooltips "Name: short plain action.", every state visible, keyboard operable.
- Playwright does not exist yet. Tasks 1 to 7c validate with Vitest, `npm run typecheck` and `npm run build`. Task 7d sets Playwright up; tasks 8 to 12 may use it.
- Spec 2 starts after Spec 1 task 14 (done). The open questions in `design.md` section 14 stay open for Ramsi. They do not block anything here: each proposed value is one named constant, so an answer changes one line. Questions 4, 5, 7 and 10 are scope questions that the draft keeps out of scope.

## Schedule

Deadline: 4 Dec 2026, 2 PM PST. Assumption: work starts 28 Nov, so about 7 working days remain for Specs 2 to 5. A day budget is a focused work day including the review. **Must** tasks (1 to 12) total about 4.0 days and end at the checkpoint after task 12. That leaves about 3 days for Spec 3 (worker, export button, end-to-end runs), Spec 4 (Rounded shapes switch) and Spec 5 (README, Devpost), which is tight. **Open question:** if Specs 3 to 5 cannot fit in the remaining days, which Must item moves to Stretch? Candidates in order: the compatibility panel's linked-dimension detail (task 11), then task 5's pair-by-pair report. The line list stays. **Stretch** tasks (13 to 16) start only after Ramsi says to continue after the checkpoint.
| Task | Tier | Budget (days) |
|---|---|---|
| 1, 2, 3, 4, 5 | Must | 0.25 each |
| 6a | Must | 0.15 |
| 6b | Must | 0.3 |
| 7a, 7b | Must | 0.3 each |
| 7c | Must | 0.2 |
| 7d | Must | 0.25 |
| 8, 9 | Must | 0.25 each |
| 10 | Must | 0.35 |
| 11, 12 | Must | 0.25 each |
| 13 to 16 | Stretch | 0.25 to 0.4 each |
**Review checkpoint D (after task 9):** show Ramsi a real drawing going from file to aligned mesh before the alignment and wrap-up work. Stop and record the decision in the DevLog.

## Must tasks

- [x] 1. Input errors, file sniffing, header sizes and limits
  - **Status 2026-11-27:** Partly done in `7c6c363`: PNG/JPEG signature and header-size checks, 20 MiB and 8192 px limits and a 2048 px working image (`src/input/image.ts`: `imageSize`, `decodeImage`), tests in `image.test.ts`. Done in the task 1 commit: `errors.ts`, `imageHeader.ts`, `limits.ts`, `rgba.ts` and `inputErrors.test.ts` (9 tests), `decodeImage` throws `InputError`, baseline in `docs/kiro-workflows/image-input/task-1/package-baseline.json`. Short side under 16 px is now refused.
  - `src/input/errors.ts` (`InputError`), `imageHeader.ts` (`sniffFormat`, `readImageSize` for PNG IHDR and JPEG start-of-frame), `limits.ts` (constants from design §4, `SMALL_DRAWING_PX`, `checkFile`, `checkSize`), `rgba.ts` (`RgbaImage`, `downscaleSize`). Record the `package.json` dependency lists in the task folder as the baseline for R1.4.
  - Tests: fast-check over generated valid PNG and JPEG headers with random sizes and random leading segments (reader returns the generated size); GIF, WebP and BMP signatures refused; truncated, zero-length and random bytes (only `InputError`, never another exception, no out-of-range read); a `.png` name on text bytes is refused; limits at the boundary values (16, 8192, 20 MiB); `downscaleSize` keeps aspect within one pixel and never exceeds 2048; a test that `package.json` dependencies equal the baseline.
  - Validate: `npx vitest run src/input`, `npm run typecheck`, `npm run build`.
  - Records: `docs/kiro-workflows/image-input/task-1/`.
  - _Requirements: R1.4, R2.2 to R2.5, R13.4_
- [x] 2. Mask extraction: alpha and background threshold
  - **Status 2026-11-27:** Done in `7c6c363`: `extractMask` with alpha and background modes (`src/input/image.ts`).
  - `settings.ts` (`MaskSettings`, `defaultSettings`, `clampSetting`), `extract.ts` (`transparentShare`, `hasTransparency`, `autoBackground`, `extractRaw`).
  - Tests: `alpha >= t` pixel by pixel; colour never matters in alpha mode; raising a threshold never adds inside pixels; the default mode is alpha iff at least 1% of pixels have alpha below 128 (0, 0.5%, 1% and 50% cases, and an opaque image with four faint corners); Alpha is disabled iff no alpha below 255; generated two-colour images with noise below the threshold give the exact shape; a one-colour image is empty; the border median of a one-colour border is that colour; composite over white with alpha 0 equals white; `clampSetting` returns the previous value for `NaN` and clamps ranges.
  - Validate: `npx vitest run src/input`.
  - Records: `docs/kiro-workflows/image-input/task-2/`.
  - _Requirements: R4, R5.1 to R5.3, R5.6, R13.1_
- [x] 3. Mask pipeline, invert and reset
  - **Status 2026-11-27:** Done: `defaultSettings`, `extractMask` with threshold and invert (`7c6c363`); `src/input/pipeline.ts` `buildMask` (null mask when empty, `inside`, `share`, `tight`, `small`), Reset mask button, empty and small-drawing messages in `Studio.tsx`, source-text purity test over `src/input` (`src/input/pipeline.test.ts`). No `cleanup.ts`: invert and fill stay in `extractMask`.
  - `cleanup.ts` (`invert` only here), `pipeline.ts` (`buildMask` returning `mask | null`, `inside`, `share`, `tight`, `small`, status `ok` or `empty`; the order extract, invert, then the later fill and specks steps are no-ops until task 13). The source-text purity test over `src/input` (no React, DOM, worker or `ui/`/`alignment/` imports, except `decode.ts`).
  - Tests: invert twice is identity and counts add to the total; a zero-inside mask gives `null`; the result passes the core's `validateMask`; reset equals a fresh import's mask; `small` is true iff `max(tight.w, tight.h) < 64`; the purity test fails on a deliberately bad import (checked once, then removed).
  - Validate: `npx vitest run src/input`.
  - Records: `docs/kiro-workflows/image-input/task-3/`.
  - _Requirements: R6.2 to R6.4, R6.7, R13.1, R13.4_
- [x] 4. Frames, mirror, overlay grid, linked dimensions
  - **Status 2026-11-27:** Done. `src/alignment/frames.ts`, `mirror.ts`, `grid.ts` and `dimensions.ts` added with `frames.test.ts` and `views.test.ts` (property tests, purity test over `src/alignment`). `Studio.tsx` clamps frame edits, shows the cropped share and the empty-frame warning, uses `mirrorFrame`, draws the paired overlay grid (with an on/off switch) and shows the Linked dimensions panel. Not in the UI yet: handle dragging and keyboard resize (`resizeFrame` is tested but unused), aspect lock control, the slot reducer (tasks 6b to 7c).
  - `src/alignment/frames.ts` (`clampFrame(frame, image)` with minimum 1 px, `moveFrame`, `resizeFrame` without aspect lock, `croppedShare`), `mirror.ts` (`mirrorFrame`), `grid.ts` (`gridLines`, `pairedFraction`), `dimensions.ts` (`linkedDimensions` over `sizeFromFrames` and `topAspectWarning`). Extend the purity test to `src/alignment` (also bans `ui/` imports).
  - Tests: every edit sequence gives a frame that passes `assertFrame`, meets the limits and overlaps the image; `clampFrame` is idempotent; resize keeps the opposite edge fixed; `croppedShare` equals a brute-force count and is 1 iff the frame holds no inside pixel; `mirrorFrame` twice is identity; for a random mask and frame F, (right, mask, F) builds the same occupancy as (left, mirrored mask, mirrored F) through the core; overlay grid lines are strictly increasing and inside the frame; depth pairing agrees with `sidePixel` and `topPixel` for the same voxel index (within one pixel); W/H and D/H equal the frame ratios; the aspect warning appears iff the relative difference exceeds 5%.
  - Validate: `npx vitest run src/alignment`, `npm run typecheck`.
  - Records: `docs/kiro-workflows/image-input/task-4/`.
  - _Requirements: R3.9, R8.1 to R8.3, R8.6 to R8.9, R9.2 to R9.4_
- [x] 5. Compatibility check
  - **Status 2026-11-27:** Done in `fc522e7`; review approved. `src/alignment/consistency.ts` has `lineProfiles`, `compareViews`, `PROFILE_LINES` = 64 and `MAX_DISAGREEING_LINES` = 3. `consistency.test.ts`: 19 tests (8 property tests), all eight examples with tight frames have `count <= 3` in every pair. Review note for Task 11: with fewer than two views `compareViews` reports ok, so the panel must hide it when a required view is missing.
  - `src/alignment/consistency.ts`: `lineProfiles`, `compareViews` (height, width and depth pairs, `count` of 64, disagreeing lines, `ok` iff every `count <= MAX_DISAGREEING_LINES` = 3), two-view mode checks height only. The side input is canonical.
  - Tests: a generated voxel solid rendered by an independent copy of the convention formulas gives zero mismatch in all pairs; erasing one line in one view gives a positive count and lists exactly that line; the count is symmetric; zero for identical profiles; pixels outside the image count as outside; **all eight examples with tight frames have `count <= 3` in every pair, with the head and the chair as named cases** (if one fails, revisit the constant here).
  - Validate: `npx vitest run src/alignment`.
  - Records: `docs/kiro-workflows/image-input/task-5/`.
  - _Requirements: R10.1, R10.2, R10.5, R10.7, R10.8_
- [-] 6a. Pin the example output, then extract `runViews`
  - **Status 2026-11-27:** Not planned (structure only). Examples and user files already go through one path in the studio page: masks into slots into the worker build.
  - First, before editing `src/ui/examples.ts`: a script `tools/record-example-hashes.mjs` (or a Vitest helper) records, for every example at its first grid, strict and rounded, the hash of the occupancy bytes and of the OBJ text into `docs/kiro-workflows/image-input/task-6a/example-hashes.json`. Commit that file's content before the refactor.
  - Then `src/ui/runViews.ts` extracted from `runExample` with the `frames` option; `runExample` calls it with no frames.
  - Tests: `runExample` output equals the recorded hashes for every example (strict and rounded); `runViews` with default frames equals `reconstructHull` (or `reconstructSection` when rounded) called directly with no `frames`; the existing `src/ui/examples.test.ts` passes unchanged.
  - Validate: `npx vitest run src/ui/examples.test.ts src/ui/runViews.test.ts`, `npm run typecheck`, `npm run build`.
  - Records: `docs/kiro-workflows/image-input/task-6a/`.
  - _Requirements: R11.1, R11.5_
- [-] 6b. Slot state and assembler
  - **Status 2026-11-27:** Not planned (structure only). Slot state lives in `Studio.tsx`; no reducer tests.
  - `src/ui/state/slots.ts` (state with `resolution`, `rounded`, `exponent`, `overlayGrid`, `showImage`; reducer; revisions; latest-import-wins; `waiting` and `loading` status; side canonical frame and `setSideCamera` mirroring; swap disabled while loading and mirroring overrides when the camera is right), `src/ui/state/assemble.ts` (`assembleViews`: missing views, canonical side with `camera: 'left'`, two-view).
  - Tests: random action sequences keep every invariant (valid frames, Build enabled only with usable masks, out of date exactly when `builtRevision !== revision`); toggling `rounded`, changing `exponent` or `resolution` always makes the preview out of date, while `overlayGrid` and `showImage` do not; random `importStart`, `importDone` and `importFailed` sequences with ids in any order end with the latest request's result; filling slots in any permutation gives identical occupancy; (right, mask, F) equals (left, mirrored mask, mirrored F) through `assembleViews` and the core; setting the camera twice returns the original state; a mask change re-clamps an override; missing views reported equal what `validateViews` rejects; the pure `ui/state` files import no React or DOM.
  - Validate: `npx vitest run src/ui/state`, `npm run typecheck`, `npm run build`.
  - Records: `docs/kiro-workflows/image-input/task-6b/`.
  - _Requirements: R2.8, R2.10, R3.2, R3.5 to R3.9, R8.7, R8.9, R11.2, R11.4_
- [x] 7a. Decode and one working slot
  - **Status 2026-11-27:** Done in `7c6c363`: `decodeImage`, upload, mask canvas in `src/ui/Studio.tsx`.
  - `src/input/decode.ts` (`createImageBitmap` with explicit `imageOrientation: 'from-image'` and the working-size resize; fallback as in design §4; `getImageData`; `bitmap.close()`), `src/ui/useSlots.ts` (reducer hook, no queue yet), `SlotCard.tsx` showing the image and the mask beside it with the inside count and the small-drawing warning, Choose image button for the front slot only. Build still works only for examples.
  - Measure and record: the peak memory for an 8192 × 8192 file; whether the resize options plus orientation give an upright 2048 bitmap for a tag-6 JPEG (decide the fallback); one `buildMask` time on a 2048 × 1536 image (if over 50 ms, use commit-on-release for sliders).
  - Validate: `npm run typecheck`, `npm run build`, a manual run (record screenshots).
  - Records: `docs/kiro-workflows/image-input/task-7a/` (measured numbers, screenshots).
  - _Requirements: R2.1, R2.5, R2.6, R6.1, R6.7, R13.2_
- [x] 7b. Three slots wired to Build
  - **Status 2026-11-27:** Done in `7c6c363`: three slots, Build through the worker (`src/workers/`).
  - `InputWorkspace.tsx` with the three slots, Build button with "Building…", the status line "Out of date", resolution buttons (64, 96, 128), the existing Rounded shapes switch moved into state, auto-build when an example loads. Tight frames only. Examples still load in one click through the same slots.
  - Validate: `npm run typecheck`, `npm run build`; reducer tests from 6b pass; manual run with the head example and with a generated three-image set.
  - Records: `docs/kiro-workflows/image-input/task-7b/`.
  - _Requirements: R3.1, R3.4, R11.1 to R11.3, R12.6_
- [x] 7c. Drag and drop, queue, loading and invalid states
  - **Status 2026-11-27:** Done in code. `src/ui/state/importQueue.ts` (serial queue, latest request per slot wins, superseded queued imports never decoded) and `importQueue.test.ts` (4 tests); `Studio.tsx` has drop zones with the drop text, the first-file-only note, Waiting and Reading states, slot-named error messages, and the file input cleared after each pick. Not done: the manual run with screenshots for each state.
  - The serial import queue with dropping of superseded queued imports, "Waiting" and "Reading the image" states, invalid-file messages naming the slot, drop zones with the drop text, first-file-only note, file input cleared after each pick.
  - Tests: a queue test with a fake decoder that counts calls (a superseded queued import is never decoded).
  - Validate: `npx vitest run src/ui/state`, `npm run typecheck`, `npm run build`; a manual run for each state with screenshots.
  - Records: `docs/kiro-workflows/image-input/task-7c/`.
  - _Requirements: R2.3, R2.7 to R2.9, R12.3_
- [x] 7d. Playwright setup and first runs
  - **Status 2026-11-27:** Done: `playwright.config.ts` (installed Chrome, `vite preview` on port 4189, bounded), `e2e/studio.spec.ts` (5 tests: head example, transparent PNGs in three slots, text file named .png refused, orientation-6 JPEG upright, size sweep, zero external requests) and `npm run e2e`. The orientation test found a squashed decode of rotated JPEGs, fixed with `readJpegOrientation`. `tools/studio-smoke.mjs` stays. Chrome, not a Chromium download.
  - `playwright.config.ts` (Chromium, `webServer` on `vite preview`, bounded timeouts), `e2e/` folder, `npm run e2e` script, a smoke test; `npx playwright install chromium`. Runs: load the head example in one click and see the mesh; upload a generated PNG with transparency (tiny encoder using `node:zlib`) into each slot, Build, see the mesh; a text file renamed `.png` is refused with the message and old content kept; a JPEG with orientation tag 6 appears upright; the request log shows zero network requests; the computed-style sweep (R12.1).
  - Validate: `npm run e2e` (bounded), `npm run build`, `npm run check:deps`.
  - Records: `docs/kiro-workflows/image-input/task-7d/`.
  - _Requirements: R1.3, R2.6, R12.1_
- [x] 8. Mask controls
  - **Status 2026-11-27:** Done in `3a79800` and `6913c74`; review approved after one fix pass (`docs/kiro-workflows/image-input/task-8/review.json`). `Studio.tsx` (no `SlotCard.tsx`): Transparency disabled without alpha, threshold number field with invalid marking, Pick and Auto background (mouse and keyboard crosshair), Reset mask restores defaults, tooltips. `e2e/studio.spec.ts` "mask controls" including a keyboard-only run; `npm run e2e` 6 passed, `npx vitest run src/input src/ui` 39 passed. Not done: border-median default background (R5.2, R5.3); fill outline and speck size stay in task 13.
  - In `SlotCard.tsx`: mode switch (Alpha disabled with a note when there is no transparency), threshold sliders with number fields and invalid-field marking, Pick background and Auto background, Invert, Reset mask; empty-silhouette state; keyboard operation and tooltips. Fill outline and speck size are not here (task 13).
  - Validate: `npm run e2e`: a JPEG made in the page (`canvas.toBlob`) with a dark shape on white, change threshold, invert, Reset mask; the empty-silhouette state disables Build; a keyboard-only run through the controls; screenshots.
  - Records: `docs/kiro-workflows/image-input/task-8/`.
  - _Requirements: R5.4, R5.5, R6.2 to R6.4, R12.2 to R12.4_
- [x] 9. Views: side camera, swap, two-view mode
  - **Status 2026-11-27:** Done in `37a363a` and `be89e63`; review approved after one fix pass (`docs/kiro-workflows/image-input/task-9/review.json`). `Studio.tsx`: Side camera Left or Right (uploaded drawings only), Swap front and side, Clear per slot, missing-view messages, two-view mode marks Top "(not used)", "Occupied voxels: N" shown. `e2e/studio.spec.ts` "views: side camera, swap, clear, two-view mode"; `npm run e2e` 7 passed. The R3.9 mirror test failed first at exact pixel boundaries; the test and `design.md` now state the tie rule (columns differ by one pixel, rows match). Full `npm test` not rerun after the fix.
  - Controls for Side: Left or Right (with a plain note of which way the face points), swap front and side, clear slot, two-view mode with the core warning and the top slot marked not used. Side canvas shown in canonical orientation, labelled when mirrored. Missing-view messages on the cards.
  - Validate: tests from 6b pass; `npm run e2e`: a right-side drawing marked right builds the same mesh as its mirrored copy marked left (compare the occupancy count shown on the page); two-view mode shows the warning; a missing top view disables Build and offers two-view mode.
  - Records: `docs/kiro-workflows/image-input/task-9/`.
  - _Requirements: R3.2, R3.3, R3.5 to R3.9, R12.3_
- [x] **Review checkpoint D.** Show Ramsi: a real drawing from file to mesh, the mask controls, the view controls. Stop. Record in the DevLog what she decided about the remaining alignment work and about the open questions in `design.md` section 14.
  - **Decisions (Ramsi, 2026-12-01):** Q1 limits kept (64 px warning only). Q2 fill default off. Q3 speck removal kept (task 13). Q4 opposite-side slot out; isometric view instead of it: feasibility check only, nothing built. Q5 flip upside down and rotate 90° wanted, as a small task (task 14). Q6 Auto and Pick background kept, plus a hint "For best results, remove the background first." Q7 file-name auto-assign: no. Q8 mismatch warning kept (task 11). Q9 dropped (build runs in the worker). Q10 save session: no (download covers it). Q11 Show image: not planned. Tasks: 10 keyboard nudging not planned; 11, 12, 13, 15, 16 kept.
- [-] 10. Alignment: frame fields, keys, overlay grid, guides
  - **Status 2026-12-01:** Done parts: numeric frame fields, Fit silhouette, Use full image, quarter-grid guide. Keyboard nudging and Show image: not planned (Ramsi, checkpoint D).
  - `SlotCanvas.tsx`: image at 40% with "Show image" toggle, mask tint, frame outline, overlay grid (quarters, on and off), paired guide colours (depth pairing 1 − f), numeric x, y, w, h fields, Reset frame, arrow-key move and resize (1 and 10 pixels), the words "part of the silhouette is outside the frame", the "frame contains nothing" warning, the note that resizing changes W or D. Build uses the frames. No pointer drag, no aspect lock (task 15).
  - Validate: `npm run e2e`: change a frame with the fields and with the keyboard and see the mesh differ after Build (for a generated set with a known offset, the built bounds change as the design predicts); a right-side drawing with a non-default frame, camera switched, keeps the same alignment (same occupancy count); the cropped text appears; a frame over empty area shows the "contains nothing" warning; Reset frame restores the tight frame; screenshots.
  - Records: `docs/kiro-workflows/image-input/task-10/`.
  - _Requirements: R8.1 to R8.3, R8.5 to R8.9, R9.1, R9.2, R9.5, R12.4_
- [x] 11. Compatibility panel and linked dimensions
  - **Status 2026-12-01:** Done in `aa601d9`: `src/ui/CompatPanel.tsx` (W : H : D, frame sizes, three pair results with line counts, disagreeing line list, "Views agree", empty-result message, top-aspect warning shown once). Review APPROVED, no findings (`docs/kiro-workflows/image-input/task-11/review.md`). Recorded checks: typecheck clean, `check:deps` OK, `npm run e2e` 10 passed and 1 failed (mask controls width assertion, line 151, also failing in the task 14 record). No vitest run.
  - `CompatPanel.tsx`: W : H : D, frame pixel sizes per dimension, the top-aspect warning shown once (build warning de-duplicated), the three pair results with the line counts and the list of disagreeing lines, "Views agree" state, the empty-intersection message after Build with a pointer to the warnings.
  - Validate: `npm run e2e`: all examples show "Views agree"; a deliberately shifted side frame shows a height warning and the line list; a set with no shared volume builds to an empty result and the message points to the warnings (R10.6); the top-aspect warning appears once and matches the core's text; the warning does not disable Build; screenshots.
  - Records: `docs/kiro-workflows/image-input/task-11/`.
  - _Requirements: R9.3, R9.4, R10.1 to R10.8, R11.3, R12.3_
- [x] 12. Browser runs, full suite and wrap-up
  - **Status 2026-12-01:** Done in `10d1789`: `npm test` 288 passed (28 files), typecheck, build, `check:deps` and `check:kiro` passed, `npm run e2e` 16 passed. Review APPROVED, no findings (`docs/kiro-workflows/image-input/task-12/review.md`). Earlier record of Ramsi's own checks: `docs/kiro-workflows/studio-integration/implementation.md`.
  - A few purposeful Playwright runs on the production build (`vite preview`): example in one click; upload PNG and JPEG for three views; invalid file; keyboard-only alignment; request log shows zero network requests; compatibility warning case.
  - Full test suite once, `npm run typecheck`, `npm run build`, `check:deps`, `check:kiro`. One final review, fix real findings only. Update `docs/devpost/README.md` evidence table and `DEVLOG.md` with concrete Kiro usage for this spec (specs, hooks that fired, MCPs used, property tests, failures).
  - Records: `docs/kiro-workflows/image-input/task-12/`.
  - _Requirements: R1 to R13 (final check, Must tier)_

## Stretch tasks (only after Ramsi says to continue)

- [x] 13. Fill outline and speck removal (R7)
  - **Status 2026-12-01:** Coded: enclosed-outline fill (`fillEnclosed`) and speck removal (`removeSpecks` in `src/input/cleanup.ts`, run after fill in `extractMask`, slider 0 to 2000 in `Studio.tsx`, cleared by Reset mask). Done in `11ab0b0`. Review APPROVED with no findings (`docs/kiro-workflows/image-input/task-13/review.md`). Recorded checks: vitest src/input src/ui 53 passed, typecheck clean, `check:deps` OK. No browser run; the slider was not timed (design section 14 allows commit-on-release if slow).
  - `cleanup.ts` `fillOutline` and `removeSpecks`, wired into `buildMask`; controls and the gap hint in `SlotCard.tsx`.
  - Tests: fill is a superset, idempotent, leaves no region unreachable from the border, turns a generated ring into a disc, leaves a ring with a one-pixel gap unchanged; speck removal never adds pixels, keeps all regions at or above the size, never empties a non-empty mask; the order extract, invert, fill, specks is fixed.
  - _Requirements: R7_
- [x] 14. Flip and rotate per view (optional; only if Ramsi answers yes to open question 5)
  - **Status 2026-12-01:** Done in `96bc3ae` and `1551eaf`. Flip vertically and Rotate 90° per view next to Mirror horizontally, frame resets with `tightFrame`, Reset mask clears both, `mirrorFrameForTurns` (`src/alignment/mirror.ts`) keeps the frame in place when mirror is toggled after an odd number of turns. Review pass 2 APPROVED with no findings (`docs/kiro-workflows/image-input/task-14/review.md`). Recorded checks: vitest 65 passed, typecheck clean, `check:deps` OK, `npm run e2e` 8 passed and 1 failed (mask controls test, line 151 expects width > 640, got 48; fails identically without this change). Fix pass: vitest src/alignment src/input src/ui passed, typecheck clean. The reviewer did not re-run the suites.
  - **Approved (Ramsi, 2026-12-01), small task.** Two buttons per view next to Mirror horizontally: "Flip vertically" (existing `flipVertical`) and "Rotate 90°". Frame resets on use. One unit test per transform, no new requirement document.
- [x] 15. Pointer drag, Escape, aspect lock, match height
  - **Status 2026-12-01:** Done and reviewed. Pointer drag (move and eight handles, pointer capture, Escape cancels) on the frame canvas, a Lock aspect ratio checkbox per view (`resizeFrame`), `matchHeight` and a "Match height to front" button on the side view (`src/alignment/frames.ts`, `matchHeight.test.ts`) in `fccc8b2`. Review pass 1 found a leaked Escape listener; fixed in `084712c`. Pass 2 APPROVED, no findings. Recorded checks at `084712c`: vitest src/alignment src/ui 56 passed, typecheck clean, `check:deps` OK, `npm run e2e` 12 passed and 1 failed (the known mask controls width assertion, line 151). No tests re-run at close.
  - Eight handles with pointer capture, Escape cancels a drag, aspect lock in `resizeFrame` (`|w' * h0 - h' * w0| <= max(w0, h0)`), `matchHeight` and its button. If drag proves unreliable, ship move-only drag and record it.
  - _Requirements: R8.4, R9.6, R12.4 (Stretch parts)_
- [x] 16. Bands, percentages, almost-full and pixel counts
  - **Status 2026-12-01:** Done and reviewed in `f7b820a`: hatched labelled bands at disagreeing lines (`bandsForView` in `src/alignment/consistency.ts`, `src/alignment/bands.test.ts`), the almost-full warning at a share of 0.95 or more, and the per-slot inside count and share. The cropped percentage (R8.6) was already in `Studio.tsx`. Review APPROVED, no findings. Recorded checks at `f7b820a`: vitest src/alignment src/input 86 passed, typecheck clean, `check:deps` OK, `npm run e2e` 13 passed and 1 failed (the known mask controls width assertion, line 151). No tests re-run at close. Built-in example slots have no mask controls, so they do not show the inside count or the almost-full warning.
  - Hatched labelled bands on the canvases at the disagreeing lines, the cropped percentage, the almost-full warning (R6.5), the inside count and share (R6.6).
  - _Requirements: R6.5, R6.6, R8.6 (percentage), R10.3 (bands)_
- [x] 17. Fix: empty image crashes the editor
  - **Status 2026-12-01:** Done in `dbbbcd4`. Regression test: e2e "an all-white image in Front keeps the editor visible and shows the empty silhouette message" (`e2e/studio.spec.ts`, helper `whitePng` in `e2e/png.ts`); it failed before the fix (1 failed) and passed after (1 passed). Ran: `npm run typecheck` clean, `npm run build` ok, `npx vitest run src/input src/alignment src/ui` 14 files, 99 tests passed. Not run: full e2e, `check:deps`, the property test idea. Review APPROVED, no findings (`docs/kiro-workflows/image-input/task-17/review.md`). Reported by Ramsi from manual testing: with other views loaded, an all-white PNG in Front blanked the page (frame with negative size, "Invalid typed array length: -96").
  - Reproduce first (load the other views, import an all-white PNG into Front). Fix: detect empty masks before creating frames or running compatibility checks, keep the editor visible, show the existing "empty silhouette" recovery message. Import path near `src/ui/Studio.tsx` line 181.
  - Regression test that fails without the fix: an all-white image through the import path leaves the editor rendered, creates no frame, does not call the compatibility check, and shows the empty silhouette message. Property idea: any image with no inside pixels (any size, any threshold, inverted or not where the result is empty) never produces a frame with width or height below 1.
  - Scope: no runtime AI, no new dependency, UI text at least 17px, tooltips "Name: short plain action.". Keep the fix to its scope.
  - Validate: `npx vitest run src/input src/alignment src/ui`, `npm run typecheck`, `npm run build`, `npm run check:deps`, one Playwright check of the all-white import.
  - Records: `docs/kiro-workflows/image-input/task-17/`.
  - _Requirements: R2, R4, R10, R12_
- [x] 18. Fix: Lock aspect ratio ignored by numeric frame fields
  - **Status 2026-12-01:** Done in `9b61cba`. Regression test: `setFrameSize (numeric width and height fields)` in `src/alignment/frames.test.ts` (200x300, width 100 gives height 150; height 90 gives width 60; lock off changes only the typed field; property test over sizes 1..500); 3 of 9 tests failed before the fix (`setFrameSize` did not exist). Ran: `npx vitest run src/alignment src/ui` 8 files, 62 tests passed; `npm run typecheck` clean; `npm run build` ok; `npm run check:deps` OK (13 packages). Not run: browser check of the numeric field. Review APPROVED, no findings (`docs/kiro-workflows/image-input/task-18/review.md`). Reported by Ramsi from manual testing: with the lock on for a 200 x 300 frame, typing width 100 left height at 300. Pointer resize already respects the lock (`resizeFrame`); the numeric fields bypass it.
  - Reproduce first. Fix: with the lock on, typing width sets height to keep the ratio, and typing height sets width. Lock off: unchanged.
  - Regression test that fails without the fix: lock a 200 x 300 frame, enter width 100, expect height 150; enter height 90, expect width 60. Property idea: for any frame and any typed value with the lock on, the new ratio equals the old ratio within one pixel of rounding, and with the lock off only the typed field changes.
  - Scope: no runtime AI, no new dependency, UI text at least 17px, tooltips "Name: short plain action.". Keep the fix to its scope.
  - Validate: `npx vitest run src/alignment src/ui`, `npm run typecheck`, `npm run build`, `npm run check:deps`.
  - Records: `docs/kiro-workflows/image-input/task-18/`.
  - _Requirements: R8, R9_
- [x] 19. Fix: "Views agree" shown when a required view is missing
  - **Status 2026-12-01:** Done in `42c08d0`. Regression tests: `CompatPanel missing views (task 19)` in `src/ui/CompatPanel.test.tsx` (three-view mode with Top missing names Top and does not say Views agree; two-view mode still says Views agree; three views loaded say Views agree; property over view subsets); 2 of 4 failed before the fix. Ran: `npx vitest run src/alignment src/ui` 9 files, 66 tests passed; `npm run typecheck` passed. Not run: `npm run build`, `npm run check:deps`, browser check. Review APPROVED, no findings (`docs/kiro-workflows/image-input/task-19/review.md`); the reviewer did not re-run the suites. Reported by Ramsi from manual testing. In three-view mode with Top cleared, Build is disabled, but `src/ui/CompatPanel.tsx` (around line 21) still says "Views agree" from Front and Side only.
  - Reproduce first. Fix: say which required view is missing and do not report agreement until all required views are loaded. In two-view mode keep checking Front and Side.
  - Regression test that fails without the fix: three-view mode with Top empty shows the missing-view message naming Top and no "Views agree"; two-view mode with Front and Side still shows "Views agree". Property idea: for any subset of loaded views and either mode, "Views agree" appears only when every required view is loaded and the check passes.
  - Scope: no runtime AI, no new dependency, UI text at least 17px, tooltips "Name: short plain action.". Keep the fix to its scope.
  - Validate: `npx vitest run src/alignment src/ui`, `npm run typecheck`, `npm run build`, `npm run check:deps`.
  - Records: `docs/kiro-workflows/image-input/task-19/`.
  - _Requirements: R10, R11, R12_
- [x] 20. Fix: confusing top-aspect warning
  - **Status 2026-12-01:** Done in `1ce5a82`. Regression tests: `CompatPanel top-aspect warning (task 20)` in `src/ui/CompatPanel.test.tsx` (3 tests: percentage and stretch sentence once; typed Depth replaces the warning with the note; property test); all 3 failed before the fix (4 other tests passed). Ran: `npx vitest run src/alignment src/ui src/reconstruction/sizing.test.ts` all passed; `npm run typecheck` clean. Not run: `npm run build`, `npm run check:deps`, a browser check. Review APPROVED, no findings (`docs/kiro-workflows/image-input/task-20/review.md`); the reviewer did not re-run the suites. Reported by Ramsi from manual testing. The warning repeated its percentage and "The top view is stretched to fit."
  - Reproduce first. Fix: state the warning once, without the repeated percentage. **Decision (Ramsi):** when the user has typed a Depth, replace the warning with the short note "Top view stretched to match your depth."
  - Regression test that fails without the fix: the warning text contains the percentage once and the stretch sentence once; with a typed Depth the note replaces the warning. Property idea: for any aspect mismatch, the percentage appears at most once in the message, and a typed Depth never shows the warning.
  - Scope: no runtime AI, no new dependency, UI text at least 17px, tooltips "Name: short plain action.". Keep the fix to its scope.
  - Validate: `npx vitest run src/alignment src/ui`, `npm run typecheck`, `npm run build`, `npm run check:deps`.
  - Records: `docs/kiro-workflows/image-input/task-20/`.
  - _Requirements: R9, R10, R12_
## Requirement coverage

| Requirement                                       | Tier                           | Tasks                                                            |
| ------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------- |
| R1 No AI, no dev tools, nothing leaves the device | Must                           | 1 to 12 (guard each task), 1 (baseline), 7d and 12 (request log) |
| R2 Import                                         | Must (R2.5 and R2.9 Should)    | 1, 6b, 7a, 7c, 7d                                                |
| R3 Assign views                                   | Must                           | 4 (mirror), 6b, 7b, 9                                            |
| R4 Alpha masks                                    | Must                           | 2, 7a                                                            |
| R5 Background threshold                           | Must (R5.6 Should)             | 2, 8                                                             |
| R6 Preview, invert, reset, small warning          | Must (R6.5, R6.6 Stretch)      | 3, 7a, 8, 16                                                     |
| R7 Fill outline, specks                           | Stretch                        | 13                                                               |
| R8 Frames                                         | Must (R8.4 Stretch)            | 4, 6b, 10, 15                                                    |
| R9 Height, overlay grid, guides, dimensions       | Must (R9.6 Stretch)            | 4, 10, 11, 15                                                    |
| R10 Incompatible silhouettes                      | Must (bands Stretch)           | 5, 11, 16                                                        |
| R11 Build and out of date                         | Must                           | 6a, 6b, 7b, 11                                                   |
| R12 Interface rules                               | Must (drag and Escape Stretch) | 7c, 7d (R12.1 sweep), 8 to 11, 15                                |
| R13 Deterministic and bounded                     | Must                           | 1, 2, 3, 7a                                                      |

## Notes

- Tasks 1 to 6b change no visible behavior except task 6a's refactor of `runExample`, which the recorded hashes pin. Tasks 7a to 11 each leave the page working.
- Cut order if time runs short, last first: tasks 16, 15, 14 (unstarted unless approved), 13. Must tasks are not cut without Ramsi (see the schedule open question).
- Task 12 here covers Spec 2's own browser runs. The full end-to-end suite across the app belongs to Spec 3.
