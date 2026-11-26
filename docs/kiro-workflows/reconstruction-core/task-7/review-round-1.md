# Task 7 review (commit afffa99)
Done by a separate reviewer agent after the commit. Playwright library with installed Chrome against the dev server on :5173 (no Playwright MCP). Mutations ran on a `git archive afffa99` copy, deleted afterwards. No tracked file was edited.

## Verdict: changes requested (one blocking finding)

### Blocking
1. **Moving the exponent resets the camera on both panels.** `src/ui/VoxelView.tsx`, "Rebuild the voxels when the result changes" effect, ends with `applyPreset(s, 'iso')` and depends on `[result]`. In `Compare.tsx` the assumed result is recomputed on every exponent change, so each slider step snaps the right camera to iso. That `applyPreset` also fires the controls `change` event (`applyingRef` is false there), so `onPose` publishes the iso pose and the left panel follows. Reproduced: click Top, press ArrowRight on the slider, and both panels show the iso view (screenshot checked). The page exists to compare round sections, which show best from Top, and the slider cannot be used in that view or any orbited view. Fix: reset to iso only when the fixture changes (or on first mount), not when `result` changes. For example, apply the iso preset in an effect keyed on the fixture id, or skip it when the result's dims and size are unchanged.

### Minor / notes
- Mutations (d) drop `1e-9` and (g) `<= 1` to `< 1` both survive: no test has a voxel exactly on the boundary. Exponent 1 with two 4-cell runs would hit it (0.25+0.75 = 1). Add one hand-computed boundary test.
- The wide-nose warning sits at y=1106 in a 1100px viewport, below both canvases, so it is not visible without scrolling. The task asked that it stay visible. Moving it under the lead paragraph would match the Task 6 App.tsx change.
- Section runs are found in voxel cells, not frame pixels. This matches the design formula applied to the sampled grid (cell center = index, half width = run length / 2). When the grid is coarser than the frame, a 1-pixel gap can disappear and two runs merge. When finer, there is no difference. This is a sampling choice, not an error. Existing random tests only use grid = frame size. My own non-square test (below) found no failure.
- No cap on resolution here (deferred to Task 8, and the coder notes say so). Measured `reconstructSection` including the hull on the head: 22 ms at 64^3, 91 ms at 128^3, 366 ms at 256^3. A 256^3 slider move is sluggish but does not freeze. I did not count `renderer.info.memory.geometries` over 30 changes. By reading, `clearGroup` disposes the instanced mesh, geometry, and materials on every rebuild.
- The coder notes say dragging was not tested. I tested it (below).

## Checks
1. Formula: `section.ts` L66-91 uses `cx=(s+e)/2`, `a=(e-s+1)/2`, `|.|^n` sum `<= 1+1e-9`. Hand examples: run of 4, n=2 gives offsets 0.25 and 0.75, so corners (0.5625*2) are cut and 12 of 16 stay (test asserts it). A run of 1 is kept. Faithful.
2. Independence: `hull.ts` does not import `section.ts`. `git diff afffa99~1 afffa99` over hull, mask, views, convention, sizing, validate and fixtures is empty.
3. Labeling: heading "Assumed round section", tag "Your assumption, exponent N. Not recovered shape.", dashed amber border, note `SECTION_NOTE`. The strict panel says "What the drawings show." with no assumption note. Counts line is under the assumed panel only. The page says the decision comes later from surfaced meshes and that silhouettes do not recover eye sockets, nostrils or mouth detail. Fine. One nit: the `strict.notes` are shown once at page level, which is fine.
4. Mutations (section.test.ts, 13 tests):

| Mutation | Result |
|---|---|
| (a) `** n` to `** 1` | killed (3 tests: ellipse property, large-exponent property, head) |
| (b) remove hull gate | killed (subset property, large-exponent property) |
| (c) swap front/side run roles | killed (4 tests) |
| (d) drop 1e-9 | survives |
| (e) one run across the whole row | killed (two-run test) |
| (f) top before rounding | equivalent: the gate is the full hull including top, so not a distinct mutation |
| (g) `<= 1` to `< 1` | survives (also with the tolerance removed) |

5. Properties at numRuns 3000 on the copy (random masks, several runs per row, non-square grids with nx, nz different from frame widths, optional top, two random exponents): subset, monotone in exponent, equals hull at 1000. No failures.
6. Browser: Head 111904 vs 88140 (diff 23764, correct). Steps 2 views 248 vs 196 (52). Steps 3 views 218 vs 179 (39). Squircle 104124 (7780), Near box 110976 (928), slider 2.5 gives 94824 (17080). All arithmetic correct. Camera presets move both panels. Real mouse drag on the left moves the right and drag on the right moves the left. Idle screenshots are identical 300 ms apart (no jitter). Console: no errors or warnings. Tooltips follow "Name: short plain action." Buttons are at least 40 px tall, slider 40 px, labels 18 px, paragraphs 17 px. The range input reports a 13.3px font, which is not visible text.
7. VoxelView sync: `applyingRef` suppresses echo inside the pose effect. Same-pose check stops a loop. No loop seen. The one fault is the iso reset above.
8. `npm test` 119 passed, `npm run typecheck`, `npm run build`, `npm run check:deps` all passed (run by me).
9. R1: no network, fetch, or AI code in the new files.
10. 3379cd1 edits confirmed: `docs/fixtures/head-fixture-log.md` wording changed, and `App.tsx` shows the limitation under the description.
