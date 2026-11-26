# Task 9 review: extraction spike and mesh
Done by a separate reviewer agent after commits 5ba4267 and 16f3789 (not by the coder). Verdict: **approved**, no blockers, six minor findings and notes.
Commit 16f3789 only adds the design section 9 and 10 text and two lines of coder notes (checked with `git diff`). It changes no code.

## Requirements, one by one
| Req | Result | Evidence |
|---|---|---|
| R8.1 outward winding | met | My own checker (below) compares every triangle with the expected exposed faces as lattice-corner quads, orientation included: 4000 random grids up to 6x6x6, 0 mismatches. The in-repo winding property test also passes. |
| R8.2 finite, valid indices, no zero-area | met | `allFiniteAndInRange`, `minTriangleArea` in `mesh.test.ts` property test (400 grids). |
| R8.3 closed on cube, stepped, head, with boundary contact | met as written | The glossary says every edge is shared by exactly two triangles. `pinchedEdgeCount` is 0 on cube, stepped (two and three views) and head v1 and v2 at every resolution I tried: 8, 16, 33, 64 for cube and stepped; 16, 24, 32, 33, 48, 64, 96, 128, 256 for both heads. All were manifold (`edgeReport`). Head 256: 628,560 triangles (v2). The watertight/manifold split does not weaken R8.3; the fixtures are strictly manifold. |
| R8.4 edge, corner, thin rules | met | Hand-count tests: edge-touch 16 v/24 t, corner-touch 16/24, plate kept. Fan table spot checks. |
| R8.5 empty mesh | met for the mesher | `buildMesh` returns `EMPTY_MESH`. The preview and export messages belong to later tasks. |
| R8.6 identical data | met | Byte-equality property test (100 grids). Mesher has no randomness or map-order dependence in the output. |
| R8.7 spike before face counts | met, see findings 4 and 5 | `spike.md`, `spike-results.json`, 3 screenshots. Face counts are asserted only in `mesh.test.ts`, after the choice. |
| R7.1 / R7.6 | met | Reproduced `realMesher` numbers (below). |
| R7.4 | met | `buildMesh` counts faces, calls `assertTriangleCount`, then allocates. Test spies on Float32Array, Uint32Array and Int32Array and sees none. Mutation (f) fails 2 tests. `assertTriangleBudget` is no longer called by the mesher (it calls the shared `assertTriangleCount`); the same check, one count. No pipeline exists yet to wire it into. |

## Self-touch limit
- Documented in design section 10, `spike.md`, `coder-notes.md` and tested (`SELF-TOUCH rule`). Honest and adequate for the fixtures.
- The claim "never occurs on the fixtures" is true (pinched edges 0, see above).
- Beyond the fixtures: 4000 random grids (dims 1..6, density 0.15 to 0.85): 500 non-manifold, **0 not watertight**, **0 grids with duplicate edges outnumbering pinched edges**, 0 non-manifold grids with no pinched edge. Structured shapes (diamond ring, diagonal stairs, 3D corner stairs, chess 2D, spiral, edge plates, filled tube): all watertight and manifold.
- I also built 3000 random front+side hulls and 3000 front+side+top hulls through the real `reconstructHull` (most had pinched edges): **0 non-manifold, 0 not watertight**. For front+side input this is expected: the four cells around any edge include two that are decided by one view alone, so the sheets cannot join around both ends. So the limit does not hit the normal input. It is not proven for three views.
- "Non-manifold edges never outnumber pinched edges" is true but weak. Only a pinched edge can carry four triangles, so the bound is close to a tautology. The real content is the test "no pinched edge implies manifold", which is good (my search agrees).

## Mutations (on an exported copy of 16f3789; every mutant run against `mesh.test.ts`)
| Mutation | Killed? | Tests failed |
|---|---|---|
| a swap the two ORDER tables | yes | 15 |
| b skip the `around.length === 4` branch | yes | 3 (checkerboard, self-touch, random watertight) |
| c one fan per corner | yes | 4 |
| d drop the +y face emission | yes | 20 |
| e base1 for all corners (base index only) | yes | 18 |
| e2 base1 and pattern from the high layer | yes | 18 |
| f remove `assertTriangleCount` | yes | 2 |
| g `edgeReport` unbalanced always 0 | **SURVIVED** | 0 in `mesh.test.ts`; also 0 in the full suite (161 pass) |
| h `pinchedEdgeCount` ignores z edges | yes | 1 (property test) |
Mutation g survives because no test feeds `edgeReport` a mesh with a hole. I checked by hand that the real function reports `unbalanced: 3, watertight: false` for a cube with one triangle removed, so the code is right and the test is missing (finding 3).

