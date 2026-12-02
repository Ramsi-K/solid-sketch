# Checkpoint U fixes and final pass for the Spec 7 workspace layout (task 5, second pass)

Task 5 applies all eight items of Ramsi's checkpoint U feedback and does the final pass. The viewport toolbar is now a single icon row above the model. The drawing headers are compact and show instructions only while empty. Selecting a drawing opens and scrolls to its properties section. The status bar is derived from model staleness. The warning is a strip outside the viewport, the section numbers are gone, the tagline moved to the tool row, and the camera fit uses all eight corners of the model box. The first-pass blocker (Review checkpoint U ticked) is fixed: line 23 of `tasks.md` is `[ ]`. No file under `src/reconstruction`, `src/input`, `src/alignment`, `src/export`, `src/workers` or `.kiro/steering` changed. Recorded results: 376 unit tests, 41 e2e tests, typecheck, check:deps and check:kiro all pass.

Watch for: (1) the screenshot shows the selected Front section only as a header at the bottom edge of the properties panel, so the first view still hides its controls until a click (confirmed, non-blocking); (2) Front and Side previews are about 200 px wide while Top is 320 px, which only partly meets "give the space to the preview" (confirmed, non-blocking); (3) `requirements.md` R6.1 still says the warning appears "over the viewport" (confirmed, non-blocking); (4) the slot-head CSS rules are still split across several blocks (confirmed, non-blocking).

**Verdict**: APPROVED

## High-level view

The checkpoint U items are implemented as asked, and the coder's notes correctly record the one real deviation: the out-of-date warning moves out of the viewport, replacing R6.1 on Ramsi's instruction. The status bar no longer contradicts the disabled export, because the text now depends on the revision at which a message was set and not on message wording.

The screenshot matches the mockup 1 direction: light grey workspace, blue accents, a top bar, drawings on the left, a viewport of about 40.5% of the width (583 of 1440 px, above the 40% floor), a properties panel on the right and a status bar with stats. The remaining weak spots are density ones. The left column leaves empty space under the Top box while Front and Side previews stay small, and the selected section starts below the fold on first load.

Fixed decisions hold. Labels and accessible names are kept: the file input is still "Front image", the clear button is "Clear front", and camera buttons get `aria-label` equal to the old text. Angular and Rounded are kept. 17 px text and 34 px icons are kept, with 36 px and 44 px icon buttons. Steering and the size-rules test are untouched. No dependency was added.

<details>
<summary>Issues (4)</summary>

1. **Selected section below the fold on load** (confirmed, non-blocking): at 1440x900 the Front section shows only its header under the open Build section. Consider collapsing Build by default once a model exists, or revealing the selected section on first build.
2. **Uneven preview sizes** (confirmed, non-blocking): Front and Side previews stay small next to a 320 px Top preview, with blank space under the Top box. Rebalance the left grid or let Front and Side use the free height.
3. **R6.1 text out of date** (confirmed, non-blocking): `requirements.md` still says the warning appears over the viewport. Amend it to say a strip above the panels, per checkpoint U item 5.
4. **Unmerged slot-head CSS** (confirmed, non-blocking): `.slot-head h3` and `.sel-tag` are still set in several blocks in `src/ui/styles.css`, although the notes say they were merged. Consolidate.

</details>

<details>
<summary>Details</summary>

## Status bar derived from revision

`statusText` shows "Model out of date. Build model to update it." when the model is stale, no build runs, and the current message was set before the latest input change. Selecting a drawing bumps only a `reveal` counter and does not touch the revision, so selection never marks the model out of date. The new e2e test covers frame edit, disabled export, warning, status text and recovery after a rebuild. Not tested: a build-failed or cancelled message followed by a stale edit, which falls under the same rule and is replaced as well, so the failure text is not retained once inputs change (possible, low impact).

## Selected drawing reveal and keyboard use

`Section` takes a `reveal` prop that opens the section and scrolls it into view. Click always reveals; focus reveals only when the selection changes. Sections keep `aria-expanded`. The icon-only file button keeps the hidden input as its accessible name and shows a 4 px focus ring on `:focus-within`, switching to white on the selected blue header. The test asserts the toggle is open and in the viewport after clicking Side.

## Camera fit

`fitBoxDistance` projects all eight box corners onto the camera axes with an 8% margin. A property test covers random boxes, directions and aspects, and a second test shows it is closer than the old sphere fit. The coder reports all eight examples viewed uncropped. These tests are additive. They are not edits to existing tests, so the "only test edits" rule holds.

## Bundled and scope notes

Documentation (`docs/controls.md`, DEVLOG) is updated with the new locations and the Angular rename. The DEVLOG names only Kiro features actually used. The e2e run rewrote tracked screenshots, and the coder left them uncommitted, which is correct. No new feature, dependency, network font or icon appears in the diff.

</details>

<details>
<summary>File map</summary>

Full diff: `git diff 441534f HEAD`.

- `src/ui/Studio.tsx`: toolbar above the viewport, compact slot headers, derived status text, stale strip, reveal wiring
- `src/ui/Section.tsx`: `reveal` prop opens and scrolls
- `src/ui/viewControls.tsx`: icon-only camera buttons with aria-labels
- `src/ui/icons.tsx`: open and clear icons
- `src/ui/styles.css`: layout rules for the above
- `src/preview/cameraFit.ts`, `cameraFit.test.ts`: box-corner camera fit and property test
- `src/preview/MeshView.tsx`: uses the new fit
- `e2e/studio.spec.ts`: two new tests
- `docs/controls.md`, `DEVLOG.md`, `.kiro/specs/ui-layout/tasks.md`: docs and task state
- `docs/kiro-workflows/ui-layout/`: feedback, coder notes, screenshot

</details>
