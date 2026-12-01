# Theme tokens and six-region page shell (Spec 7 task 1)

Task 1 adds a scoped `.studio` theme (light grey workspace, white panels, blue accent, 17 px text, 34 px icons) and regroups the existing JSX into top bar, tool row, drawings, viewport, properties panel and status bar. The diff touches only `src/ui/Studio.tsx`, `src/ui/styles.css` and task docs. No control, label, handler or default changed, and the Blocky label is correctly left for task 2. The coder recorded `npm run build` ok and 35 Playwright tests passing. I did not re-run them.

Watch for: the `.studio` rule has no `min-height` guard between 1280 px and short windows, so only the internal panel scroll keeps controls reachable (possible, not verified). The stale warning still says "the model below" although the model is now in the centre viewport (confirmed, text-only, belongs to task 4). **Verdict**: APPROVED

## High-level view

The shell is a 100vh grid (top bar, tool row, workspace, status bar). The workspace has three columns, with the drawings column and the properties column each scrolling inside themselves. Below 1280 px the regions stack and the page scrolls, which R3.3 allows.

The screenshot at 1440x900 matches mockup 1 direction. It shows a light grey workspace, a white top bar, a tool row, drawing panels on the left, a large viewport in the centre and a properties column on the right. The viewport is 599 px wide (41.6%), above the 40% minimum. The status bar is present, the page does not scroll (scrollHeight 900), and the focus-ring and primary-button blue (#1d4ed8) on white is well above 4.5:1.

Visible gaps against the final target are expected for this task. The Top drawing panel is below the fold inside the scrolling drawings column. The top bar lacks Build model, Download OBJ and Angular, and the properties panel has no collapsible sections or Selected view section. Tasks 2 to 4 cover all of these.

<details>
<summary>Issues (3)</summary>

1. **Stale "below" wording** (confirmed, minor) — the stale warning reads "The model below is the previous result", but the model is now in the viewport, to the left of the warning. Leave the text for now (labels preserved) and fix it when task 4 moves the warning over the viewport.
2. **Top panel hidden at 1440x900** (confirmed, expected) — the Top drawing is only reachable by scrolling the drawings column, so R3.2 is not yet met. Task 3 must lay out Front and Side side by side with a compact Top so all three show.
3. **Properties scroll position in screenshot** (confirmed, minor) — the screenshot shows the properties panel scrolled mid-way and cut off at the top, so it does not show the panel's top. Retake the screenshots in later tasks at scroll top.

</details>

<details>
<summary>Details</summary>

## Scope and preservation

The only JSX change is regrouping. The `page` class was dropped from `<main>`. `compare.html` is unaffected because the new tokens apply only under `.studio`. The status line keeps `role="status"` and `aria-live="polite"` in the footer, so its announcement behaviour is kept. The Examples section keeps its accessible name. No reconstruction, input, alignment, export or worker files changed, no dependency was added, and no fonts or icons come from the network. The steering design file and the size-rules test are untouched.

## Sizes, contrast and focus

Text is 17 px and the icon token is 34 px, as decided. The h1 is 26 px and h2 is 21 px, both above the minimum. Focus rings are 4 px blue with a 2 px offset on buttons, inputs and selects. Links and switches keep their existing focus styles. The on-state switches stay black rather than blue, which is pre-existing and not a regression.

## Responsive behaviour

At 1280 px wide the column minimums (400 px and 340 px) leave the viewport about 38% of the width. R3.5 applies only at 1440x900, so this is acceptable. Task 5 should still check the contrast and the 1280 to 1440 range.

</details>

<details>
<summary>File map</summary>

- `src/ui/Studio.tsx`: JSX regrouped into six regions, status line moved to the footer.
- `src/ui/styles.css`: `.studio` tokens, grid shell, panel scrolling, narrow-window stacking.
- `docs/kiro-workflows/ui-layout/task-1/coder-notes.md`: coder notes.
- `docs/kiro-workflows/ui-layout/task-1/screenshot.png`: 1440x900 screenshot.

Full diff: `git diff 5a098bf..HEAD`.

</details>
