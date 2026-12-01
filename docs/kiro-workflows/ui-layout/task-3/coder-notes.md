# Spec 7 task 3: drawing panels and the selected view

Changed: `src/ui/Studio.tsx`, `src/ui/styles.css`, `e2e/studio.spec.ts`, `e2e/build-states.spec.ts`. Screenshot: `screenshot.png` (1440 x 900, Side selected, head example built).

- Each drawing panel has a header (view name, "Selected" tag, Choose PNG or JPEG, Clear) and a body with the direction text, drop hint, messages (missing, waiting, reading, first file only, image errors, shown mirrored, frame contains nothing, part outside the frame), file name and the mask canvas.
- The Choose button is a styled label over a transparent file input. Its accessible name (`Front image`) is unchanged and it shows a focus ring.
- Front is selected at start. Click or focus on a panel selects it (`select()`); it does not call `invalidate()`, so the model never goes out of date. Selecting another panel ends a Pick background in progress.
- Selected panel: 3 px blue outline, blue header bar, "Selected" text tag. The tag is always rendered (hidden when unselected) so the header does not shift on mousedown. Without this, Clear lost its click when focus selected the panel.
- Properties panel: new section headed Front, Side or Top (`aria-label` "<View> controls") with the mask controls, mask messages and the alignment frame controls. Only the selected view's controls exist in the page. An empty view shows a one-line prompt. Section order is now Build, selected view, Views, Result. Collapsing is task 4.
- One wording change: the Pick background hint says "in the drawing" instead of "in the picture above", because the drawing is no longer above it.
- e2e edits (locators only): tests that use per-view controls first click the panel heading to select that view (build-states x2, studio: views, compatibility, keyboard only, rounded field set).

Checks: `npm run e2e` full run: 33 pass, 2 failures (locators), fixed, those tests re-run: pass. `npx tsc` clean. `vitest run src/ui` pass. No change to protected folders.
Not done (task 4): collapsing, status bar contents, viewport tools over the viewport, Build messages placement.
