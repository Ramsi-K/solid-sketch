# Coder notes: Spec 6 (reconstruction-quality), task Q3

## What was built
- `src/reconstruction/field.ts` (new, pure, not wired): exact 3D signed distance of an occupancy grid (Felzenszwalb and Huttenlocher with a spacing per axis, as `distance.ts` does in 2D), separable Gaussian smoothing with a sigma per axis (kernel half width round(4 sigma), nearest-sample edges), physical and voxel-relative settings (`sigmasFor`: `radius / spacing_axis` or `radius` voxels), outermost layer forced outside. Padded (n+2)^3 layout of `distance.ts`. Sign convention: distance between voxel centers of different classes, so the zero crossing sits on the voxel face (as the offline experiment's field).
- `src/reconstruction/distance.ts`: the surface nets code moved, unchanged, into the exported `extractSurfaceNets(field, dims, size, limits)`; `reconstructSmooth` calls it. The only edit to an existing source file. Existing outputs are byte-identical (hash check below).
- `tools/quality/candidates.ts`: `runS2`. `tools/quality/s2.test.ts`: harness (six shapes, 64 and 128, physical 0.008, 0.016, 0.024 and voxel 0.5, 1, 1.5), gates against the Q1 S0 rows, hash check of s0, blocks and smooth. `package.json`: script `quality:s2` only.
- `src/reconstruction/field.test.ts`: R4 property tests (list below).
- Written S2 result: `docs/kiro-workflows/reconstruction-quality/task-Q3/s2-result.md`. Marching cubes (Q3b) not built.

## Tests (run)
- Exact distance equals brute force on random grids with anisotropic sizes (fast-check, 60 runs); known single-voxel distances 1, 2, 3 on a 1:2:3 spacing; concentric ball bounds.
- Constant field stays constant (random sigmas); impulse sums to 1 and is symmetric; negative, NaN and too large sigma rejected (a sigma of 5e-324 gave NaN before the fix; passes below 0.05 voxel now are skipped).
- Physical sigma = radius / spacing and doubles when the resolution doubles; voxel-relative is the same on every axis.
- Radius 0 leaves the inside set equal to the occupancy; border layer outside.
- Random fields: finite, valid indices, watertight, consistently wound. Manifold is not asserted on random noise: noise produces checkerboard faces (see the S2 result).
- Ball of radius R (concentric, known nearest distance) stays within one voxel of the sphere for both settings on an anisotropic grid and is manifold; nested balls give nested surfaces and increasing volume; physical smoothing shifts a sphere equally at 32 and 64, voxel-relative does not.

## Run
- `vitest run src/reconstruction/field.test.ts src/reconstruction/distance.test.ts`: 24 passed.
- `npm run quality:test` (metrics and reference tests, uses `candidates.ts`): 41 passed.
- `npm run quality:s2`: passed in 258 s; hash check unchanged for 36 existing candidate runs.
- `npm run typecheck`: clean. `npm run check:deps`: allowlist OK (13 packages).

## Not run
- `npm test` full suite, e2e, `quality:baselines` (Q1 data reused, not regenerated), renders of S2.
- No new dependency.
