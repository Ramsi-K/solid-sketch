# Coder notes: Spec 6 (reconstruction-quality), task Q4 (S3 continuous rounded field)
Stage 1, pure code, not wired. Shipped app, worker and UI unchanged. The extractor is the S2 surface nets (`extractSurfaceNets`); `task-Q3/s2-result.md` found marching cubes not justified on its own. S1 (marching cubes, Q3b) is shown beside it in the renders, not used for S3.

## What was built
- `src/reconstruction/roundField.ts` (new, pure, no dependency): `roundField` (field only), `reconstructRound` (field + surface nets), `rowRunExtents`.
  - Run extents per height row are real numbers: zero crossings of the per-view signed distance (`distance.ts`) along the row at the voxel row's own continuous height.
  - The superellipse value f = |xn|^n + |zn|^n - 1 becomes a signed distance estimate f / |grad f| in model units, clamped at the run's smaller half width.
  - Field = max(that value, strict hull field), where the hull field is built with the same per-view tables as Smooth (distance). So the result is always inside the strict hull. Optional light smoothing reuses `sigmasFor` and `gaussianSmooth` of `field.ts`; the outer layer is forced outside again.
  - Labeled `ASSUMED_ROUND_LABEL`, with a note. The rounded shape is an assumption, separate from the strict hull.
- `src/reconstruction/distance.ts`: `sampleField` is now exported. No other change.
- `tools/quality/candidates.ts` (`runS3`), `tools/quality/s3.test.ts` and script `quality:s3` (same inputs, metrics and gates as the S2 run, plus a "no smoothing" setting and the S2 value of the same setting in each row), `exportRenderData.test.ts` (adds S1, S2, S3 and S3 smoothed tiles, smoothing physical 0.016), `capture.mjs` (output folder argument, wider viewport).

## Tests (run)
- `src/reconstruction/roundField.test.ts`: 17 passed.
  - Axis-aligned ellipsoid (three cases plus an 8-run fast-check over semi-axes and grid size 16 to 28): every voxel center farther than half a voxel from the surface has the correct sign, and every surface vertex is within half a voxel of the ellipsoid, volume ratio 0.93 to 1.07. This is a special case that satisfies the exponent-2 assumption (each slice of an axis-aligned ellipsoid is an ellipse with the front and side half widths). It tests the implementation and says nothing about other shapes; three silhouettes do not determine a shape in general.
  - Sub-pixel extents: a rectangle gives the whole-pixel edges; two runs give two extents; a slanted edge is followed within one pixel and never moves backwards; a row outside gives none.
  - Generated silhouettes (25 runs each): field never below the Smooth (distance) hull field; raising the exponent never removes an inside sample and stays inside the hull; mirroring front and top mirrors the field (tolerance 1e-4); determinism (identical bytes).
  - Smoothing: radius 0 unchanged, outer layer outside, physical sigma = radius / spacing, surface finite, watertight, positive volume with and without smoothing. Also the label, an exponent below 1, a negative radius, the voxel limit, and an empty intersection.
- Metric property tests use known nearest-distance geometries in `tools/quality/metrics.test.ts` (Q1); none added here.
- Full validation (run once, after the last code change): `npm test` 33 files, 343 tests passed; `npm run typecheck` clean; `npm run build` passed; `npm run check:deps` OK (13 packages).
- Build output (inspected): `dist/` holds `index.html`, `compare.html`, `examples/`, `assets/`. No render page, and no `roundField` code (searched for its note, function name and the page title).
- Existing hashes: `results-s3.json` `hashCheck.allUnchanged` is true (s0, blocks, smooth at 64 and 128, six shapes, against the Q1 hashes), run after `sampleField` was exported.

## Results (run; `results-s3.json`, `sheets/<shape>-<64|128>.png`)
Settings: none, physical 0.008, 0.016, 0.024, voxels 0.5, 1, 1.5. 84 cells. One run per cell; run took 565 s on this machine.
- 95th percentile normal angle against the reference, degrees, S3 / S2 / S0 (128, physical 0.016): torso 33.7 / 31.9 / 60.5, head 27.1 / 28.2 / 47.3, bottle 15.7 / 18.5 / 29.7, mug 29.0 / 29.9 / 42.1. At 64: torso 33.5 / 31.3 / 55.9, head 28.3 / 28.8 / 43.9, bottle 19.1 / 20.7 / 29.2, mug 29.0 / 29.3 / 43.8. S3 beats S2 on head, bottle and mug and loses slightly on torso. The difference is small compared with the gap to S0.
- No smoothing (S3 alone), 128: torso 60.9 (S0 60.5), head 34.1 (47.3), bottle 8.9 (29.7), mug 38.0 (42.1). So continuous sampling alone removes the quantisation on the bottle (round, the assumption fits) and does not help the torso, whose terraces remain in the render (horizontal bands on the body, steps at the shoulders). It does not remove the cause of every ridge, as the spec warned.
- Gates (organic, R7.1, against Q1 S0, same definitions as Q3): at 128, physical 0.016 is the only setting that passes every computed gate; at 64 no setting does. Failures by gate: outline (mug in most settings, head and torso at 0.024 and some at 64), validity (below), no topology, thin-part or volume failures at physical 0.008 to 0.016. Surface gate (lower normal angle on at least three of four): passes in every setting.
- Validity (organic): non-manifold but closed and consistently wound in torso 64 (physical 0.008, voxels 0.5), torso 128 (none, voxels 0.5), head 128 (none). S2 had one such organic cell. This is the checkerboard-face defect of Q3, more frequent with S3 at light smoothing. Not tested with marching cubes on the S3 field. Chair (diagnostic) fails in 9 cells.
- Axis-aligned share (diagnostic, decides nothing): S3 and S2 are close; for example torso 128 physical 0.016, 0.088 against 0.069, bottle 0.246 against 0.235.
- Cost at 128, physical 0.016: 2.5 to 3.5 s per run (this machine, contended), typed arrays at most about 23 MiB. Triangle counts are in the render labels (S3 smoothed 185,932 against S2 185,416 for torso 128). Budget 512 MiB.
- Renders (inspected: torso-128 and bottle-128 only; the other ten sheets were produced by the same code and not opened). Columns: reference, S0, Blocks, Smooth, S1, S2, S3 no smoothing, S3 physical 0.016. S3 smoothed looks like S2. S3 unsmoothed on the torso is visibly banded and notched at the shoulders. On the bottle it is nearly smooth, with a faint ring at the shoulder.

## Limits
- Sub-pixel extents come from the distance of a binary mask, so on slanted edges they step in about half pixels; within half a pixel of a horizontal edge the extent shrinks (same behavior as the existing Smooth (distance) tables).
- Gates on mechanical shapes are diagnostics. Visual gates are Ramsi's. Outline limit 0.008 is Ramsi's to set; the mug side view is already over it in S0.
- Not done by design: local depth (Q5), real drawings, app integration, marching cubes on the S3 field.
