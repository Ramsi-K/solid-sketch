# Spec 7 task 3: drawing panels and the selected view (review fixes, round 2)
Screenshot: `screenshot.png` (1440 x 900, head example built, Front selected).
Changes: `src/ui/Studio.tsx`, `src/ui/styles.css`, `e2e/studio.spec.ts`, `docs/controls.md`.
Review findings fixed:
1. Top panel and previews below the fold: the lead sentence and the instruction paragraph moved below the three panels (text unchanged). Each panel shows its canvas before the direction text and drop hint. The Top panel puts the canvas beside its text. Spacing tightened, left column 33%. Measured at 1440 x 900: Front and Side canvases end at y=471, Top at y=819, viewport 585 px wide (40.6%).
2. Choose button on one line (`white-space: nowrap`, smaller header padding). Clear sits on its own row in the narrow column.
3. New e2e test: Tab focus selects the Side drawing and the section heading follows, no click. The keyboard-only test now focuses `Side image` instead of clicking.
4. New e2e test: selecting Side, Top and Front leaves a built model current (no "Inputs changed", Download OBJ enabled); each view shows only its own controls (Side camera and Match height only on Side, Mirror horizontally only on Front and Top).
5. Pick background hint restored to the original wording ("in the picture above").
6. Section numbers (1 drawings, 3 viewport, 2 properties) left for task 4 and Ramsi, as the review suggested.
Also: the comparison link moved from the top bar to the tool row so the top bar fits one row (saves 56 px of height); `docs/controls.md` and `tasks.md` updated.
Checks: `npx tsc` clean; `vitest run src/ui` no failures; `npm run check:deps` OK; full `npx playwright test` 37 pass.
