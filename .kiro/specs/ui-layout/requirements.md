# Requirements: Workspace layout (Spec 7, draft for Ramsi's approval)

## Introduction

Restyle the main page into a one-screen workspace: a top bar, a tool row, three drawing panels in a grid, a large 3D viewport, a properties panel and a status bar. Visual direction: Ramsi's mockup 1 (light grey workspace, blue accents). The mockups are visual references, not feature specifications.

**This is a layout and styling change only.** Every existing control, message and behaviour stays, and moves to a new place. No feature is added or removed. Behaviour, defaults, labels and the build, export and reconstruction code stay as they are. The full list of what exists is `docs/controls.md`.

Decisions (Ramsi, 2026-12-02):
- Mockup 1 is the direction: light grey workspace, blue accents, three drawing panels in a grid, a large viewport.
- Only controls backed by existing functionality are shown. Not added: undo and redo, Object Mode, model editing tools, new navigation tools (select, pan, zoom, box), projected silhouettes, new presets, settings or help buttons, workflow tabs. The existing Blocky and Rounded presets stay and only move.
- One screen, no workflow tabs.
- Y-up axes as today (red +X, green +Y, blue +Z).
- Keep the interface readable. Not every detail of the mockup images is copied.

## Glossary

- **Top bar:** the strip across the top of the page.
- **Tool row:** the strip under the top bar for page-wide drawing tools.
- **Drawing panel:** the box for one view (Front, Side, Top).
- **Selected view:** the drawing panel whose mask and frame controls the properties panel shows.
- **Properties panel:** the column on the right.
- **Status bar:** the strip across the bottom.

## Requirements

### R1. No AI at runtime, nothing new behind the scenes

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the finished app, including this layout, its icons and its styles.
2. THE SYSTEM SHALL make no network request for fonts, icons or styles; everything ships in the build.
3. THE SYSTEM SHALL add no dependency (`npm run check:deps`).
4. THE SYSTEM SHALL NOT change `src/reconstruction/`, `src/input/`, `src/alignment/`, `src/export/` or `src/workers/`. Reconstruction, mask and mesh hashes stay unchanged.

_Property-test idea:_ the existing no-external-requests browser test passes on the new layout; `git diff` for the task touches only `src/ui/`, `index.html`, `e2e/` and docs.

### R2. Every existing control and message stays

1. THE SYSTEM SHALL keep every control and message listed in `docs/controls.md`, with its label, accessible name, tooltip, default, enabled and disabled rules and keyboard operation unchanged.
2. THE SYSTEM SHALL keep all existing browser tests passing without changes to what they check. Only the size-rule test may change, and only if Ramsi changes the size rule (R7).
3. THE SYSTEM SHALL NOT show any control that has no existing function behind it.

_Property-test ideas:_ for every control named in `docs/controls.md`, exactly one element with that accessible name exists in the page (in the selected-view section for per-view controls); the full e2e suite passes unchanged.

### R3. Regions

1. THE SYSTEM SHALL arrange the main page in these regions:
   - **Top bar:** app name; Start with an example; Blocky and Rounded; Build model (primary, blue); Cancel build (while a build runs); Download OBJ; the link to the reconstruction comparison.
   - **Tool row:** Swap front and side, Overlay grid, Upscale.
   - **Drawings area, left:** the Front and Side panels side by side, the Top panel below them (mockup 1).
   - **Viewport, centre:** the 3D viewer, with the camera buttons (Front, Left side, Top, Isometric, Reset) and Solid / Wireframe as a small toolbar over its top-left corner, and the axis legend.
   - **Properties panel, right**, in sections: *Build* (Two-view mode, Rounded shapes, Surface, Smoothing, Local depth, Resolution, Depth); *Selected view* (the mask and frame controls of R4); *Views* (linked dimensions and the agreement checks); *Result* (result label, views used, facts, build warnings and notes).
   - **Status bar, bottom:** the status line text, resolution, vertex count, triangle count, and W, H, D of the shown mesh.
2. AT a window of 1440 × 900 CSS pixels or larger, THE SYSTEM SHALL fit the regions in the window without scrolling the page. The properties panel and the drawings area may scroll inside themselves.
3. BELOW 1280 CSS pixels wide, THE SYSTEM MAY stack the regions and scroll the page, keeping every control reachable.

