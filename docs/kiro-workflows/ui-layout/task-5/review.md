# Checkpoint U fixes and final pass for the Spec 7 layout (task 5)

Task 5 applies all eight items of Ramsi's checkpoint U feedback. The viewport toolbar is now a bar above the model. Drawing headers are compact, and selecting a drawing opens and scrolls to its properties section. The status bar says "Model out of date" instead of "Model ready". The warning is a strip outside the viewport, section numbers are gone, the tagline is in the tool row, and the camera fits the model box (new `src/preview/cameraFit.ts`). No changes under `src/reconstruction`, `src/input`, `src/alignment`, `src/export` or `src/workers`. Existing tests are untouched, and the e2e file only gains two new tests. The recorded checks are npm test 376 passed, typecheck, check:deps and check:kiro clean, and e2e 41 passed. I did not re-run them.

Watch for: `.kiro/specs/ui-layout/tasks.md` now ticks "Review checkpoint U" (`[x]`), which the fixed decisions forbid (confirmed). The status-bar fix matches message text with a regex (likely fragile).

**Verdict**: NEEDS_CHANGES

## High-level view

The checkpoint U items are implemented as asked, with no conflict against a fixed decision. Controls, labels and accessible names are kept. The icon-only camera buttons and the folder and X buttons keep their old accessible names ("Front image", "Clear front", the camera names). The e2e suite gains two tests and no existing test is edited.

The out-of-date state has two parts. The strip carries the original warning text, and the status bar now substitutes "Model out of date. Build model to update it." The substitution works by matching a few result-message prefixes, so a future message that is not on the list would show "ready" again.

At 1440x900 the screenshot matches the mockup 1 direction: light grey workspace, blue accents, top bar, drawings left, status bar. The viewport measures about 583 px of 1440, which is 40.5%. That passes the 40% floor with almost no margin. The Front, Side and Top drawings and the Build section are all readable. The Front properties section sits below the fold and scrolls inside the panel, as designed.

The task bookkeeping breaks one fixed decision. The "Review checkpoint U" line in `tasks.md` is ticked, and it must stay unticked.

<details>
<summary>Issues (4)</summary>

1. **Checkpoint U ticked (confirmed)**: `.kiro/specs/ui-layout/tasks.md` changes `- [ ] **Review checkpoint U.**` to `[x]`, and the DEVLOG and coder notes do not flag it. Revert the tick and keep the recorded feedback note. Blocking.
2. **Status text matched by regex (likely)**: `statusText` in `src/ui/Studio.tsx` swaps the message only when it starts with "Model ready", "The silhouettes have no shared volume" or "OBJ downloaded". Any other result message added later keeps showing while the model is stale. Derive the status from state, not from message text. Non-blocking.
3. **Viewport width margin (confirmed)**: the screenshot viewport is about 40.5% of the width, against a minimum of 40%. Any added padding or panel width would break the existing size test. Non-blocking, so watch it.
4. **Stacked CSS overrides (confirmed)**: `.slot-head .btn.icon-only` is declared three times (44, 40 and 36 px) in `src/ui/styles.css`, and `.slot-head h3` and `.sel-tag` have repeated rules. Only the last rule applies. Merge them into one rule. Non-blocking.

</details>

<details>
<summary>Details</summary>

## Checkpoint U ticked in tasks.md

The task 5 diff changes the checkpoint line to `[x]` and adds a dated note that the feedback was recorded and applied. The requirement is that the Review checkpoint U box stays unticked. The coder notes say "nothing conflicted with a fixed decision", but this one did, and it is not mentioned. The fix is to revert that single box to `[ ]`. The note may stay.

## Status bar source of truth

`statusText` is computed in render from `stale`, `busy` and the current message, so the status bar and the Download OBJ disabled state share the `stale` flag. The new test "after a frame edit the status bar says the model is out of date, not ready" covers the frame-edit path and the rebuild path. Selecting a drawing only bumps `reveal`, and `select()` never calls `invalidate()`. That keeps the fixed decision that selecting never marks the model out of date. No test asserts this directly.

The weakness is the regex over the message text (see issue 2).

## Properties sections and keyboard access

`Section` keeps `aria-expanded` and `aria-controls` on the toggle button, and the warning mark with its count is unchanged. The new `reveal` prop opens the section and scrolls it into view after a click or a focus that changes the selection. Opening happens through state, so a collapsed Front section opens when the drawing is clicked. The e2e test "selecting a drawing opens its section and brings it into view in the properties panel" covers the Side case.

## Drawing headers and viewport toolbar

The header buttons are icon-only, with the accessible names kept through `aria-label` on the Clear button and the file input. The visible "Choose PNG or JPEG" and "Clear front" text is gone and now lives in tooltips. That is allowed because the accessible names are unchanged. The camera icon buttons carry `aria-label` with the former visible names. The folder and X buttons are 36 px boxes (the final of three overrides), and the camera buttons have min-width 44 px. Text stays at 17 px or more (the header h3 is 18 px).

The "Selected" tag has its padding trimmed to 3 px with a 1 px border. It sits close to the folder button in the screenshot but does not overlap. Focus rings were not changed in this diff.

## Camera fit

`fitBoxDistance` projects all eight box corners onto the camera axes, with an 8% margin, and the aspect-ratio resize path uses the same function. A property test covers random boxes, directions and aspects. The notes say all eight examples were viewed uncropped. I did not verify that beyond the notes. In the screenshot the torso fills the view with margin on every side.

## Docs and records

`docs/controls.md` gains a "Where things are" section and updates the locations of the moved controls. The headings lose their numbers. The Angular and Rounded presets are unchanged in this task, and Angular was renamed in task 2. DEVLOG records a correction (a hidden strip that pushed the status bar off screen) and marks hooks, MCP servers and powers as unused. It makes no claim of credit use and mentions no other tool.

</details>

<details>
<summary>File map</summary>

- `.kiro/specs/ui-layout/tasks.md`: ticks checkpoint U (should not) and task 5
- `DEVLOG.md`: task 5 entry
- `docs/controls.md`: new locations, out-of-date status, camera note
- `docs/kiro-workflows/ui-layout/checkpoint-u-feedback.md`: recorded feedback
- `docs/kiro-workflows/ui-layout/task-5/`: coder notes and screenshot
- `e2e/studio.spec.ts`: two new tests
- `src/preview/cameraFit.ts`, `cameraFit.test.ts`: box-fit camera distance and its property test
- `src/preview/MeshView.tsx`: uses the box fit
- `src/ui/Section.tsx`: `reveal` prop
- `src/ui/Studio.tsx`: toolbar above the viewport, compact headers, status text, warning strip, tagline
- `src/ui/styles.css`, `icons.tsx`, `viewControls.tsx`: styling, two new icons, icon-only camera buttons

Full diff: `git diff 441534f HEAD`

</details>
