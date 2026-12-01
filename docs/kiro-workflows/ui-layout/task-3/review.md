# Drawing panels with a selected view and per-view controls in properties

Task 3 turns the three drawing slots into compact panels with a header (name, Selected tag, Choose PNG or JPEG, Clear). Front and Side sit side by side with Top below. Clicking or focusing a panel selects it with a blue outline and header. The mask and frame controls for that view moved into a "Front / Side / Top" section in the right properties panel. Commits are `ed7a9d6` and `5c1dae1`. Only `src/ui/Studio.tsx`, `src/ui/styles.css`, e2e specs and `docs/controls.md` changed. Nothing changed in `src/reconstruction`, `src/input`, `src/alignment`, `src/export`, `src/workers`, steering or the size-rules test.

Watch for: (1) the 40% viewport share holds at 1440 px, but the column rule (`minmax(400px,33%)`, `minmax(340px,24%)`) leaves the viewport at about 37% at 1280 px (likely, computed from the CSS, not measured). (2) The Pick background hint still says "in the picture above", but the picture is now in the left panel (likely). (3) The stylesheet carries duplicated, overriding rules (confirmed).

The screenshot (1440x900) matches mockup 1: light grey workspace, blue accents, top bar, drawings left, viewport centre at 585 px (40.6%), properties right, status bar. Properties sections are not collapsible yet, which is task 4.

**Verdict**: APPROVED

## High-level view

Selection is a separate piece of state from the build inputs. Changing it never calls the invalidate path, so a built model stays current. This is covered by a new e2e test that selects Side, Top and Front and checks Download OBJ stays enabled with no "Inputs changed" notice. Keyboard focus selects too, with its own e2e test.

The mask and frame controls render for the selected view only, with unchanged labels and accessible names. The e2e tests that used "Use full image" inside a drawing region now select the view first. That is a necessary consequence of the move, not a behaviour change.

The panels were compressed to fit the Top preview at 1440x900. That relied on layout tricks for the Top panel and on tightened spacing, which left some CSS debt.

<details>
<summary>Issues (3)</summary>

1. **Viewport share below 40% at narrower widths** (likely) — the grid columns give the viewport about 37% at 1280 px. Consider a lower minimum on the side columns in task 4 or note 1440 as the target.
2. **Stale "picture above" wording** (likely) — the Pick background hint in the properties panel refers to a picture that is now in the left panel. Reword in task 4 or 5 only if Ramsi accepts a wording change. It was deliberately restored to the original text.
3. **Duplicated overriding CSS** (confirmed) — the `nth-child(3)` Top grid and the `slot-head` padding and `.btn` rules are each declared two or three times in `styles.css`. Merge them in the final pass.

</details>

<details>
<summary>Details</summary>

## Selection that never marks the model stale

`select()` only sets the selected name and cancels an in-progress background pick if it belongs to another view. It does not touch the revision or stale state. Focus-driven selection means Tab through the file inputs moves the properties heading, so keyboard users reach the same controls as mouse users. The panel shows selection by outline, filled header and a "Selected" text tag, not by colour alone. The tag is hidden with `visibility` on unselected panels so headers do not shift.

## Controls moved to the properties panel

Mask mode, background, threshold, fill, frame fields, Lock aspect, Fit silhouette, Use full image and (Side only) Match height now live in `selectedView()`. An unloaded view shows a short note instead of controls. The frame-outside-silhouette warnings stay in the drawing panel, so a problem is visible without selecting that view. The compatibility panel moved below the selected-view section. The comparison link moved from the top bar to the tool row and `docs/controls.md` was updated to match.

## Fit at 1440x900

Front and Side previews end at y=471 and Top at y=819 in the screenshot, so all three previews are visible. The lead and instruction paragraphs moved below the panels, and the left panel scrolls internally, so the lead line is clipped at the bottom of the screenshot. That matches the "internal scrolling" decision. Text is 17 px or more, and the white-on-#1d4ed8 header is about 6.7:1. Focus rings are explicit for the file button (which uses a hidden input) and invert to white on the selected header.

</details>

<details>
<summary>File map</summary>

- `src/ui/Studio.tsx`: selected state, panel header, selected-view section
- `src/ui/styles.css`: panel, selection and compact-layout styles
- `e2e/studio.spec.ts`: keyboard selection and no-stale selection tests
- `e2e/build-states.spec.ts`: select the view before Use full image
- `docs/controls.md`: comparison link location
- `docs/kiro-workflows/ui-layout/task-3/`: coder notes, screenshot

Full diff: `git diff c5bca2d HEAD`

</details>
