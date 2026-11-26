# Extraction spike (task 9, R8.7)

Three ways to turn the strict hull's voxel occupancy into a triangle mesh, run on the same inputs. Raw numbers: `spike-results.json` (`npm run spike:extraction`). Screenshots: `screenshots/` (dev-only page `spike.html`, not in the production build).

| Option | What it is | Code |
|---|---|---|
| A | One quad per exposed voxel face; at each lattice corner, one vertex per "fan" of faces that are joined through shared edges | `src/reconstruction/mesh.ts` (production) |
| B | Marching tetrahedra on the occupancy samples. A stand-in for the marching cubes family: it has no ambiguous cases, so it is closed by construction, and its output looks like marching cubes on a binary field | `tools/spike/marchingTets.ts` (spike only) |
| C | Naive surface nets: one vertex per mixed cell, at the mean of the crossing edge midpoints | `tools/spike/surfaceNets.ts` (spike only) |

Not compared: a full marching cubes table. Writing and checking its 256-case table was out of proportion for a spike whose question is "what does extraction alone give on a binary field". Marching tetrahedra answers that question.

## Results (Node 22.14, Windows, median of 3 to 5 runs)

Columns: median time, triangles, manifold (every edge in exactly two triangles), and mesh volume divided by the voxel volume (1 = exact).

| Case | Voxels | Pinched edges | A ms / tris / manifold / vol | B ms / tris / manifold / vol | C ms / tris / manifold / vol |
|---|---|---|---|---|---|
| cube 8^3 | 512 | 0 | 0.5 / 768 / yes / 1 | 6 / 2,880 / yes / 0.9888 | 2.2 / 768 / yes / 0.9568 |
| stepped 8^3, three views | 218 | 0 | 0.1 / 560 / yes / 1 | 4.6 / 1,756 / yes / 0.9767 | 1.8 / 560 / yes / 0.9151 |
| head v2 64^3 | 111,904 | 0 | 7.9 / 38,120 / yes / 1 | 407.8 / 133,244 / yes / 0.9996 | 210.6 / 38,120 / yes / 0.9985 |
| head v2 96^3 | 376,752 | 0 | 75.7 / 86,600 / yes / 1 | 3669.7 / 303,136 / yes / 0.9998 | 842.9 / 86,600 / yes / 0.9993 |
| head v2 128^3 | 894,054 | 0 | 161.3 / 156,544 / yes / 1 | 7998.8 / 548,032 / yes / 0.9999 | 1414.2 / 156,544 / yes / 0.9996 |
| edge-touch pair 3^3 | 2 | 1 | 0.1 / 24 / yes / 1 | 1.6 / 48 / yes / 0.5833 | 0.1 / 24 / **no** / 0.0741 |
| corner-touch pair 3^3 | 2 | 0 | 0.1 / 24 / yes / 1 | 0.5 / 48 / yes / 0.625 | 0.1 / 24 / yes / 0.0741 |
| self-touch ring 3^3 | 8 | 1 | 0.1 / 64 / **no** / 1 | 1 / 176 / yes / 0.7917 | 0.1 / 64 / **no** / 0.3729 |
| noise 20^3 density 0.45 | 3,605 | 2712 | 3.5 / 24,736 / **no** / 1 | 131.8 / 62,116 / yes / 0.9445 | 12 / 24,736 / **no** / 0.8478 |

Every method was watertight (no holes) and deterministic in every case.

## What the screenshots show
- **All three are terraced.** The occupancy is binary, so there is no information between voxels to smooth with. B's facets are cut at 45 degrees and C's edges are bevelled, but the stair steps of the strict hull are still there in both (`spike-head64-iso.png`, `spike-head64-left.png`).
- **B** costs 3.5 times the triangles of A for the same staircase, and was about 50 times slower on the head (408 ms against 7.9 ms at 64^3). Its one real advantage: it stays manifold on the self-touch ring and on random noise, where A and C do not. It also loses volume on small parts (an isolated voxel pair keeps 58 to 63%).
- **C** pulls the surface half a voxel inward everywhere. The head volume is close (0.9985 at 64^3), but small or thin parts lose most of their volume: an isolated voxel pair keeps 7% of its volume, and the stepped fixture is shrunk by half a voxel on two sides (bounds -0.469 instead of -0.5). It is also non-manifold where voxels touch along an edge.

## Decision: option A
1. **Exact.** Volume ratio 1 and exact bounds in every case. The mesh is the strict hull, nothing more or less, which keeps preview, export and the Blender check easy to verify.
2. **Fastest.** Head at 128^3: 161 ms (B 8.0 s, C 1.4 s). At 256^3, about 0.55 to 0.63 s.
   - Caveat (from the review): A was optimised twice during this task, and B and C are naive prototypes, so the speed gap overstates the difference between the methods. The decision does not rest on speed alone: exactness and the terracing result hold either way. The spike has no peak-memory column; the buffer sizes in design section 9 are computed directly. Screenshots are for the head at 64^3 only.
3. **Fewest triangles** (tied with C), and the worst real case is 0.667 vertices per triangle.
4. **Manifold on every fixture.** The one exception is documented below.

Smoothing is not an extraction choice on binary data. It needs either a smoothing pass on the mesh or a scalar field (for example a signed distance from the silhouettes), which is Spec 4. B and C would not have removed the terraces anyway.

## Difficult configurations under option A (R8.4), and the one limit
- **Edge-touch** (two voxels sharing only an edge): two separate cubes, 16 vertices, 24 triangles, manifold.
- **Corner-touch** (sharing only a corner): two separate cubes, 16 vertices, 24 triangles, manifold.
- **Thin features**: a one-voxel plate is kept, both sides are separate faces, manifold.
- **Self-touch (limit found during this spike):** a shape that loops around and touches itself along one lattice edge. The two diagonal cells at that edge are joined through the rest of the shape around both ends of the edge, so a single vertex per corner cannot separate the two sheets. The result is watertight with the exact volume, but that edge is shared by four triangles (non-manifold). A random search found it; the smallest example is an 8-voxel ring (`mesh.test.ts`, "SELF-TOUCH rule").
  - It never occurs on the cube, stepped or head fixtures (zero pinched edges). On random noise it does (94 duplicate edges on a 20^3 noise grid).
  - Tests assert that non-manifold edges never outnumber pinched edges, and that the mesh is always watertight with the exact volume.
  - Fixing it would need vertices placed per edge, not per corner (or splitting the shared edge), which is more code than this spike justifies. If a real drawing triggers it in Blender, it will show up in the Blender check (task 13).

## Mistakes and corrections during the spike
- My first fan rule failed 60 of 300 random grids. All 256 single-corner patterns were fine, so I shrank a failing random case to its smallest form and found the self-touch ring above. It is not a bug in the fan table: it is a property of per-corner vertices. I split the closedness check into "watertight" (no holes) and "manifold" (exactly two triangles per edge), and documented the limit instead of claiming every mesh is manifold.
- The first version of the mesher took 2.8 s at 128^3. Rewriting the inner loop removed per-voxel allocation; a second rewrite read corner patterns from small padded slices without bounds checks: 161 ms at 128^3 in the spike, 115 ms in a warm loop.
- During that rewrite I put the two winding tables in the wrong order, which turned every face inside out. The outward-winding property test caught it at once.
- A profiling run reported 5 s at 256^3. That was my profiling test hitting Vitest's 5-second timeout, not the mesher; timing the passes separately gave 0.55 s.