_Property-test idea:_ at 1440 × 900 the document does not scroll (`scrollHeight <= innerHeight`) and the viewport, the three panels, Build model and Download OBJ are all inside the window; at 1100 wide every control in `docs/controls.md` can be scrolled into view.

### R4. Drawing panels and the selected view

1. EACH drawing panel SHALL show, in its header, the view name, Choose PNG or JPEG, and Clear; and in its body, the mask preview with the blue frame, the handles and the overlay grid, and SHALL accept a dropped file.
2. EACH drawing panel SHALL show its own messages (missing, waiting, reading, first file only, image errors, empty silhouette, shown mirrored, frame contains nothing, part outside the frame) inside the panel.
3. WHEN the user clicks or focuses a drawing panel, THE SYSTEM SHALL make it the selected view and show that view's mask and frame controls in the properties panel: Mask from, Threshold and its number, Pick background, Auto background, Invert, Mirror horizontally (Front, Top), Side camera (Side), Flip vertically, Rotate 90°, Fill enclosed outlines, Speck removal, Reset mask, the mask messages, the alignment frame fields, Lock aspect ratio, Match height to front (Side), Fit silhouette and Use full image. Front is selected when the page opens.
4. THE selected panel SHALL be marked by a blue outline and its name in the section heading ("Front view").
5. Pick background SHALL keep working on the selected panel's picture, by pointer and by keyboard.

_Property-test ideas:_ selecting each panel shows exactly that view's controls (Side camera only for Side, Mirror only for Front and Top, Match height only for Side); changing a setting in the selected view changes only that view's mask; selection itself never marks the model out of date.

### R5. Look

1. THE SYSTEM SHALL use a light grey workspace, white panels with thin grey borders, dark grey text, and one blue accent for the primary button, the selected panel, focus rings and active switches. Warnings keep a distinct warning colour; errors keep red.
2. THE SYSTEM SHALL build icons from squares, lines and circles in SVG, with no images or icon fonts from outside the repo.
3. Every control SHALL keep a visible keyboard focus ring.
4. Text contrast SHALL be at least 4.5:1 against its background.

_Property-test idea:_ a contrast check over the computed colours of every visible text element; a screenshot at 1440 × 900 is attached to the task for Ramsi.

### R6. States stay visible

1. THE SYSTEM SHALL keep every state visible in the new layout: no result, loading, building, cancelled, failed, out of date, empty result, invalid file, and model ready. The status line text appears in the status bar; the out-of-date warning also appears over the viewport.
2. Downloads keep matching the shown result (no change to the export rules).

_Property-test idea:_ the existing Cancel, out of date, empty result and size-cap browser tests pass and find their texts in the new places.

### R7. Text and icon sizes (open question for Ramsi)

**Where the rule comes from.** `solid-sketch-KIRO-HANDOFF.md` (the handoff notes at the start of the project, line 18) says "Text at least 17px, icons at least 34px. Start big and accessible." The same rule is in the handoff for an earlier project (`../skeleton-crew-HANDOFF.md`). It was copied into `.kiro/steering/design.md` (commit `9a1985d`, 2026-11-26), repeated in the requirements of Specs 2, 3 and 4, and is enforced by the browser test "text and controls meet the size rules" in `e2e/studio.spec.ts`.

**Why it matters here.** A CAD-style properties panel with all the per-view controls does not fit one screen at 17 px text and 34 px icons.

**Open question:** keep 17 / 34, or change it for this layout? A proposal to choose from or change:
- body and control text at least 14 px, section headings at least 16 px, status bar text at least 14 px;
- icons at least 20 px, every clickable target at least 32 × 32 px;
- the size-rule test checks these values instead.

Until Ramsi decides, the layout tasks wait; the steering file and the test change only after her decision.

### R8. Documentation

1. `docs/controls.md` SHALL say where each control now is (region and section). Its control descriptions stay.

## Out of scope

Anything new: undo and redo, Object Mode, editing tools, new navigation tools, rulers on the drawings, projected silhouettes, new presets, settings or help, tabs, themes, dark mode, a mobile layout beyond R3.3. The `compare.html` page keeps its current look.
