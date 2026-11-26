# Task 11 review (commit 65fcaee, plus Task 10 follow-up in 359558c)

Done by a separate reviewer agent after the commit. Browser: Playwright library with installed Chrome (SwiftShader GL), against the dev server on :5173. I did not use the Playwright MCP. I edited no tracked source. Mutations ran on a `git archive` copy, now deleted.

**Verdict: changes requested.** One blocker: missing screenshots. The code is sound.

## Blocker
1. **Required screenshots missing** (`screenshots/`). The acceptance asks for head and stepped, solid and wireframe, from front, side and top (12 images). Present: head solid 128 front, left, top. Missing: head wireframe (no image at all), stepped solid front/side/top, stepped wireframe front/side/top. `c-steps2-reset.png` and `c-steps2-wire.png` are at the starting angle only. Add the 9 missing images.

## Minor
- Ear fins (coder-notes point 2). Mechanism confirmed in `section.ts` lines 70-101: per height row, the front run (ear: narrow `a`) is paired with the side run (whole head depth, `b`). The ellipse `|(i-cx)/a|^n + |(k-cz)/b|^n <= 1` becomes a thin lens spanning the full depth. The coder's description is accurate. It understates one fact: the **strict hull already has the same full-depth ear slab**, because the strict rule is front extent times side extent per row. It is visible in the strict iso view (slab at the left) and in the top view as a faint ridge. Rounding turns the slab into a lens. Checkpoint C should be told the fins come from two views, not from the assumption. Top view of the assumed hull shows ears sticking out past the head ellipse as thin vertical strips, matching the notes. Nothing wrong on the strict side: no inverted faces, gaps, z-fighting or hidden arrows seen in iso, top and the committed screenshots.
- Notes say dragging was untested. I tested it (below); it works.

## Reproduced myself
- `npm test`: 12 files, 177 passed. `npm run typecheck`: clean. `npm run build`: dist has `index.html`, `compare.html`, `assets/`, `examples/` (public silhouettes, no other page). `npm run check:deps`: allowlist OK (13 packages).
- Both pages, every fixture (`/`: Head, Steps 2, Steps 3, Cube; compare: Head, Steps 2, Steps 3), every camera preset, Solid and Wireframe, grids 64/96/128/64: no console errors. Only four Chrome "GPU stall due to ReadPixels" driver warnings (from `preserveDrawingBuffer` with software GL). No requests outside localhost (R1). No new dependencies (three, react, react-dom only).
- Counts: head 128 strict 894,054 voxels / 156,544 triangles (78,274 vertices on `/`); assumed exp 2: 702,678 / 146,936. 64: 111,904 / 38,120 strict, 88,140 / 34,496 assumed. 96: 376,752 / 86,600 and 296,232 / 80,072. Steps 2: 248/592 vs 196/564. All match the notes.
- Drag: dragging canvas 0 changed canvas 1 and the reverse. Linked.
- Exponent change after rotating: strict canvas byte-identical, so the camera is kept (resetKey is the fixture id only). Grid change after rotating: camera kept too, which is reasonable since the size and radius stay the same. A fixture switch resets the camera.
- Disposal: counting live WebGL buffers (createBuffer minus deleteBuffer) gave 16 initially, 16 after 20 exponent changes plus fixture switches, and 16 after 10 solid/wireframe toggles. No growth. I did not read `renderer.info` (not exposed).
- Timing of the 128 grid click (software GL, includes the wait): about 0.57 s on `/`, 1.1 s on compare. Consistent with the notes' "noticeable pause". No loading state; that is Task 12.
- Task 10 follow-up: mutation `LINES_PER_PART = 10` fails "parts join to the same text..." (the pinned `toBe(20_000)`). Mutation sanitiser back to `/[\r\n]+/` fails "the source line strips every kind of line break". Both tests do their job.

## Code reading, `MeshView.tsx`
- Flat shading: Three computes face normals from screen-space derivatives in the fragment shader, so indexed shared vertices give correct per-face normals. Confirmed visually (terraced faces, no smoothing).
- Wireframe: `WireframeGeometry` de-duplicates edges; at 128^3 about 235k edges, about 6 MB. Source geometry disposed immediately (line 137). Group is cleared on rebuild.
- Effect order: mount, mesh (sets `radius`), resetKey, request, pose. The camera is placed after the radius is known. Same pattern as the reviewed VoxelView. `applyingRef` guards pose echo.
- Light is on the camera and the camera is added to the scene (line 83), so it works. ResizeObserver disconnects, controls disposed, renderer disposed, canvas removed.
- `VoxelView.tsx` is gone; `git grep VoxelView` finds only old notes.

## UI rules
Text 17-18px, buttons 52px min, icons 34px, tooltips "Name: short plain action.". The wide-nose warning is near the top of both pages. The no-eye-sockets sentence is on both. The assumed panel is labeled "Your assumption ... Not recovered shape." Nothing claims adoption is decided; the notes say Checkpoint C is Ramsi's.

## Coder-notes claims
All counts, limits and the parallel-call mistake are credible; typecheck, tests and build pass now. The limits section is accurate (perspective camera, main-thread rebuild, no export/depth yet).