## Performance (my run, Node 22, warm: 3 warm-up calls, 7 timed, head v2)
- 128^3: median 52 ms (50 to 55), 156,544 triangles, 78,274 vertices.
- 256^3: median 1295 ms but min 386 ms, max 1703 ms (garbage collection noise), 628,560 triangles. The coder's 0.55 to 0.63 s sits inside that spread.
- Coder's 161 ms at 128^3 comes from the cold spike run; it is not a warm figure.

## Memory (`npm run measure:limits` once, tracked file restored)
Vertices, triangles and mesh MB are identical: checkerboard 58^3 gives 780,448 v, 1,170,672 t, 22.3 MB; head 256^3 gives 314,282 v, 628,560 t, 10.8 MB. Times differed (45 vs 66 ms and 486 vs 629 ms). The bound "0.667 vertices per triangle is the worst case" is correct: every vertex has at least 3 faces, so V <= 4F/3 = 2T/3, and the checkerboard reaches it. Design's statement that OBJ text will dominate is a forecast (OBJ needs about 20 to 30 bytes per vertex and triangle line, so about twice the 22 MB), labelled as for task 10 to measure; reasonable. `peakRssMB` in the same file (about 129 MB) is a process-wide high-water mark, not the mesher's own peak, so only the directly computed buffer sizes are evidence (finding 6).

## Spike
- Same occupancy for all three methods, same machine, median of 3 to 5, yes. B is labelled "marching tetrahedra, stand-in for marching cubes" in the table, in code and in the notes. Honest.
- Screenshots match the table: A 19,062 v / 38,120 t, B 66,624 / 133,244 (3.5x), C 19,062 / 38,120 at 64^3.
- Reproduced `npm run spike:extraction` (90 s): triangles, manifold flags and volume ratios identical; times higher for all methods (A 128^3 233 ms, B 11.1 s, C 2.3 s) but same order. File restored.
- Build: `npm run build` emits only index.html, compare.html and assets; no spike.html. `src/` imports nothing from `tools/` (grep). `tools/spike/page.tsx` imports `src` only.
- Decision for A is justified by exactness (volume ratio 1, exact bounds) and triangle count. See finding 4 on the speed claim.

## Commands I ran
`npm test` (11 files, 161 tests pass), `npm run typecheck`, `npm run build`, `npm run check:deps` (13 packages, OK), `npm run spike:extraction`, `npm run measure:limits`; my own scratch tests in an exported copy. Both tracked JSON files were restored with `git checkout`; `git status` is clean. The copy was removed; the empty git-ignored folder `scratch/rv9` could not be deleted (Windows says busy) and can be deleted by hand.
R1: `package.json` changes only a script; no dependency added; no network call in new code (grep); no AI.

## Coder-notes claims
Checked and true: 161 tests, 26 mesh tests, build output, memory numbers, the incomplete first commit (design sections arrived in 16f3789), vertex 0.667/triangle. Not verifiable by me: shell cleanup counts. The list of mistakes matches the code (winding tables, 2.8 s version).

## Findings
1. minor, `src/reconstruction/mesh.ts` lines 7-9: header says "Every edge then belongs to exactly two triangles, so the mesh is closed ... for any occupancy". This is false for self-touch and contradicts design section 10. Same sentence in design section 10's "Each vertex position gets one vertex per group..." bullet. Fix the wording to "watertight for any occupancy, manifold unless self-touch".
2. minor, `mesh.ts`: `buildMesh` does not validate `size` (NaN, zero or negative size gives NaN positions, zero-area or inverted triangles). Safe today because `reconstructHull` supplies a validated size; add a guard when the mesher gets a second caller.
3. minor, `meshCheck.ts` `edgeReport`: mutation g survives. Add a test with a mesh missing one triangle (expect `watertight` false) and a flipped triangle.
4. minor, spike fairness: A was rewritten twice for speed while B and C are unoptimised prototypes (JS arrays, Map dedup). "50 times faster" and "fastest" in `spike.md` and design section 10 mostly measure implementation effort; C is the same complexity class as A. The decision still stands on exactness and triangle count. Add a one-line caveat.
5. minor, spike memory: `spike.md` has no memory column. The JSON has `meshMB` (valid) and `arrayBufferDeltaMB` (noisy, negative values). Only head 64^3 has screenshots; no cube or stepped screenshots.
6. note: the weak "never outnumber" bound (above) and the process-wide `peakRssMB` in measurements.json. Not blockers.

No blocking findings.
