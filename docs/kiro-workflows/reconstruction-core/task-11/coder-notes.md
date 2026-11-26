# Task 11: Mesh viewer and surfaced head preview

Written by the orchestrator session. The independent review is `review-round-1.md` and `review-round-1.json` (first pass) and `review-round-2.md` and `review-round-2.json` (follow-up) next to this file. This review also covers the two small post-review edits to Task 10 in commit `359558c` (`sanitizeComment` for every line separator, and the exact part-count test). **Checkpoint C** (Ramsi's usefulness decision) comes after the review.

## Done
- `src/preview/MeshView.tsx`: a Three.js viewer for a `Mesh`: solid (flat shaded) or wireframe, orbit, camera presets Front, Left side, Top, Isometric (the (1, 1, 1) direction) and Reset (the starting angle), optional shared pose for linked views, axis arrows and the volume box. The key light rides with the camera so every side stays readable. It never changes the mesh. GPU resources are freed on every rebuild and on unmount.
- `src/ui/viewControls.tsx`: shared camera, shading and head-grid buttons (34 px icons, tooltips "Name: short plain action.").
- `src/ui/App.tsx` (`/`): now the surfaced strict hull with a mesh vertex and triangle count, solid and wireframe, and a 64 / 96 / 128 grid choice for the head.
- `src/ui/Compare.tsx` (`/compare.html`) **stage 2**: strict hull and assumed round section, both surfaced, linked cameras, exponent slider, solid and wireframe, head grid choice. The head's wide-nose limitation stays at the top.
- `src/ui/fixtureCatalog.ts`: `loadFixture(id, headResolution)` with `HEAD_RESOLUTIONS = [64, 96, 128]`.
- `src/ui/VoxelView.tsx` removed: the cube view is replaced by the surfaced viewer, as the task says. Checkpoint A and B evidence stays in the Task 6 and 7 screenshots.

## Browser check (Playwright MCP, Chromium, 1500x1100). No console errors or warnings.
Screenshots in `screenshots/`:
- `c-head-64-reset.png`, `c-head-128-reset.png`: both meshes from the starting angle at 64^3 and 128^3.
- `c-head-128-front.png`, `c-head-128-left.png`, `c-head-128-top.png`: front, left side and top at 128^3.
- `c-steps2-reset.png`, `c-steps2-wire.png`: stepped fixture, two views, solid and wireframe.
- `c-main-head.png`: the single preview page.
- Counts on the page at 128^3: strict hull 894,054 voxels and 156,544 triangles; assumed round section 702,678 voxels and 146,936 triangles. Stepped: 248 voxels and 592 triangles against 196 and 564.

## What looking at the surfaced meshes showed (for Checkpoint C)
1. **The strict hull reads as a head, but a blocky one.** From the front and side it matches the drawings. From above it is a rectangle with rounded corners, and the nose is a ledge as wide as the face. The surface is terraced (one step per voxel row), as the Task 9 spike showed.
2. **The assumed round section gives a rounder skull, jaw and neck, but the ears turn into fins.** At ear height the front view has three runs (ear, head, ear). Each ear run is narrow, but the side view gives it the full depth of the head at that height, so each ear becomes a thin blade running from the back of the head to the front. It shows as blades in the isometric view, as stripes beside the head from the top, and as a horizontal line in the side view (`c-head-128-reset.png`, `c-head-128-top.png`, `c-head-128-left.png`). Design section 7 predicted "ears become tubes"; the result is worse than that prediction.
3. **On the boxy stepped fixture, rounding damages the shape**: corners of every slice are cut (196 voxels against 248).
4. Neither version recovers eye sockets, nostrils or the mouth. The page says so.

I am not deciding adoption. That is Ramsi's call at Checkpoint C.

## Limits
- Perspective camera with a 35-degree field of view. "Isometric" is the isometric direction, not an orthographic projection.
- The head grid buttons rebuild the hull, the section and both meshes on the main thread. At 128^3 that is a noticeable pause (a few hundred ms); the worker is Spec 3.
- No depth slider, export button or stale state yet (task 12).
- I did not test dragging on the new viewer. The pose sync code is the same as the reviewed `VoxelView` code.

## Mistake
- Two of my tool calls ran in parallel (a `git rm` plus checks, and the new `Compare.tsx`), so the first check result could have been from before the rewrite. I re-ran typecheck, tests and the build afterwards to be sure.

## Checks run
- `npm test`: 12 files, 177 tests. `npm run typecheck`, `npm run build`, `npm run check:deps`.

## After review round 1 (commit `65fcaee`)
Verdict: **changes-requested**, by a separate reviewer agent, run after the commit. One blocker, two minor findings, one note. The code was judged sound.

The reviewer also tested what I had not: **dragging** works in both directions on the compare page, and the counts on the page match the reconstruction. The 128 grid click took about 0.57 s on `/` and 1.1 s on `/compare.html` (software GL in the reviewer's run).

Follow-up:
1. **Blocker fixed: 9 of the 12 required screenshots were missing**, the same kind of gap as the Task 6 review. Added with one scripted Playwright MCP run on `/compare.html` at 1500x1100:
   - Head, wireframe, 64 grid: `c-head-64-wire-front.png`, `c-head-64-wire-left.png`, `c-head-64-wire-top.png`.
   - Stepped, two views, solid: `c-steps2-solid-front.png`, `c-steps2-solid-left.png`, `c-steps2-solid-top.png`.
   - Stepped, two views, wireframe: `c-steps2-wire-front.png`, `c-steps2-wire-left.png`, `c-steps2-wire-top.png`.
   - With the existing head solid front, left and top at 128, all 12 combinations exist. I looked at two of the new ones myself: the head wireframe from the side and the stepped solid from the top (the round section cuts the corners of each slice).
2. **Minor, correcting my own description of the ear fins.** I wrote that the assumed round section "turns each ear into a fin". The reviewer showed the strict hull **already** has the same full-depth ear slab: each ear's narrow front width times the head's full depth at that height. It is visible as a ridge in the strict hull's iso view and along its top-view rectangle. Rounding does not create the fin; it carves away the head around it, so the slab stands out as a lens-shaped blade. **For Checkpoint C: the ear fin is a two-view problem of the strict hull, made more visible by rounding, not caused by it.** The same mechanism makes the nose a full-width ledge.
3. Minor: "I did not test dragging" is now answered: the reviewer tested it and it works.
4. Note, not changed here: the grid buttons show no loading or stale state. Task 12 adds states.

Also covered by this review: the Task 10 follow-up in `359558c` (both mutations confirmed failing by the reviewer).

## After review round 2 (commit `2443d13`)
Verdict: **approved**, by a separate reviewer agent, run after the commit. All 12 screenshot combinations exist and show what their names say; the corrected ear-fin description is accurate; no source changed. Nothing from round 1 remains open.

**Checkpoint C is next: Ramsi decides usefulness from the surfaced meshes.** Spec 2 does not start before her decision is recorded in the DevLog.
