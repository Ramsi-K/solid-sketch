# Task 9: Extraction spike and mesh

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file.

## Done
- **Spike** (R8.7): `spike.md` (decision and evidence), `spike-results.json`, `screenshots/`. Prototypes for B and C in `tools/spike/`, runner `tools/extraction-spike.test.ts` (`npm run spike:extraction`), dev-only page `spike.html` + `tools/spike/page.tsx` (not in the production build; `vite build` emits only `index.html` and `compare.html`). **Decision: option A, culled voxel faces.**
- **Mesher** `src/reconstruction/mesh.ts`: `buildMesh(occupancy, dims, size, { limits })`. A 256-entry fan table, built once, says how many vertices each lattice-corner pattern needs and which fan each face belongs to. Two passes: count vertices, then allocate and fill, keeping two lattice layers alive at a time. Empty occupancy returns `EMPTY_MESH`. Counter-clockwise winding from outside.
- **Triangle cap wired before any mesh buffer (R7.4):** `buildMesh` counts exposed faces, calls `assertTriangleCount`, and only then allocates. `limits.ts` gained `assertTriangleCount`; `assertTriangleBudget` now uses it.
- **Checks** `src/reconstruction/meshCheck.ts`: `edgeReport` (watertight and manifold separately), `pinchedEdgeCount`, `signedVolume`, `meshBounds`, `minTriangleArea`, `allFiniteAndInRange`. Written independently of the mesher.
- **Tests** `src/reconstruction/mesh.test.ts`: 26 tests. `tools/spike/spike.test.ts`: 2. Suite: 161 passing.
- **Memory re-measured with the real mesher (R7.1, R7.6):** `tools/measure-limits.test.ts` now has a `realMesher` section; design section 9 has the numbers.
- Design section 10 records the decision, the watertight/manifold split and the self-touch limit.

## What the tests prove
- Hand counts: 1 voxel 8 vertices and 12 triangles; face neighbours 12 and 20; edge-touch 16 and 24; corner-touch 16 and 24; 2x2x2 block 26 and 48; a one-voxel plate kept with both sides; a hollow 3x3x3 shell with inner and outer surfaces; a 3D checkerboard where every cube is separate. All manifold, exact volume.
- Fan table spot checks for single, face-adjacent, edge-diagonal and corner-diagonal patterns.
- Properties over 400 random grids of up to 5x5x5 (non-cubic): always watertight with the exact volume, finite, valid indices, no zero-area triangles, triangles = 2 x exposed faces; manifold whenever there is no pinched edge, and non-manifold edges never outnumber pinched edges; outward winding (a point just inside each triangle is filled and just outside is empty, 150 grids); byte-identical output (100 grids).
- Fixtures: cube (386 vertices = 9^3 - 7^3, 768 triangles, exact bounds), stepped with two and three views, head v2 at 48^3 and 64^3, head v1 (two separate pieces). All manifold with exact volume.
- Cap: a checkerboard over a small cap throws `LimitError` and constructs no `Float32Array`, `Uint32Array` or `Int32Array` at all; exactly at the cap builds and one less is rejected.

## Honest limits and mistakes
- **Self-touch is non-manifold.** A shape that touches itself along one lattice edge gets four triangles on that edge. Watertight and exact volume still hold. Not on any fixture. Documented in design section 10 and tested. Found by a random search after my first claim ("closed for any occupancy") failed on 60 of 300 grids.
- **The first mesher was slow** (2.8 s at 128^3). Two rewrites brought it to about 115 to 160 ms at 128^3 and 0.55 to 0.63 s at 256^3.
- During the rewrite **I swapped the winding tables**, which inverted every face; the outward-winding property caught it immediately.
- **A profiling run reported 5 s at 256^3**; that was Vitest's 5-second timeout in my profiling test, not the mesher.
- **The spike's B is marching tetrahedra, not marching cubes.** Stated in `spike.md`. On a binary field both give terraces.
- The shell-leak guard fired again during this task (28 of 32 shells). I ran the cleanup myself as Ramsi asked: 31 shells (60 processes) closed, count back to 2. The dev server survived.

- **My own commit was incomplete.** A patch script stopped on a stale anchor after it had already rewritten `spike.md`, and my chained command committed anyway, so commit `5ba4267` lacked the design section 9 and 10 updates. They are in the next commit. The review covers both commits. I now check the script's exit before committing.

## Memory with the real mesher
Worst real case under the cap, a 58^3 checkerboard: 1,170,672 triangles, 0.667 vertices per triangle, 22.3 MB of mesh buffers, 66 ms. The head at 256^3: 628,560 triangles, 0.5 vertices per triangle, 10.8 MB, about 0.63 s. The 3-vertices-per-triangle bound used for the cap is very conservative for option A; the OBJ text will dominate (task 10).

## Checks run
- `npm test`: 11 files, 161 tests. `npm run typecheck`, `npm run build` (emits only `index.html` and `compare.html`), `npm run check:deps`, `npm run spike:extraction`, `npm run measure:limits`.
