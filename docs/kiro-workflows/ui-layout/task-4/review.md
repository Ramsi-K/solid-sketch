# Properties panel, viewport toolbar overlay and status bar stats

Task 4 moves the right panel into four collapsible sections (Build, the selected drawing headed Front, Side or Top, Views, Result). The camera and Solid/Wireframe buttons now float over the top-left of the 3D view. The out-of-date warning sits over the viewport. Resolution, vertex and triangle counts and W/H/D moved to the status bar. The diff touches only `src/ui/` and `e2e/`, so the protected directories, the steering rule and the size-rules test are unchanged. No dependencies were added.

Watch for: Views and Result start open below Build and the selected-view section, so at 1440x900 they sit below the fold of the properties panel (confirmed in the screenshot). The out-of-date banner is absolutely positioned over the model (likely). Only the Build section's warning count is tested (confirmed). Section headings still read 1, 3, 2 and "2. Build your model" sits above a section titled "Build" (confirmed, coder deferred it to checkpoint U).

**Verdict**: APPROVED

## High-level view

The collapsible `Section` component meets the accessibility rules. Its header is a real button with `aria-expanded` and `aria-controls`. The body stays mounted when hidden, so settings survive collapsing. A collapsed section that contains `.warn` content shows a 34 px warning mark and "N warning(s)". Existing labels, the `Front controls` region name and the Selected-view behaviour are kept, and selecting a drawing still does not call the invalidate path.

The viewport toolbar overlay and the status bar match the task. The result readout is the same text, only relocated. The empty Result state adds one sentence of copy ("No model yet...") and no new feature.

Against mockup 1, the screenshot shows the intended shape: light grey workspace, blue accents and a top bar. The three drawing panels sit on the left, with a clear blue highlight on the selected Front. The viewport is about 585 px of 1440 (about 40.6%), only just above the 40% minimum. The properties panel is on the right and the status bar is at the bottom. Text and icons look at or above 17 px and 34 px.

<details>
<summary>Issues (5)</summary>

1. **Result and Views start below the fold** (likely, non-blocking) — At 1440x900 only Build and the heading of Front are visible. The Result section, which carries the model summary, needs panel scrolling. Consider opening the selected-view section collapsed by default, or accept it at checkpoint U.
2. **Out-of-date banner covers the model** (likely, non-blocking) — `.viewport-stale` is absolute at `left:190px` over a roughly 585 px wide view. At 17 px the text wraps to several lines over the top of the model. Move it to a strip above or below the canvas.
3. **Thin test coverage of new behaviour** (confirmed, non-blocking) — Only the Build section's collapse, keyboard and warning count are tested. Nothing covers the Views or Result sections, the status bar stats, the stale banner position, or the warning count on the selected-view section. Add one or two assertions. The notes record no `vitest run src/ui` for this task, only tsc, check:deps and Playwright (37 passed before the two new tests, then the two new ones alone).
4. **Heading numbering and duplication** (confirmed, non-blocking) — Headings read 1, 3, 2, and "2. Build your model" sits above a "Build" section. The coder flagged this for checkpoint U. Fix there.
5. **Possible clipped intro text under the drawings** (possible, non-blocking) — The screenshot shows the sentence under the drawing grid cut off by the status bar ("Your drawings, shaped into a 3D base you can finish in..."). Check that the left column scrolls internally and the text is reachable. Also remove the unused `.selected-view-body` rule.

</details>

<details>
<summary>Details</summary>

## Section component and warning marks

The warning count is read from the DOM after every render (`querySelectorAll('.warn')`) and set into state. State setting to an unchanged value is a no-op, so this does not loop. It relies on the parent re-rendering whenever warnings change. That holds today because the warnings are children of Studio. The e2e test shows the count appearing for the Two-view warning. Warnings from the Views section (CompatPanel) depend on the same mechanism but are untested.

## Viewport overlay and stale banner

The camera and shade buttons are in a 44 px button column over the top-left corner of the canvas. The column occupies roughly 150 px of the 585 px view and hides part of the scene at default framing. The banner uses a fixed left offset that assumes the column's width, so it will collide if the label text grows or the viewport narrows. The stale warning text is unchanged, and it still shows only when a result exists and inputs changed.

## Status bar stats

Resolution reads `result.resolution`, and the counts and extents reuse the old expression. The stats stay visible while the result is stale. The banner over the viewport marks the model as previous, so this is consistent, but the status bar itself carries no stale marker.

</details>

<details>
<summary>File map</summary>

- `src/ui/Section.tsx`: new collapsible section with chevron and warning mark icons.
- `src/ui/Studio.tsx`: properties wrapped in sections, viewport stage with overlay, stats in status bar.
- `src/ui/styles.css`: section, overlay and status bar styles.
- `e2e/studio.spec.ts`: two new tests (collapse with keyboard, 1440x900 fit).
- `docs/kiro-workflows/ui-layout/task-4/`: coder notes and screenshot.

Full diff: `git diff 03a8c28 8e8ccbe`.

</details>
