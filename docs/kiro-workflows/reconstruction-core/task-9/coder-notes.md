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

## After the review (commits `5ba4267`, `16f3789`)
Verdict: **approved**, by a separate reviewer agent, run after the commits. No blockers, 4 minor findings, 2 notes.

What the reviewer reproduced and added:
- An independent face-by-face checker in scratch: the mesh's triangles map to exactly the expected quads of lattice-corner positions, with correct orientation.
- 4,000 random grids: 0 not watertight, 0 non-manifold without a pinched edge. **6,000 random hulls built from front and side (and top) silhouettes through `reconstructHull`: 0 non-manifold.** So the self-touch case does not appear to arise from real silhouette input, which fits the fixtures having no pinched edges at any resolution tried (8 to 256).
- Mutations (a) to (h): all caught except (g) (`edgeReport` with `unbalanced` forced to 0).
- Warm timings: 52 ms at 128^3; 256^3 median 1.3 s with a 386 to 1,703 ms spread from garbage collection. My 161 ms at 128^3 was from the cold spike run.

Follow-up (small, made after the review; covered by the Task 10 review):
1. Minor: the `mesh.ts` header and a design section 10 bullet still said every edge is in exactly two triangles "for any occupancy". Reworded: always watertight with the exact volume, manifold except in the self-touch case.
2. Minor: `buildMesh` did not validate `size`. It now rejects a zero, negative or non-finite width, height or depth by name (new test).
3. Minor: mutation (g) survived because no test fed `edgeReport` a broken mesh. Added three negative controls (one triangle removed, one triangle flipped, an edge in four triangles). I re-ran the mutation myself: it now fails two tests.
4. Minor: `spike.md` now says the speed comparison favours A because A was optimised twice and B and C are naive prototypes, that there is no peak-memory column, and that screenshots are for the head at 64^3 only.
5. Notes left as they are: "non-manifold edges never outnumber pinched edges" is close to a tautology (the useful test is "no pinched edge implies manifold", which stays); `peakRssMB` in the measurements file is process-wide, so only the directly computed buffer sizes support the memory claim.

Checks after the follow-up: `npm test` (165), `npm run typecheck`.
