# Tasks: Workspace layout (Spec 7, approved by Ramsi 2026-12-02)

Each task is one implement step plus one separate review. Records go in `docs/kiro-workflows/ui-layout/task-<n>/`. Every task leaves the app working and the full e2e suite passing. Only `src/ui/`, `index.html`, `e2e/` (size test only, after R7) and docs change. Each task attaches a screenshot at 1440 × 900.

Sizes stay 17 px text and 34 px icons (R7, decided).

- [x] 1. Theme and page shell
  - Status: done, commit 1551ffe, review APPROVED (3 minor findings carried to tasks 3 and 4). Records: `docs/kiro-workflows/ui-layout/task-1/`.
  - Colour and size tokens in `src/ui/styles.css` (light grey, white panels, blue accent, 17 px text, 34 px icons). Page grid with the six regions of R3.1. Move the existing sections into the regions as they are, no control changes yet.
  - _Requirements: R1, R3, R5, R7_
- [x] 2. Top bar and tool row
  - Example picker, presets (rename Blocky to Angular: label, tooltip, help text, e2e locator; same behaviour), Build model, Cancel build, Download OBJ and the comparison link in the top bar; Swap, Overlay grid, Upscale in the tool row. SVG icons from squares, lines and circles.
  - _Requirements: R2, R3.1, R5_
  - Status: done in commit `2fafd80`, review APPROVED (`docs/kiro-workflows/ui-layout/task-2/review.json`). Follow-ups: top bar wraps at 1440 px and the Build messages need a place (task 4); blue accent contrast is measured in task 5.
- [x] 3. Drawing panels and the selected view
  - Front and Side side by side, Top below. Header with name, choose file, Clear. Panel messages inside the panel. Click or focus selects; blue outline. Per-view controls move to the properties panel's Selected view section.
  - Status: done, commits `ed7a9d6` and `5c1dae1`, review APPROVED (`docs/kiro-workflows/ui-layout/task-3/review.json`, 3 minor findings carried to tasks 4 and 5). Records: `docs/kiro-workflows/ui-layout/task-3/`.
  - _Requirements: R2, R4_
- [x] 4. Properties panel, viewport toolbar and status bar
  - Collapsible Build, selected view (headed Front, Side or Top), Views and Result sections with internal scrolling. Camera and Solid / Wireframe buttons over the viewport. Status bar with status text, resolution, counts, W/H/D. Out-of-date warning over the viewport.
  - Status: done, commit `8e8ccbe`, review APPROVED (`docs/kiro-workflows/ui-layout/task-4/review.json`, 5 non-blocking findings carried to checkpoint U and task 5). Records: `docs/kiro-workflows/ui-layout/task-4/`.
  - _Requirements: R2, R3, R6_
- [x] **Review checkpoint U.** Ramsi tries the page. Stop. Record her changes.
  - **Done by Ramsi, 2026-12-02.** Her eight fixes are in `docs/kiro-workflows/ui-layout/checkpoint-u-feedback.md` and were applied in task 5.
  - 2026-12-02: feedback recorded verbatim in `docs/kiro-workflows/ui-layout/checkpoint-u-feedback.md` (8 items: compact viewport toolbar, bigger drawing previews with compact headers, selected drawing controls easy to reach, status bar shows out-of-date state with a browser test, warning moved out of the viewport, remove section numbers, tagline to top bar, better initial camera fit). Task 5 applies all of it.
- [x] 5. Final pass
  - Fixes from checkpoint U. `docs/controls.md` locations (R8). Contrast check. Full `npm test`, typecheck, build, check:deps, check:kiro, `npm run e2e`. DevLog entry.
  - Status: done, commits `39c7b98` and `75d51e1`, review APPROVED (`docs/kiro-workflows/ui-layout/task-5/review.json`, 4 non-blocking findings). Records: `docs/kiro-workflows/ui-layout/task-5/`. Full checks: `npm test` 376 passed, typecheck, check:deps, check:kiro clean, `npm run e2e` 41 passed. Review checkpoint U stays `[ ]` for Ramsi.
  - _Requirements: R1 to R8_

## Carried to the visual-style pass (Ramsi, 2026-12-02)

The layout stays as built. These task 5 review findings are handled when the styles are next touched:
- Initial controls visibility: at 1440 × 900 the selected Front section showed only its header under the open Build section when the page opened. Fixed 2026-12-03 by compacting Build spacing in `src/ui/styles.css`; the first Front control now ends at 834 px inside a panel that ends at 848 px (`docs/kiro-workflows/ui-layout/task-6/coder-notes.md`). Status 2026-12-03: done, commit `fefe155`, review APPROVED (`docs/kiro-workflows/ui-layout/task-6/review.json`).
- Uneven preview sizes: the Front and Side previews were small next to a larger Top preview. Fixed 2026-12-02 by capping the Top preview at 240 px in `src/ui/styles.css`; Front and Side are now 84% (1440 × 900) and 72% (1280 × 800) of the Top height, from 63% and 54% (`docs/kiro-workflows/ui-layout/task-7/coder-notes.md`). Status 2026-12-04: done, commit `e446957`, review APPROVED (`docs/kiro-workflows/ui-layout/task-7/review.json`). Limit: the Top preview is centered in a full-width row, so blank space remains on both sides.
- CSS cleanup: `.slot-head h3` and `.sel-tag` are declared in several blocks in `src/ui/styles.css`; merge them when those styles are touched.

## Estimate

About 5 small to medium tasks with reviews: roughly 125 to 250 credits. An estimate, not a cap.
