# Checkpoint Q package: reconstruction quality (Spec 6, Stage 1)

Status: **Checkpoint Q is open and not ticked.** Ramsi decides go, change or stop. This file collects the Stage 1 evidence (tasks Q1 to Q4, with Q3b built) at resolutions 64 and 128. Nothing here starts Q5, the real-drawing evaluation or app integration.

Checkpoint text (`.kiro/specs/reconstruction-quality/tasks.md`): show the results tables and renders at 64 and 128, apply R7.1; Ramsi decides which candidate goes on, the outline tolerance, whether local depth is tested, and the control changes in the app.

## Contents

- 1. Candidates and where the data comes from
- 2. R7.1 gate outcome per candidate
- 3. Results tables at 64
- 4. Results tables at 128
- 5. Physical and voxel-relative smoothing
- 6. S2 result and Q3b
- 7. Renders (contact sheets)
- 8. Limits of the reference and of this evidence
- 9. Open questions for Ramsi

## 1. Candidates and data sources

| Candidate | What it is | Data file | Settings in the tables below |
|---|---|---|---|
| S0 | Rounded shapes on (exponent 2) + Smoothing Medium, the existing app path | `../results-baselines.json` (Q1) | none |
| Strict Blocks | Rounded off, no smoothing | `../results-baselines.json` | none |
| Smooth (distance) | existing distance path, a baseline for terraces only (R4.3) | `../results-baselines.json` | none |
| S2 | rounded occupancy → exact 3D signed distance → Gaussian field smoothing → existing surface nets | `../task-Q3/results-s2.json` | physical 0.016 and voxels 1 (all six settings are in the file and in section 2) |
| S1 | the S2 field → marching cubes (built in Q3b) | `../task-Q3b/results-s1.json` | all six settings in the file; section 6 |
| S3 | continuous rounded field (sub-pixel run extents, superellipse as a signed-distance value, maximum with the strict hull field), existing surface nets | `../task-Q4/results-s3.json` | none, physical 0.016 and voxels 1 (seven settings in the file) |

Six shapes: torso, head, bottle, mug (organic); crate, chair (mechanical). Height 1 model unit, tight frames, cubic grids at 64 and 128. One run per cell, on one machine. Wall times are single runs and some were taken with other work running (Q4 notes). All rows come from the JSON files; no value was re-run in this step.
The tables list every shape for every candidate shown. Mechanical rows are marked `(diag.)`: rounded or smoothed results on the crate and chair are diagnostics and gate nothing.

## 2. R7.1 gate outcome per candidate

R7.1 as applied here:

- Gates run on the organic path only (Rounded shapes on) on torso, head, bottle, mug, against S0 (`results-baselines.json`). Computed gates: validity, outline (boundary displacement p95 at most 0.008 model units in every view; the value is open for Ramsi), topology and thin parts, volume (missing at most 1 point above S0), surface (lower normal-angle p95 candidate→reference than S0 on at least three of four shapes). The visual gate is Ramsi's and is **not yet judged**.
- Mechanical shapes: only the strict Blocks occupancy and mesh hashes with Rounded off are checked for change. Rounded mechanical results are diagnostics and did not reject any candidate.
- Boundary displacement and projected area change are separate measures. Only displacement is gated. Area change is a diagnostic.
- The axis-aligned share is a diagnostic and decided nothing.

### Mechanical shapes: strict Blocks hashes

| Run | Blocks hashes against Q1 |
|---|---|
| Q3 (S2 run) | 4 of 4 unchanged (crate and chair Blocks, 64 and 128); all 36 s0, blocks, smooth entries unchanged: True |
| Q3b (S1 run) | 4 of 4 unchanged (crate and chair Blocks, 64 and 128); all 36 s0, blocks, smooth entries unchanged: True |
| Q4 (S3 run) | 4 of 4 unchanged (crate and chair Blocks, 64 and 128); all 36 s0, blocks, smooth entries unchanged: True |

The Q1 baseline run is the source of those hashes. `src/` changes since Q1 are new unwired modules, the move of the surface nets body into the exported `extractSurfaceNets`, and the `sampleField` export; the hash checks above show no output changed.

### Computed gates for the organic shapes, per candidate and setting

"none" means no organic shape fails that computed check. S0 is the reference for the comparisons and is shown with its own validity and outline results.

| Candidate (setting) | Res | validity fails | outline fails (p95 > 0.008) | topology fails | thin-part fails | volume fails | surface gate (≥3 of 4 lower normal p95) | all computed gates |
|---|---|---|---|---|---|---|---|---|
| S0 (reference) | 64 | none | mug | n/a | n/a | n/a | n/a | reference |
| S0 (reference) | 128 | none | mug | n/a | n/a | n/a | n/a | reference |
| S2 physical 0.008 | 64 | none | mug | none | none | none | pass (4 of 4) | fail |
| S2 physical 0.016 | 64 | none | head, mug | none | none | none | pass (4 of 4) | fail |
| S2 physical 0.024 | 64 | none | head, torso, mug | none | none | torso, bottle | pass (4 of 4) | fail |
| S2 voxels 0.5 | 64 | none | mug | none | none | none | pass (4 of 4) | fail |
| S2 voxels 1 | 64 | none | mug | none | none | none | pass (4 of 4) | fail |
| S2 voxels 1.5 | 64 | none | head, torso, mug | none | none | none | pass (4 of 4) | fail |
| S2 physical 0.008 | 128 | none | mug | none | none | none | pass (4 of 4) | fail |
| S2 physical 0.016 | 128 | none | mug | none | none | none | pass (4 of 4) | fail |
| S2 physical 0.024 | 128 | none | head, torso, mug | none | none | torso, bottle | pass (4 of 4) | fail |
| S2 voxels 0.5 | 128 | torso | mug | none | none | none | pass (4 of 4) | fail |
| S2 voxels 1 | 128 | none | mug | none | none | none | pass (4 of 4) | fail |
| S2 voxels 1.5 | 128 | none | mug | none | none | none | pass (4 of 4) | fail |
| S3 none | 64 | none | mug | none | none | none | pass (4 of 4) | fail |
| S3 physical 0.008 | 64 | torso | mug | none | none | none | pass (4 of 4) | fail |
| S3 physical 0.016 | 64 | none | head, mug | none | none | none | pass (4 of 4) | fail |
| S3 physical 0.024 | 64 | none | head, torso | none | none | none | pass (4 of 4) | fail |
| S3 voxels 0.5 | 64 | torso | mug | none | none | none | pass (4 of 4) | fail |
| S3 voxels 1 | 64 | none | mug | none | none | none | pass (4 of 4) | fail |
| S3 voxels 1.5 | 64 | none | head, torso, mug | none | none | none | pass (4 of 4) | fail |
| S3 none | 128 | head, torso | mug | none | none | none | pass (3 of 4) | fail |
| S3 physical 0.008 | 128 | none | mug | none | none | none | pass (4 of 4) | fail |
| S3 physical 0.016 | 128 | none | none | none | none | none | pass (4 of 4) | **pass** |
| S3 physical 0.024 | 128 | none | head, torso | none | none | none | pass (4 of 4) | fail |
| S3 voxels 0.5 | 128 | torso | mug | none | none | none | pass (4 of 4) | fail |
| S3 voxels 1 | 128 | none | mug | none | none | none | pass (4 of 4) | fail |
| S3 voxels 1.5 | 128 | none | mug | none | none | none | pass (4 of 4) | fail |
| S1 physical 0.008 | 64 | none | mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 physical 0.016 | 64 | none | head, mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 physical 0.024 | 64 | none | torso, head, mug | none | not recorded | torso, bottle | pass (4 of 4) | fail |
| S1 voxels 0.5 | 64 | none | mug | none | not recorded | none | pass (3 of 4) | fail |
| S1 voxels 1 | 64 | none | mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 voxels 1.5 | 64 | none | torso, head, mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 physical 0.008 | 128 | none | mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 physical 0.016 | 128 | none | mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 physical 0.024 | 128 | none | torso, head, mug | none | not recorded | torso, bottle | pass (4 of 4) | fail |
| S1 voxels 0.5 | 128 | none | mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 voxels 1 | 128 | none | mug | none | not recorded | none | pass (4 of 4) | fail |
| S1 voxels 1.5 | 128 | none | mug | none | not recorded | none | pass (4 of 4) | fail |

S1 rows were computed in this step from `results-s1.json` with the same definitions (Q3b did not recompute gates; S1 occupancy equals S2 occupancy in all 72 cells). Thin-part widths were not recorded for S1.

### Summary per candidate

| Candidate | 64 | 128 |
|---|---|---|
| S0 | reference. Own outline: fails (mug) at 64 and 128 | same |
| Strict Blocks | not gated (not a rounded candidate); crate and chair hashes unchanged | same |
| Smooth (distance) | baseline for terraces only (R4.3), not gated | same |
| S2 physical 0.016 | fails: outline (head, mug) | fails: outline (mug) |
| S2 voxels 1 | fails: outline (mug) | fails: outline (mug) |
| S3 none | fails: outline (mug) | fails: validity (head, torso); outline (mug) |
| S3 physical 0.016 | fails: outline (head, mug) | all computed gates pass |
| S3 voxels 1 | fails: outline (mug) | fails: outline (mug) |
| S1 physical 0.016 | fails: outline (head, mug) | fails: outline (mug) |
| S1 voxels 1 | fails: outline (mug) | fails: outline (mug) |

No candidate has been judged on the visual gate. In the S0 row, the mug side view already has a displacement p95 above 0.008 (0.0131 at 64, 0.0111 at 128), so any candidate built on the same rounded occupancy shares that outline result unless it changes the outline (S3 at physical 0.016 at 128 does).

Reading the table (facts only):

- The surface gate passes in every row (lower normal-angle p95 than S0 on at least three of four organic shapes; on all four except S3 with no smoothing at 128 and S1 voxels 0.5 at 64, which have three).
- At 128, S3 physical 0.016 is the only candidate and setting in the files that passes every computed gate. At 64, no S3 setting does (head and mug outline for physical 0.016).
- S2 fails the outline gate on the mug at both resolutions in every setting shown; the mug side-view value is the same as S0's (section 8).
- Validity failures (torso or head, closed but non-manifold, from checkerboard faces): S2 voxels 0.5 at 128; S3 physical 0.008 and voxels 0.5 at 64; S3 voxels 0.5 and no smoothing at 128. S1 has none.
- Physical 0.024 fails outline for S1, S2 and S3 and also volume (torso, bottle) for S1 and S2.

## 3. Results tables at 64

Candidate columns: S0, strict Blocks, Smooth (distance), S2 (physical 0.016, voxels 1), S3 (no smoothing, physical 0.016, voxels 1). S1 is in section 6 (its file has a reduced set of metrics). Reference: exact union of the Blender parts (`docs/fixtures/blender-<name>-model-union.obj`; the original for the crate). c→r is candidate to reference, r→c is reference to candidate. Surface distance is in model units, height 1.

#### Volume and surface error

| shape | candidate | IoU (exact ref) | extra % | missing % | surface dist p95 c→r | surface dist p95 r→c | normal angle p95 c→r (deg) | normal angle p95 r→c (deg) |
|---|---|---|---|---|---|---|---|---|
| torso | S0 (Rounded + Smoothing Medium) | 0.939 | 5.57 | 0.86 | 0.0251 | 0.0160 | 55.9 | 50.0 |
| torso | Strict Blocks | 0.857 | 16.68 | 0.01 | 0.0391 | 0.0249 | 75.5 | 72.6 |
| torso | Smooth (distance) | 0.856 | 16.77 | 0.00 | 0.0378 | 0.0281 | 60.3 | 49.4 |
| torso | S2 physical 0.016 | 0.940 | 4.76 | 1.52 | 0.0176 | 0.0173 | 31.3 | 37.7 |
| torso | S2 voxels 1 | 0.942 | 5.16 | 0.89 | 0.0197 | 0.0173 | 35.8 | 42.6 |
| torso | S3 no smoothing | 0.949 | 5.03 | 0.30 | 0.0249 | 0.0168 | 47.0 | 42.4 |
| torso | S3 physical 0.016 | 0.932 | 6.48 | 0.75 | 0.0211 | 0.0194 | 33.5 | 39.0 |
| torso | S3 voxels 1 | 0.936 | 6.14 | 0.62 | 0.0224 | 0.0191 | 37.1 | 41.4 |
| head | S0 (Rounded + Smoothing Medium) | 0.960 | 3.46 | 0.68 | 0.0180 | 0.0160 | 43.9 | 45.9 |
| head | Strict Blocks | 0.871 | 14.78 | 0.00 | 0.0564 | 0.0391 | 72.9 | 73.4 |
| head | Smooth (distance) | 0.871 | 14.75 | 0.00 | 0.0530 | 0.0422 | 40.8 | 43.6 |
| head | S2 physical 0.016 | 0.963 | 3.12 | 0.72 | 0.0159 | 0.0167 | 28.8 | 32.0 |
| head | S2 voxels 1 | 0.962 | 3.19 | 0.69 | 0.0166 | 0.0167 | 29.7 | 33.5 |
| head | S3 no smoothing | 0.968 | 2.83 | 0.49 | 0.0164 | 0.0157 | 31.3 | 34.8 |
| head | S3 physical 0.016 | 0.963 | 3.35 | 0.46 | 0.0164 | 0.0170 | 28.3 | 31.3 |
| head | S3 voxels 1 | 0.964 | 3.26 | 0.47 | 0.0165 | 0.0166 | 28.2 | 31.8 |
| bottle | S0 (Rounded + Smoothing Medium) | 0.990 | 0.85 | 0.15 | 0.0030 | 0.0030 | 29.2 | 30.5 |
| bottle | Strict Blocks | 0.957 | 4.50 | 0.00 | 0.0233 | 0.0145 | 68.9 | 71.7 |
| bottle | Smooth (distance) | 0.959 | 4.29 | 0.00 | 0.0224 | 0.0157 | 36.4 | 35.1 |
| bottle | S2 physical 0.016 | 0.981 | 1.01 | 0.88 | 0.0047 | 0.0057 | 20.7 | 26.2 |
| bottle | S2 voxels 1 | 0.989 | 0.79 | 0.37 | 0.0036 | 0.0044 | 17.1 | 19.4 |
| bottle | S3 no smoothing | 0.996 | 0.33 | 0.03 | 0.0011 | 0.0014 | 12.4 | 14.9 |
| bottle | S3 physical 0.016 | 0.980 | 1.34 | 0.68 | 0.0049 | 0.0051 | 19.1 | 23.4 |
| bottle | S3 voxels 1 | 0.991 | 0.62 | 0.24 | 0.0043 | 0.0043 | 15.6 | 18.0 |
| mug | S0 (Rounded + Smoothing Medium) | 0.968 | 1.21 | 2.06 | 0.0275 | 0.0196 | 43.8 | 45.0 |
| mug | Strict Blocks | 0.987 | 1.27 | 0.00 | 0.0167 | 0.0100 | 71.7 | 71.4 |
| mug | Smooth (distance) | 0.988 | 1.17 | 0.00 | 0.0137 | 0.0092 | 28.2 | 28.2 |
| mug | S2 physical 0.016 | 0.968 | 1.09 | 2.17 | 0.0208 | 0.0184 | 29.3 | 32.8 |
| mug | S2 voxels 1 | 0.967 | 1.12 | 2.23 | 0.0216 | 0.0190 | 29.4 | 34.0 |
| mug | S3 no smoothing | 0.975 | 1.14 | 1.34 | 0.0234 | 0.0174 | 34.9 | 39.3 |
| mug | S3 physical 0.016 | 0.976 | 0.93 | 1.54 | 0.0164 | 0.0157 | 29.0 | 32.4 |
| mug | S3 voxels 1 | 0.974 | 1.00 | 1.68 | 0.0176 | 0.0162 | 30.7 | 32.9 |
| crate (diag.) | S0 (Rounded + Smoothing Medium) | 0.788 | 0.00 | 21.19 | 0.1268 | 0.1900 | 89.9 | 72.7 |
| crate (diag.) | Strict Blocks | 1.000 | 0.00 | 0.00 | 0.0007 | 0.0007 | 0.0 | 0.0 |
| crate (diag.) | Smooth (distance) | 1.000 | 0.00 | 0.00 | 0.0011 | 0.0017 | 4.3 | 14.7 |
| crate (diag.) | S2 physical 0.016 | 0.787 | 0.00 | 21.28 | 0.1271 | 0.1927 | 74.7 | 62.3 |
| crate (diag.) | S2 voxels 1 | 0.787 | 0.00 | 21.29 | 0.1269 | 0.1928 | 73.9 | 61.4 |
| crate (diag.) | S3 no smoothing | 0.788 | 0.00 | 21.19 | 0.1280 | 0.1932 | 89.7 | 69.2 |
| crate (diag.) | S3 physical 0.016 | 0.789 | 0.00 | 21.10 | 0.1277 | 0.1933 | 76.9 | 68.3 |
| crate (diag.) | S3 voxels 1 | 0.789 | 0.00 | 21.09 | 0.1274 | 0.1934 | 77.1 | 67.3 |
| chair (diag.) | S0 (Rounded + Smoothing Medium) | 0.807 | 0.00 | 19.28 | 0.0137 | 0.0244 | 85.5 | 82.0 |
| chair (diag.) | Strict Blocks | 1.000 | 0.00 | 0.00 | 0.0069 | 0.0069 | 0.0 | 0.0 |
| chair (diag.) | Smooth (distance) | 1.000 | 0.00 | 0.00 | 0.0012 | 0.0018 | 18.6 | 22.3 |
| chair (diag.) | S2 physical 0.016 | 0.679 | 0.09 | 32.04 | 0.0175 | 0.0444 | 59.4 | 66.8 |
| chair (diag.) | S2 voxels 1 | 0.785 | 0.09 | 21.42 | 0.0146 | 0.0317 | 68.6 | 69.1 |
| chair (diag.) | S3 no smoothing | 0.796 | 0.00 | 20.44 | 0.0127 | 0.0284 | 73.1 | 78.8 |
| chair (diag.) | S3 physical 0.016 | 0.726 | 0.09 | 27.29 | 0.0150 | 0.0405 | 57.7 | 67.8 |
| chair (diag.) | S3 voxels 1 | 0.782 | 0.17 | 21.70 | 0.0121 | 0.0355 | 54.2 | 63.3 |

#### Boundary displacement (model units, front / side / top) and projected area change (%, front / side / top). Two separate measures.

| shape | candidate | displacement p95 | displacement max | area change % |
|---|---|---|---|---|
| torso | S0 (Rounded + Smoothing Medium) | 0.0043 / 0.0032 / 0.0030 | 0.0085 / 0.0076 / 0.0058 | 0.45 / 0.28 / 0.74 |
| torso | Strict Blocks | 0.0058 / 0.0043 / 0.0039 | 0.0097 / 0.0078 / 0.0068 | -0.31 / -0.11 / 0.18 |
| torso | Smooth (distance) | 0.0011 / 0.0011 / 0.0011 | 0.0071 / 0.0069 / 0.0043 | -0.08 / -0.06 / -0.05 |
| torso | S2 physical 0.016 | 0.0075 / 0.0054 / 0.0043 | 0.0263 / 0.0146 / 0.0075 | 0.20 / 0.35 / 0.43 |
| torso | S2 voxels 1 | 0.0065 / 0.0048 / 0.0030 | 0.0201 / 0.0140 / 0.0065 | 0.35 / -0.05 / 0.04 |
| torso | S3 no smoothing | 0.0011 / 0.0011 / 0.0011 | 0.0071 / 0.0069 / 0.0043 | -0.09 / -0.07 / -0.15 |
| torso | S3 physical 0.016 | 0.0065 / 0.0054 / 0.0043 | 0.0279 / 0.0183 / 0.0071 | 0.98 / 0.85 / 0.47 |
| torso | S3 voxels 1 | 0.0054 / 0.0043 / 0.0032 | 0.0230 / 0.0196 / 0.0065 | 1.16 / 0.23 / -0.16 |
| head | S0 (Rounded + Smoothing Medium) | 0.0043 / 0.0075 / 0.0045 | 0.0071 / 0.0268 / 0.0088 | 0.47 / 1.08 / 0.83 |
| head | Strict Blocks | 0.0055 / 0.0064 / 0.0057 | 0.0088 / 0.0226 / 0.0078 | 0.00 / 0.65 / 0.47 |
| head | Smooth (distance) | 0.0011 / 0.0011 / 0.0011 | 0.0054 / 0.0270 / 0.0054 | -0.05 / -0.02 / -0.05 |
| head | S2 physical 0.016 | 0.0048 / 0.0085 / 0.0069 | 0.0137 / 0.0445 / 0.0439 | 0.16 / 0.45 / 0.06 |
| head | S2 voxels 1 | 0.0047 / 0.0075 / 0.0058 | 0.0114 / 0.0382 / 0.0377 | 0.13 / 0.58 / 0.03 |
| head | S3 no smoothing | 0.0011 / 0.0011 / 0.0032 | 0.0054 / 0.0270 / 0.0054 | -0.11 / -0.03 / -0.17 |
| head | S3 physical 0.016 | 0.0054 / 0.0085 / 0.0061 | 0.0121 / 0.0500 / 0.0494 | 0.29 / -0.07 / -0.29 |
| head | S3 voxels 1 | 0.0043 / 0.0071 / 0.0044 | 0.0095 / 0.0400 / 0.0398 | 0.15 / 0.04 / -0.35 |
| bottle | S0 (Rounded + Smoothing Medium) | 0.0023 / 0.0023 / 0.0024 | 0.0073 / 0.0073 / 0.0030 | 0.59 / 0.59 / 0.70 |
| bottle | Strict Blocks | 0.0032 / 0.0032 / 0.0030 | 0.0061 / 0.0061 / 0.0044 | 0.24 / 0.24 / 0.41 |
| bottle | Smooth (distance) | 0.0011 / 0.0011 / 0.0000 | 0.0058 / 0.0058 / 0.0011 | -0.02 / -0.02 / 0.01 |
| bottle | S2 physical 0.016 | 0.0044 / 0.0044 / 0.0043 | 0.0131 / 0.0131 / 0.0054 | 1.36 / 1.36 / 1.41 |
| bottle | S2 voxels 1 | 0.0043 / 0.0043 / 0.0022 | 0.0084 / 0.0084 / 0.0022 | 0.95 / 0.95 / 0.35 |
| bottle | S3 no smoothing | 0.0011 / 0.0011 / 0.0000 | 0.0058 / 0.0058 / 0.0011 | -0.02 / -0.02 / 0.01 |
| bottle | S3 physical 0.016 | 0.0054 / 0.0054 / 0.0047 | 0.0125 / 0.0125 / 0.0054 | 1.64 / 1.64 / 1.48 |
| bottle | S3 voxels 1 | 0.0043 / 0.0043 / 0.0011 | 0.0078 / 0.0078 / 0.0022 | 0.93 / 0.93 / 0.18 |
| mug | S0 (Rounded + Smoothing Medium) | 0.0058 / 0.0131 / 0.0060 | 0.0103 / 0.0131 / 0.0102 | 0.39 / -0.29 / 1.57 |
| mug | Strict Blocks | 0.0073 / 0.0000 / 0.0078 | 0.0123 / 0.0000 / 0.0118 | -0.39 / 0.00 / 0.90 |
| mug | Smooth (distance) | 0.0015 / 0.0000 / 0.0015 | 0.0106 / 0.0053 / 0.0068 | -0.02 / -0.03 / -0.02 |
| mug | S2 physical 0.016 | 0.0058 / 0.0117 / 0.0058 | 0.0188 / 0.0117 / 0.0163 | 0.35 / 0.47 / 1.02 |
| mug | S2 voxels 1 | 0.0058 / 0.0131 / 0.0060 | 0.0233 / 0.0131 / 0.0181 | 0.55 / 0.17 / 0.99 |
| mug | S3 no smoothing | 0.0015 / 0.0102 / 0.0015 | 0.0106 / 0.0117 / 0.0068 | -0.02 / -0.65 / -0.03 |
| mug | S3 physical 0.016 | 0.0044 / 0.0087 / 0.0044 | 0.0266 / 0.0102 / 0.0109 | 1.00 / 1.03 / 0.17 |
| mug | S3 voxels 1 | 0.0058 / 0.0102 / 0.0044 | 0.0305 / 0.0117 / 0.0120 | 1.33 / 0.45 / 0.16 |
| crate (diag.) | S0 (Rounded + Smoothing Medium) | 0.0014 / 0.0014 / 0.1837 | 0.0041 / 0.0032 / 0.2158 | 0.49 / 0.29 / -20.78 |
| crate (diag.) | Strict Blocks | 0.0000 / 0.0000 / 0.0000 | 0.0000 / 0.0000 / 0.0000 | 0.00 / 0.00 / 0.00 |
| crate (diag.) | Smooth (distance) | 0.0000 / 0.0000 / 0.0000 | 0.0072 / 0.0052 / 0.0064 | -0.03 / -0.02 / -0.03 |
| crate (diag.) | S2 physical 0.016 | 0.0029 / 0.0043 / 0.1873 | 0.0112 / 0.0101 / 0.2198 | 0.87 / 1.35 / -21.07 |
| crate (diag.) | S2 voxels 1 | 0.0043 / 0.0029 / 0.1874 | 0.0123 / 0.0101 / 0.2198 | 1.06 / 1.07 / -21.08 |
| crate (diag.) | S3 no smoothing | 0.0000 / 0.0000 / 0.1885 | 0.0072 / 0.0052 / 0.2207 | -0.03 / -0.02 / -21.44 |
| crate (diag.) | S3 physical 0.016 | 0.0043 / 0.0057 / 0.1884 | 0.0103 / 0.0092 / 0.2207 | 1.17 / 1.97 / -20.84 |
| crate (diag.) | S3 voxels 1 | 0.0057 / 0.0043 / 0.1885 | 0.0112 / 0.0092 / 0.2207 | 1.56 / 1.67 / -20.82 |
| chair (diag.) | S0 (Rounded + Smoothing Medium) | 0.0075 / 0.0075 / 0.0473 | 0.0086 / 0.0086 / 0.0634 | 2.65 / 8.09 / -14.29 |
| chair (diag.) | Strict Blocks | 0.0065 / 0.0065 / 0.0000 | 0.0068 / 0.0068 / 0.0000 | 1.50 / 5.55 / 0.00 |
| chair (diag.) | Smooth (distance) | 0.0000 / 0.0011 / 0.0000 | 0.0065 / 0.0067 / 0.0024 | -0.03 / -0.07 / -0.02 |
| chair (diag.) | S2 physical 0.016 | 0.0414 / 0.0110 / 0.0473 | 0.0849 / 0.0248 / 0.0645 | -20.47 / -13.02 / -17.11 |
| chair (diag.) | S2 voxels 1 | 0.0176 / 0.0065 / 0.0462 | 0.0774 / 0.0194 / 0.0645 | -3.04 / 3.26 / -15.32 |
| chair (diag.) | S3 no smoothing | 0.0097 / 0.0011 / 0.0452 | 0.0731 / 0.0194 / 0.0645 | -1.73 / -1.45 / -15.48 |
| chair (diag.) | S3 physical 0.016 | 0.0240 / 0.0129 / 0.0473 | 0.0796 / 0.0263 / 0.0667 | -12.75 / -16.61 / -14.78 |
| chair (diag.) | S3 voxels 1 | 0.0161 / 0.0054 / 0.0462 | 0.0753 / 0.0194 / 0.0656 | -4.08 / -2.56 / -14.87 |

#### Topology, validity, thin part, axis-aligned share (diagnostic) and cost

| shape | candidate | components / genus | validity | thin part min width (mid sample height) | axis-aligned share (diagnostic) | triangles | wall ms | typed-array MiB |
|---|---|---|---|---|---|---|---|---|
| torso | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | 0.1372 (ref 0.1367) | 0.206 | 49512 | 83 | 3.3 |
| torso | Strict Blocks | 1 / 0 | ok | 0.1358 (ref 0.1367) | 1.000 | 49312 | 15 | 1.1 |
| torso | Smooth (distance) | 1 / 0 | ok | 0.1366 (ref 0.1367) | 0.192 | 49580 | 531 | 3.3 |
| torso | S2 physical 0.016 | 1 / 0 | ok | 0.1380 (ref 0.1367) | 0.072 | 46464 | 421 | 4.8 |
| torso | S2 voxels 1 | 1 / 0 | ok | 0.1383 (ref 0.1367) | 0.087 | 46988 | 383 | 4.8 |
| torso | S3 no smoothing | 1 / 0 | ok | 0.1366 (ref 0.1367) | 0.100 | 48944 | 1177 | 3.3 |
| torso | S3 physical 0.016 | 1 / 0 | ok | 0.1394 (ref 0.1367) | 0.078 | 46368 | 1368 | 3.2 |
| torso | S3 voxels 1 | 1 / 0 | ok | 0.1405 (ref 0.1367) | 0.083 | 46684 | 1240 | 3.2 |
| head | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | - | 0.113 | 33492 | 104 | 2.3 |
| head | Strict Blocks | 1 / 0 | ok | - | 1.000 | 33268 | 28 | 0.8 |
| head | Smooth (distance) | 1 / 0 | ok | - | 0.146 | 33260 | 585 | 3.0 |
| head | S2 physical 0.016 | 1 / 0 | ok | - | 0.037 | 32932 | 384 | 4.6 |
| head | S2 voxels 1 | 1 / 0 | ok | - | 0.043 | 32952 | 423 | 4.6 |
| head | S3 no smoothing | 1 / 0 | ok | - | 0.051 | 33100 | 566 | 3.0 |
| head | S3 physical 0.016 | 1 / 0 | ok | - | 0.034 | 32728 | 1373 | 3.0 |
| head | S3 voxels 1 | 1 / 0 | ok | - | 0.036 | 32764 | 1394 | 3.0 |
| bottle | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | - | 0.302 | 39984 | 57 | 2.7 |
| bottle | Strict Blocks | 1 / 0 | ok | - | 1.000 | 40144 | 15 | 0.9 |
| bottle | Smooth (distance) | 1 / 0 | ok | - | 0.221 | 40112 | 592 | 3.1 |
| bottle | S2 physical 0.016 | 1 / 0 | ok | - | 0.168 | 39696 | 528 | 4.7 |
| bottle | S2 voxels 1 | 1 / 0 | ok | - | 0.178 | 39856 | 142 | 4.7 |
| bottle | S3 no smoothing | 1 / 0 | ok | - | 0.161 | 40048 | 1531 | 3.1 |
| bottle | S3 physical 0.016 | 1 / 0 | ok | - | 0.200 | 39744 | 1538 | 3.1 |
| bottle | S3 voxels 1 | 1 / 0 | ok | - | 0.114 | 39968 | 1336 | 3.1 |
| mug | S0 (Rounded + Smoothing Medium) | 1 / 1 | ok | - | 0.419 | 41104 | 49 | 2.8 |
| mug | Strict Blocks | 1 / 1 | ok | - | 1.000 | 40008 | 14 | 0.9 |
| mug | Smooth (distance) | 1 / 1 | ok | - | 0.366 | 40000 | 492 | 3.1 |
| mug | S2 physical 0.016 | 1 / 1 | ok | - | 0.300 | 41104 | 145 | 4.7 |
| mug | S2 voxels 1 | 1 / 1 | ok | - | 0.294 | 41080 | 147 | 4.7 |
| mug | S3 no smoothing | 1 / 1 | ok | - | 0.351 | 41024 | 1353 | 3.1 |
| mug | S3 physical 0.016 | 1 / 1 | ok | - | 0.287 | 40960 | 1263 | 3.1 |
| mug | S3 voxels 1 | 1 / 1 | ok | - | 0.289 | 40936 | 1292 | 3.1 |
| crate (diag.) | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | - | 0.517 | 45680 | 62 | 3.0 |
| crate (diag.) | Strict Blocks | 1 / 0 | ok | - | 1.000 | 49152 | 16 | 1.1 |
| crate (diag.) | Smooth (distance) | 1 / 0 | ok | - | 0.952 | 49152 | 496 | 3.3 |
| crate (diag.) | S2 physical 0.016 | 1 / 0 | ok | - | 0.397 | 45664 | 142 | 4.8 |
| crate (diag.) | S2 voxels 1 | 1 / 0 | ok | - | 0.397 | 45664 | 147 | 4.8 |
| crate (diag.) | S3 no smoothing | 1 / 0 | ok | - | 0.412 | 45680 | 1220 | 3.2 |
| crate (diag.) | S3 physical 0.016 | 1 / 0 | ok | - | 0.401 | 45712 | 1299 | 3.2 |
| crate (diag.) | S3 voxels 1 | 1 / 0 | ok | - | 0.401 | 45712 | 1753 | 3.2 |
| chair (diag.) | S0 (Rounded + Smoothing Medium) | 5 / 0 | ok | 0.0429 (ref 0.0400) | 0.652 | 30672 | 88 | 2.1 |
| chair (diag.) | Strict Blocks | 1 / 0 | ok | 0.0417 (ref 0.0400) | 1.000 | 33000 | 59 | 0.8 |
| chair (diag.) | Smooth (distance) | 1 / 0 | ok | 0.0398 (ref 0.0400) | 0.838 | 33000 | 1247 | 3.0 |
| chair (diag.) | S2 physical 0.016 | 5 / 0 | non-manifold | 0.0265 (ref 0.0400) | 0.475 | 26388 | 139 | 4.5 |
| chair (diag.) | S2 voxels 1 | 5 / 0 | ok | 0.0418 (ref 0.0400) | 0.478 | 30168 | 136 | 4.5 |
| chair (diag.) | S3 no smoothing | 5 / 0 | non-manifold | 0.0394 (ref 0.0400) | 0.543 | 30608 | 1221 | 3.0 |
| chair (diag.) | S3 physical 0.016 | 5 / 0 | ok | 0.0261 (ref 0.0400) | 0.590 | 27584 | 1438 | 2.9 |
| chair (diag.) | S3 voxels 1 | 5 / 0 | non-manifold | 0.0397 (ref 0.0400) | 0.526 | 29988 | 1435 | 3.0 |

## 4. Results tables at 128

#### Volume and surface error

| shape | candidate | IoU (exact ref) | extra % | missing % | surface dist p95 c→r | surface dist p95 r→c | normal angle p95 c→r (deg) | normal angle p95 r→c (deg) |
|---|---|---|---|---|---|---|---|---|
| torso | S0 (Rounded + Smoothing Medium) | 0.942 | 5.53 | 0.60 | 0.0251 | 0.0154 | 60.5 | 51.6 |
| torso | Strict Blocks | 0.852 | 17.32 | 0.03 | 0.0393 | 0.0261 | 80.0 | 76.2 |
| torso | Smooth (distance) | 0.852 | 17.28 | 0.02 | 0.0386 | 0.0278 | 61.3 | 53.6 |
| torso | S2 physical 0.016 | 0.943 | 4.68 | 1.32 | 0.0178 | 0.0165 | 31.9 | 37.0 |
| torso | S2 voxels 1 | 0.944 | 5.35 | 0.51 | 0.0235 | 0.0165 | 46.1 | 42.5 |
| torso | S3 no smoothing | 0.947 | 5.21 | 0.39 | 0.0259 | 0.0165 | 60.9 | 45.1 |
| torso | S3 physical 0.016 | 0.933 | 6.61 | 0.58 | 0.0205 | 0.0189 | 33.7 | 39.0 |
| torso | S3 voxels 1 | 0.943 | 5.61 | 0.36 | 0.0246 | 0.0172 | 44.2 | 43.2 |
| head | S0 (Rounded + Smoothing Medium) | 0.966 | 2.84 | 0.68 | 0.0170 | 0.0145 | 47.3 | 47.7 |
| head | Strict Blocks | 0.876 | 14.13 | 0.01 | 0.0555 | 0.0392 | 72.6 | 72.8 |
| head | Smooth (distance) | 0.876 | 14.13 | 0.00 | 0.0543 | 0.0417 | 42.5 | 43.6 |
| head | S2 physical 0.016 | 0.967 | 2.54 | 0.87 | 0.0150 | 0.0155 | 28.2 | 33.1 |
| head | S2 voxels 1 | 0.967 | 2.76 | 0.64 | 0.0165 | 0.0153 | 30.5 | 33.9 |
| head | S3 no smoothing | 0.969 | 2.68 | 0.49 | 0.0171 | 0.0150 | 34.1 | 36.6 |
| head | S3 physical 0.016 | 0.963 | 3.46 | 0.37 | 0.0164 | 0.0168 | 27.1 | 30.9 |
| head | S3 voxels 1 | 0.968 | 2.89 | 0.43 | 0.0165 | 0.0154 | 28.8 | 31.7 |
| bottle | S0 (Rounded + Smoothing Medium) | 0.996 | 0.21 | 0.14 | 0.0013 | 0.0012 | 29.7 | 29.8 |
| bottle | Strict Blocks | 0.963 | 3.81 | 0.06 | 0.0217 | 0.0142 | 71.7 | 71.7 |
| bottle | Smooth (distance) | 0.963 | 3.76 | 0.05 | 0.0216 | 0.0155 | 34.3 | 33.1 |
| bottle | S2 physical 0.016 | 0.981 | 0.96 | 1.00 | 0.0048 | 0.0051 | 18.5 | 22.9 |
| bottle | S2 voxels 1 | 0.996 | 0.20 | 0.19 | 0.0013 | 0.0013 | 14.4 | 17.5 |
| bottle | S3 no smoothing | 0.997 | 0.18 | 0.09 | 0.0006 | 0.0006 | 8.9 | 10.3 |
| bottle | S3 physical 0.016 | 0.978 | 1.57 | 0.65 | 0.0049 | 0.0051 | 15.7 | 18.9 |
| bottle | S3 voxels 1 | 0.997 | 0.24 | 0.10 | 0.0019 | 0.0019 | 10.6 | 12.4 |
| mug | S0 (Rounded + Smoothing Medium) | 0.974 | 0.99 | 1.61 | 0.0246 | 0.0167 | 42.1 | 42.2 |
| mug | Strict Blocks | 0.989 | 1.08 | 0.08 | 0.0126 | 0.0079 | 70.3 | 71.7 |
| mug | Smooth (distance) | 0.989 | 1.05 | 0.05 | 0.0134 | 0.0092 | 28.2 | 28.2 |
| mug | S2 physical 0.016 | 0.974 | 0.90 | 1.71 | 0.0193 | 0.0163 | 29.9 | 34.5 |
| mug | S2 voxels 1 | 0.974 | 0.97 | 1.64 | 0.0216 | 0.0178 | 32.0 | 38.4 |
| mug | S3 no smoothing | 0.976 | 0.90 | 1.50 | 0.0245 | 0.0173 | 38.0 | 39.4 |
| mug | S3 physical 0.016 | 0.975 | 0.93 | 1.60 | 0.0177 | 0.0168 | 29.0 | 33.7 |
| mug | S3 voxels 1 | 0.976 | 0.90 | 1.53 | 0.0224 | 0.0182 | 32.5 | 38.6 |
| crate (diag.) | S0 (Rounded + Smoothing Medium) | 0.787 | 0.00 | 21.31 | 0.1288 | 0.1911 | 90.0 | 74.8 |
| crate (diag.) | Strict Blocks | 1.000 | 0.00 | 0.00 | 0.0007 | 0.0007 | 0.0 | 0.0 |
| crate (diag.) | Smooth (distance) | 1.000 | 0.00 | 0.00 | 0.0007 | 0.0007 | 0.0 | 0.0 |
| crate (diag.) | S2 physical 0.016 | 0.787 | 0.00 | 21.30 | 0.1282 | 0.1928 | 75.0 | 69.8 |
| crate (diag.) | S2 voxels 1 | 0.787 | 0.00 | 21.34 | 0.1280 | 0.1920 | 86.5 | 72.6 |
| crate (diag.) | S3 no smoothing | 0.787 | 0.00 | 21.31 | 0.1279 | 0.1931 | 90.0 | 72.8 |
| crate (diag.) | S3 physical 0.016 | 0.790 | 0.00 | 20.97 | 0.1280 | 0.1932 | 79.8 | 72.3 |
| crate (diag.) | S3 voxels 1 | 0.788 | 0.00 | 21.24 | 0.1279 | 0.1931 | 86.4 | 74.3 |
| chair (diag.) | S0 (Rounded + Smoothing Medium) | 0.775 | 0.00 | 22.54 | 0.0133 | 0.0243 | 70.8 | 70.9 |
| chair (diag.) | Strict Blocks | 0.980 | 0.00 | 1.95 | 0.0033 | 0.0033 | 0.0 | 0.0 |
| chair (diag.) | Smooth (distance) | 0.980 | 0.00 | 1.95 | 0.0006 | 0.0009 | 18.0 | 18.6 |
| chair (diag.) | S2 physical 0.016 | 0.637 | 0.15 | 36.20 | 0.0180 | 0.0425 | 63.8 | 64.0 |
| chair (diag.) | S2 voxels 1 | 0.769 | 0.02 | 23.04 | 0.0128 | 0.0271 | 63.7 | 67.2 |
| chair (diag.) | S3 no smoothing | 0.778 | 0.00 | 22.16 | 0.0127 | 0.0252 | 73.3 | 66.3 |
| chair (diag.) | S3 physical 0.016 | 0.752 | 0.29 | 24.58 | 0.0137 | 0.0359 | 62.0 | 64.2 |
| chair (diag.) | S3 voxels 1 | 0.786 | 0.06 | 21.38 | 0.0122 | 0.0279 | 65.6 | 68.2 |

#### Boundary displacement (model units, front / side / top) and projected area change (%, front / side / top). Two separate measures.

| shape | candidate | displacement p95 | displacement max | area change % |
|---|---|---|---|---|
| torso | S0 (Rounded + Smoothing Medium) | 0.0032 / 0.0015 / 0.0013 | 0.0052 / 0.0091 / 0.0032 | 0.37 / 0.23 / 0.33 |
| torso | Strict Blocks | 0.0032 / 0.0022 / 0.0022 | 0.0054 / 0.0078 / 0.0034 | 0.00 / 0.04 / 0.06 |
| torso | Smooth (distance) | 0.0004 / 0.0011 / 0.0011 | 0.0037 / 0.0085 / 0.0022 | 0.01 / 0.00 / 0.00 |
| torso | S2 physical 0.016 | 0.0043 / 0.0043 / 0.0043 | 0.0189 / 0.0183 / 0.0071 | 0.65 / 0.64 / 0.47 |
| torso | S2 voxels 1 | 0.0032 / 0.0015 / 0.0013 | 0.0073 / 0.0164 / 0.0043 | 0.24 / 0.12 / 0.08 |
| torso | S3 no smoothing | 0.0004 / 0.0011 / 0.0011 | 0.0037 / 0.0085 / 0.0022 | 0.01 / 0.00 / -0.02 |
| torso | S3 physical 0.016 | 0.0054 / 0.0047 / 0.0043 | 0.0235 / 0.0172 / 0.0068 | 1.07 / 0.91 / 0.58 |
| torso | S3 voxels 1 | 0.0022 / 0.0022 / 0.0015 | 0.0080 / 0.0146 / 0.0037 | 0.48 / 0.18 / 0.00 |
| head | S0 (Rounded + Smoothing Medium) | 0.0021 / 0.0024 / 0.0024 | 0.0032 / 0.0097 / 0.0054 | 0.07 / 0.28 / 0.18 |
| head | Strict Blocks | 0.0030 / 0.0032 / 0.0028 | 0.0047 / 0.0086 / 0.0039 | -0.17 / 0.12 / 0.05 |
| head | Smooth (distance) | 0.0011 / 0.0011 / 0.0011 | 0.0032 / 0.0088 / 0.0024 | -0.00 / -0.00 / -0.03 |
| head | S2 physical 0.016 | 0.0043 / 0.0075 / 0.0055 | 0.0122 / 0.0461 / 0.0462 | 0.10 / -0.01 / -0.21 |
| head | S2 voxels 1 | 0.0021 / 0.0024 / 0.0030 | 0.0061 / 0.0216 / 0.0086 | -0.12 / 0.12 / -0.11 |
| head | S3 no smoothing | 0.0011 / 0.0011 / 0.0021 | 0.0032 / 0.0088 / 0.0043 | -0.06 / -0.01 / -0.16 |
| head | S3 physical 0.016 | 0.0043 / 0.0068 / 0.0055 | 0.0109 / 0.0458 / 0.0461 | 0.44 / 0.10 / -0.11 |
| head | S3 voxels 1 | 0.0021 / 0.0021 / 0.0028 | 0.0052 / 0.0223 / 0.0099 | 0.12 / 0.11 / -0.14 |
| bottle | S0 (Rounded + Smoothing Medium) | 0.0011 / 0.0011 / 0.0011 | 0.0034 / 0.0034 / 0.0022 | 0.21 / 0.21 / 0.43 |
| bottle | Strict Blocks | 0.0013 / 0.0013 / 0.0011 | 0.0034 / 0.0034 / 0.0015 | 0.02 / 0.02 / 0.21 |
| bottle | Smooth (distance) | 0.0000 / 0.0000 / 0.0000 | 0.0028 / 0.0028 / 0.0011 | -0.01 / -0.01 / -0.01 |
| bottle | S2 physical 0.016 | 0.0043 / 0.0043 / 0.0043 | 0.0116 / 0.0116 / 0.0054 | 0.60 / 0.60 / 1.28 |
| bottle | S2 voxels 1 | 0.0011 / 0.0011 / 0.0011 | 0.0058 / 0.0058 / 0.0022 | 0.54 / 0.54 / 0.29 |
| bottle | S3 no smoothing | 0.0000 / 0.0000 / 0.0000 | 0.0028 / 0.0028 / 0.0011 | -0.01 / -0.01 / -0.01 |
| bottle | S3 physical 0.016 | 0.0043 / 0.0043 / 0.0043 | 0.0106 / 0.0106 / 0.0054 | 0.92 / 0.92 / 1.24 |
| bottle | S3 voxels 1 | 0.0022 / 0.0022 / 0.0011 | 0.0046 / 0.0046 / 0.0011 | 0.74 / 0.74 / 0.10 |
| mug | S0 (Rounded + Smoothing Medium) | 0.0058 / 0.0111 / 0.0032 | 0.0120 / 0.0131 / 0.0058 | 0.62 / -0.40 / 0.15 |
| mug | Strict Blocks | 0.0044 / 0.0000 / 0.0041 | 0.0096 / 0.0000 / 0.0060 | 0.24 / 0.00 / -0.31 |
| mug | Smooth (distance) | 0.0006 / 0.0000 / 0.0006 | 0.0096 / 0.0021 / 0.0038 | 0.01 / -0.01 / -0.00 |
| mug | S2 physical 0.016 | 0.0044 / 0.0102 / 0.0044 | 0.0264 / 0.0117 / 0.0089 | 1.46 / 0.74 / -0.14 |
| mug | S2 voxels 1 | 0.0044 / 0.0117 / 0.0029 | 0.0188 / 0.0131 / 0.0058 | 0.66 / -0.12 / -0.34 |
| mug | S3 no smoothing | 0.0006 / 0.0102 / 0.0006 | 0.0096 / 0.0117 / 0.0038 | 0.01 / -0.52 / -0.01 |
| mug | S3 physical 0.016 | 0.0058 / 0.0073 / 0.0044 | 0.0214 / 0.0087 / 0.0099 | 1.35 / 1.01 / 0.34 |
| mug | S3 voxels 1 | 0.0029 / 0.0102 / 0.0015 | 0.0143 / 0.0117 / 0.0058 | 0.78 / 0.23 / 0.08 |
| crate (diag.) | S0 (Rounded + Smoothing Medium) | 0.0014 / 0.0014 / 0.1855 | 0.0020 / 0.0020 / 0.2180 | 0.15 / 0.15 / -21.11 |
| crate (diag.) | Strict Blocks | 0.0000 / 0.0000 / 0.0000 | 0.0000 / 0.0000 / 0.0000 | 0.00 / 0.00 / 0.00 |
| crate (diag.) | Smooth (distance) | 0.0000 / 0.0000 / 0.0000 | 0.0032 / 0.0020 / 0.0032 | -0.01 / -0.01 / -0.01 |
| crate (diag.) | S2 physical 0.016 | 0.0043 / 0.0043 / 0.1877 | 0.0081 / 0.0072 / 0.2204 | 1.42 / 1.42 / -21.11 |
| crate (diag.) | S2 voxels 1 | 0.0014 / 0.0014 / 0.1872 | 0.0061 / 0.0052 / 0.2199 | 0.47 / 0.57 / -21.27 |
| crate (diag.) | S3 no smoothing | 0.0000 / 0.0000 / 0.1884 | 0.0032 / 0.0020 / 0.2207 | -0.01 / -0.01 / -21.45 |
| crate (diag.) | S3 physical 0.016 | 0.0057 / 0.0043 / 0.1883 | 0.0057 / 0.0043 / 0.2207 | 1.65 / 1.46 / -20.73 |
| crate (diag.) | S3 voxels 1 | 0.0029 / 0.0029 / 0.1884 | 0.0052 / 0.0041 / 0.2207 | 0.96 / 0.85 / -21.24 |
| chair (diag.) | S0 (Rounded + Smoothing Medium) | 0.0011 / 0.0022 / 0.0462 | 0.0024 / 0.0030 / 0.0645 | -0.57 / -2.16 / -15.36 |
| chair (diag.) | Strict Blocks | 0.0011 / 0.0032 / 0.0000 | 0.0013 / 0.0032 / 0.0000 | -0.48 / -3.03 / 0.00 |
| chair (diag.) | Smooth (distance) | 0.0000 / 0.0000 / 0.0000 | 0.0024 / 0.0030 / 0.0015 | -0.02 / -0.07 / -0.01 |
| chair (diag.) | S2 physical 0.016 | 0.0382 / 0.0172 / 0.0484 | 0.0742 / 0.0338 / 0.0667 | -23.70 / -31.16 / -17.90 |
| chair (diag.) | S2 voxels 1 | 0.0065 / 0.0032 / 0.0452 | 0.0645 / 0.0151 / 0.0645 | -2.12 / -3.89 / -15.51 |
| chair (diag.) | S3 no smoothing | 0.0011 / 0.0000 / 0.0452 | 0.0194 / 0.0194 / 0.0645 | -0.47 / -0.27 / -15.55 |
| chair (diag.) | S3 physical 0.016 | 0.0183 / 0.0097 / 0.0462 | 0.0731 / 0.0205 / 0.0656 | -8.49 / -9.42 / -13.76 |
| chair (diag.) | S3 voxels 1 | 0.0039 / 0.0022 / 0.0452 | 0.0484 / 0.0194 / 0.0645 | -0.23 / 0.84 / -15.01 |

#### Topology, validity, thin part, axis-aligned share (diagnostic) and cost

| shape | candidate | components / genus | validity | thin part min width (mid sample height) | axis-aligned share (diagnostic) | triangles | wall ms | typed-array MiB |
|---|---|---|---|---|---|---|---|---|
| torso | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | 0.1365 (ref 0.1367) | 0.211 | 202668 | 228 | 14.4 |
| torso | Strict Blocks | 1 / 0 | ok | 0.1358 (ref 0.1367) | 1.000 | 200068 | 90 | 5.4 |
| torso | Smooth (distance) | 1 / 0 | ok | 0.1366 (ref 0.1367) | 0.233 | 200588 | 1041 | 22.2 |
| torso | S2 physical 0.016 | 1 / 0 | ok | 0.1391 (ref 0.1367) | 0.069 | 185416 | 2794 | 34.2 |
| torso | S2 voxels 1 | 1 / 0 | ok | 0.1371 (ref 0.1367) | 0.128 | 193868 | 2434 | 34.4 |
| torso | S3 no smoothing | 1 / 0 | non-manifold | 0.1366 (ref 0.1367) | 0.111 | 202252 | 2618 | 22.2 |
| torso | S3 physical 0.016 | 1 / 0 | ok | 0.1399 (ref 0.1367) | 0.088 | 185932 | 3479 | 22.0 |
| torso | S3 voxels 1 | 1 / 0 | ok | 0.1386 (ref 0.1367) | 0.109 | 193572 | 2619 | 22.1 |
| head | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | - | 0.135 | 134256 | 237 | 10.2 |
| head | Strict Blocks | 1 / 0 | ok | - | 1.000 | 132776 | 83 | 4.3 |
| head | Smooth (distance) | 1 / 0 | ok | - | 0.155 | 132776 | 1087 | 21.0 |
| head | S2 physical 0.016 | 1 / 0 | ok | - | 0.035 | 131288 | 2645 | 33.3 |
| head | S2 voxels 1 | 1 / 0 | ok | - | 0.054 | 132304 | 2352 | 33.3 |
| head | S3 no smoothing | 1 / 0 | non-manifold | - | 0.058 | 133368 | 2329 | 21.1 |
| head | S3 physical 0.016 | 1 / 0 | ok | - | 0.047 | 131316 | 2808 | 21.0 |
| head | S3 voxels 1 | 1 / 0 | ok | - | 0.048 | 132088 | 2532 | 21.0 |
| bottle | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | - | 0.319 | 160128 | 221 | 11.8 |
| bottle | Strict Blocks | 1 / 0 | ok | - | 1.000 | 160976 | 90 | 4.8 |
| bottle | Smooth (distance) | 1 / 0 | ok | - | 0.264 | 160944 | 998 | 21.5 |
| bottle | S2 physical 0.016 | 1 / 0 | ok | - | 0.235 | 159264 | 1138 | 33.8 |
| bottle | S2 voxels 1 | 1 / 0 | ok | - | 0.204 | 160096 | 981 | 33.8 |
| bottle | S3 no smoothing | 1 / 0 | ok | - | 0.191 | 159904 | 2726 | 21.5 |
| bottle | S3 physical 0.016 | 1 / 0 | ok | - | 0.246 | 159280 | 3227 | 21.5 |
| bottle | S3 voxels 1 | 1 / 0 | ok | - | 0.147 | 159888 | 2683 | 21.5 |
| mug | S0 (Rounded + Smoothing Medium) | 1 / 1 | ok | - | 0.461 | 163256 | 228 | 12.0 |
| mug | Strict Blocks | 1 / 1 | ok | - | 1.000 | 159088 | 94 | 4.7 |
| mug | Smooth (distance) | 1 / 1 | ok | - | 0.374 | 159088 | 973 | 21.5 |
| mug | S2 physical 0.016 | 1 / 1 | ok | - | 0.312 | 163008 | 1014 | 33.8 |
| mug | S2 voxels 1 | 1 / 1 | ok | - | 0.338 | 163096 | 966 | 33.8 |
| mug | S3 no smoothing | 1 / 1 | ok | - | 0.351 | 163488 | 2282 | 21.6 |
| mug | S3 physical 0.016 | 1 / 1 | ok | - | 0.314 | 163088 | 2459 | 21.6 |
| mug | S3 voxels 1 | 1 / 1 | ok | - | 0.323 | 163184 | 2630 | 21.6 |
| crate (diag.) | S0 (Rounded + Smoothing Medium) | 1 / 0 | ok | - | 0.519 | 182640 | 705 | 13.1 |
| crate (diag.) | Strict Blocks | 1 / 0 | ok | - | 1.000 | 196608 | 293 | 5.4 |
| crate (diag.) | Smooth (distance) | 1 / 0 | ok | - | 0.976 | 196608 | 2762 | 22.1 |
| crate (diag.) | S2 physical 0.016 | 1 / 0 | ok | - | 0.397 | 182672 | 1005 | 34.2 |
| crate (diag.) | S2 voxels 1 | 1 / 0 | ok | - | 0.413 | 182624 | 989 | 34.2 |
| crate (diag.) | S3 no smoothing | 1 / 0 | ok | - | 0.413 | 182640 | 2559 | 21.9 |
| crate (diag.) | S3 physical 0.016 | 1 / 0 | ok | - | 0.432 | 182912 | 3065 | 21.9 |
| crate (diag.) | S3 voxels 1 | 1 / 0 | ok | - | 0.408 | 182704 | 3004 | 21.9 |
| chair (diag.) | S0 (Rounded + Smoothing Medium) | 5 / 0 | ok | 0.0386 (ref 0.0400) | 0.681 | 119516 | 397 | 9.3 |
| chair (diag.) | Strict Blocks | 1 / 0 | ok | 0.0383 (ref 0.0400) | 1.000 | 129324 | 147 | 4.2 |
| chair (diag.) | Smooth (distance) | 1 / 0 | ok | 0.0398 (ref 0.0400) | 0.907 | 129324 | 2424 | 21.0 |
| chair (diag.) | S2 physical 0.016 | 5 / 0 | ok | 0.0126 (ref 0.0400) | 0.539 | 97416 | 1094 | 32.7 |
| chair (diag.) | S2 voxels 1 | 5 / 0 | non-manifold | 0.0386 (ref 0.0400) | 0.554 | 118828 | 901 | 33.1 |
| chair (diag.) | S3 no smoothing | 5 / 0 | non-manifold | 0.0397 (ref 0.0400) | 0.591 | 119596 | 2036 | 20.8 |
| chair (diag.) | S3 physical 0.016 | 5 / 0 | ok | 0.0324 (ref 0.0400) | 0.601 | 112372 | 2573 | 20.7 |
| chair (diag.) | S3 voxels 1 | 5 / 0 | non-manifold | 0.0405 (ref 0.0400) | 0.525 | 119284 | 2192 | 20.8 |

## 5. Physical and voxel-relative smoothing

Normal-angle p95 (degrees, candidate→reference) on the organic shapes, S2, change from 64 to 128. A smaller change means the look is closer across resolutions.

| Setting | torso 64 → 128 | head 64 → 128 | bottle 64 → 128 | mug 64 → 128 | mean change (deg) |
|---|---|---|---|---|---|
| S2 physical 0.008 | 42.7 → 42.3 | 34.0 → 29.6 | 14.0 → 12.2 | 34.3 → 31.3 | 2.4 |
| S2 physical 0.016 | 31.3 → 31.9 | 28.8 → 28.2 | 20.7 → 18.5 | 29.3 → 29.9 | 1.0 |
| S2 physical 0.024 | 29.3 → 28.4 | 28.5 → 27.6 | 25.0 → 20.0 | 28.8 → 28.9 | 1.7 |
| S2 voxels 0.5 | 46.6 → 57.9 | 35.8 → 37.9 | 22.3 → 21.3 | 34.2 → 36.6 | 4.2 |
| S2 voxels 1 | 35.8 → 46.1 | 29.7 → 30.5 | 17.1 → 14.4 | 29.4 → 32.0 | 4.1 |
| S2 voxels 1.5 | 31.2 → 41.0 | 28.1 → 28.8 | 18.8 → 14.4 | 29.6 → 30.5 | 3.9 |

Sigma in voxels (x, y, z) for torso: physical 0.016 at 64 = 1.18, 1.02, 2.89; at 128 = 2.36, 2.05, 5.77. Voxels 1 = 1, 1, 1 at both.

- Physical settings change less between 64 and 128 than voxel-relative ones. At 128 a fixed voxel count is half the physical width, so the smoothing weakens (torso normal p95 with voxels 1: 35.8 at 64, 46.1 at 128; physical 0.016: 31.3 and 31.9). Source: `../task-Q3/s2-result.md`.
- Physical keeps the same look across resolutions in these runs, as R4.2 expects. Physical is the default in the spec.
- The comparison above is on S2. S3 smoothed settings are in `../task-Q4/results-s3.json` with the same two families; S3 voxels 1 and physical 0.016 rows are in sections 3 and 4.

## 6. S2 result and Q3b

- S2 result (`../task-Q3/s2-result.md`): the organic path has 47 of 48 valid meshes. The one failure is torso at 128, voxels 0.5: 24 edges shared by four triangles from 12 checkerboard faces joined by the naive surface nets. The chair (diagnostic) fails the same way in five cells. The S2 note judged this not enough alone to justify marching cubes.
- **Q3b was built** (commit `899d38a`, `src/reconstruction/marchingCubes.ts`, not wired). The Q3b review found the task condition ("a documented extractor-related failure") met by that record and approved the build. The earlier skip is withdrawn in `../task-Q3b/coder-notes.md`.
- Q3b results (`../task-Q3b/results-s1.json`, 72 cells): all 72 S1 meshes valid; the six S2 failures (torso 128 voxels 0.5 and five chair cells) are manifold under S1. S1 occupancy equals S2 occupancy in all 72 cells. Triangles are 1.74 to 2.0 times S2. Normal-angle p95 on organic cells is on average 1.0 degree higher than S2 (16 of 48 organic cells more than 1 degree higher). Cost: peak typed arrays at most 56.5 MiB.
- S3 on the S2 extractor: the non-manifold organic cells are torso 64 (physical 0.008, voxels 0.5), torso 128 (none, voxels 0.5) and head 128 (none). Marching cubes on the S3 field was not tested.

S1 rows (organic, shown beside S2 at the same setting; from `results-s1.json`):

#### S1 at 64

| shape | setting | field | validity | comps / genus | normal p95 (deg) | outline p95 f / s / t (model) | missing % | triangles | wall ms |
|---|---|---|---|---|---|---|---|---|---|
| torso | physical 0.016 | S2 | ok | 1 / 0 | 31.3 | 0.0075 / 0.0054 / 0.0043 | 1.50 | 46464 | 142 |
| torso | physical 0.016 | S1 | ok | 1 / 0 | 32.4 | 0.0076 / 0.0054 / 0.0043 | 1.50 | 84124 | 109 |
| torso | voxels 1 | S2 | ok | 1 / 0 | 35.8 | 0.0065 / 0.0048 / 0.0030 | 0.92 | 46988 | 135 |
| torso | voxels 1 | S1 | ok | 1 / 0 | 36.4 | 0.0065 / 0.0048 / 0.0032 | 0.92 | 85240 | 105 |
| head | physical 0.016 | S2 | ok | 1 / 0 | 28.8 | 0.0048 / 0.0085 / 0.0069 | 0.75 | 32932 | 153 |
| head | physical 0.016 | S1 | ok | 1 / 0 | 28.4 | 0.0052 / 0.0081 / 0.0065 | 0.75 | 58004 | 176 |
| head | voxels 1 | S2 | ok | 1 / 0 | 29.7 | 0.0047 / 0.0075 / 0.0058 | 0.72 | 32952 | 130 |
| head | voxels 1 | S1 | ok | 1 / 0 | 29.4 | 0.0047 / 0.0069 / 0.0054 | 0.72 | 58216 | 101 |
| bottle | physical 0.016 | S2 | ok | 1 / 0 | 20.7 | 0.0044 / 0.0044 / 0.0043 | 1.24 | 39696 | 149 |
| bottle | physical 0.016 | S1 | ok | 1 / 0 | 22.0 | 0.0043 / 0.0043 / 0.0044 | 1.24 | 75240 | 114 |
| bottle | voxels 1 | S2 | ok | 1 / 0 | 17.1 | 0.0043 / 0.0043 / 0.0022 | 0.83 | 39856 | 134 |
| bottle | voxels 1 | S1 | ok | 1 / 0 | 18.3 | 0.0039 / 0.0039 / 0.0022 | 0.83 | 75776 | 106 |
| mug | physical 0.016 | S2 | ok | 1 / 1 | 29.3 | 0.0058 / 0.0117 / 0.0058 | 2.03 | 41104 | 136 |
| mug | physical 0.016 | S1 | ok | 1 / 1 | 29.3 | 0.0058 / 0.0117 / 0.0058 | 2.03 | 78688 | 108 |
| mug | voxels 1 | S2 | ok | 1 / 1 | 29.4 | 0.0058 / 0.0131 / 0.0060 | 2.08 | 41080 | 143 |
| mug | voxels 1 | S1 | ok | 1 / 1 | 30.4 | 0.0058 / 0.0131 / 0.0058 | 2.08 | 78736 | 148 |
| crate (diag.) | physical 0.016 | S2 | ok | 1 / 0 | 74.7 | 0.0029 / 0.0043 / 0.1873 | 21.28 | 45664 | 142 |
| crate (diag.) | physical 0.016 | S1 | ok | 1 / 0 | 68.0 | 0.0029 / 0.0043 / 0.1873 | 21.28 | 90432 | 105 |
| crate (diag.) | voxels 1 | S2 | ok | 1 / 0 | 73.9 | 0.0043 / 0.0029 / 0.1874 | 21.29 | 45664 | 130 |
| crate (diag.) | voxels 1 | S1 | ok | 1 / 0 | 69.8 | 0.0043 / 0.0029 / 0.1873 | 21.29 | 90432 | 100 |
| chair (diag.) | physical 0.016 | S2 | non-manifold | 5 / 0 | 59.4 | 0.0414 / 0.0110 / 0.0473 | 32.04 | 26388 | 131 |
| chair (diag.) | physical 0.016 | S1 | ok | 5 / 0 | 61.1 | 0.0398 / 0.0108 / 0.0462 | 32.04 | 51264 | 99 |
| chair (diag.) | voxels 1 | S2 | ok | 5 / 0 | 68.6 | 0.0176 / 0.0065 / 0.0462 | 21.42 | 30168 | 392 |
| chair (diag.) | voxels 1 | S1 | ok | 5 / 0 | 69.2 | 0.0175 / 0.0065 / 0.0462 | 21.42 | 59100 | 215 |

#### S1 at 128

| shape | setting | field | validity | comps / genus | normal p95 (deg) | outline p95 f / s / t (model) | missing % | triangles | wall ms |
|---|---|---|---|---|---|---|---|---|---|
| torso | physical 0.016 | S2 | ok | 1 / 0 | 31.9 | 0.0043 / 0.0043 / 0.0043 | 1.35 | 185416 | 1226 |
| torso | physical 0.016 | S1 | ok | 1 / 0 | 33.6 | 0.0043 / 0.0043 / 0.0043 | 1.35 | 337288 | 864 |
| torso | voxels 1 | S2 | ok | 1 / 0 | 46.1 | 0.0032 / 0.0015 / 0.0013 | 0.65 | 193868 | 1038 |
| torso | voxels 1 | S1 | ok | 1 / 0 | 46.7 | 0.0032 / 0.0015 / 0.0015 | 0.65 | 356464 | 709 |
| head | physical 0.016 | S2 | ok | 1 / 0 | 28.2 | 0.0043 / 0.0075 / 0.0055 | 0.97 | 131288 | 1104 |
| head | physical 0.016 | S1 | ok | 1 / 0 | 28.1 | 0.0043 / 0.0075 / 0.0054 | 0.97 | 230664 | 805 |
| head | voxels 1 | S2 | ok | 1 / 0 | 30.5 | 0.0021 / 0.0024 / 0.0030 | 0.76 | 132304 | 954 |
| head | voxels 1 | S1 | ok | 1 / 0 | 31.6 | 0.0021 / 0.0028 / 0.0030 | 0.76 | 235348 | 709 |
| bottle | physical 0.016 | S2 | ok | 1 / 0 | 18.5 | 0.0043 / 0.0043 / 0.0043 | 1.06 | 159264 | 1223 |
| bottle | physical 0.016 | S1 | ok | 1 / 0 | 17.7 | 0.0043 / 0.0043 / 0.0043 | 1.06 | 301920 | 896 |
| bottle | voxels 1 | S2 | ok | 1 / 0 | 14.4 | 0.0011 / 0.0011 / 0.0011 | 0.47 | 160096 | 938 |
| bottle | voxels 1 | S1 | ok | 1 / 0 | 15.3 | 0.0011 / 0.0011 / 0.0011 | 0.47 | 307624 | 709 |
| mug | physical 0.016 | S2 | ok | 1 / 1 | 29.9 | 0.0044 / 0.0102 / 0.0044 | 1.76 | 163008 | 1059 |
| mug | physical 0.016 | S1 | ok | 1 / 1 | 30.6 | 0.0044 / 0.0102 / 0.0044 | 1.76 | 313472 | 758 |
| mug | voxels 1 | S2 | ok | 1 / 1 | 32.0 | 0.0044 / 0.0117 / 0.0029 | 1.72 | 163096 | 987 |
| mug | voxels 1 | S1 | ok | 1 / 1 | 32.9 | 0.0044 / 0.0117 / 0.0029 | 1.72 | 318360 | 710 |
| crate (diag.) | physical 0.016 | S2 | ok | 1 / 0 | 75.0 | 0.0043 / 0.0043 / 0.1877 | 21.30 | 182672 | 1047 |
| crate (diag.) | physical 0.016 | S1 | ok | 1 / 0 | 71.2 | 0.0043 / 0.0043 / 0.1877 | 21.30 | 361728 | 779 |
| crate (diag.) | voxels 1 | S2 | ok | 1 / 0 | 86.5 | 0.0014 / 0.0014 / 0.1872 | 21.34 | 182624 | 967 |
| crate (diag.) | voxels 1 | S1 | ok | 1 / 0 | 84.7 | 0.0014 / 0.0014 / 0.1872 | 21.34 | 363440 | 737 |
| chair (diag.) | physical 0.016 | S2 | ok | 5 / 0 | 63.8 | 0.0382 / 0.0172 / 0.0484 | 39.41 | 97416 | 2884 |
| chair (diag.) | physical 0.016 | S1 | ok | 5 / 0 | 61.6 | 0.0377 / 0.0172 / 0.0489 | 39.41 | 189648 | 2301 |
| chair (diag.) | voxels 1 | S2 | non-manifold | 5 / 0 | 63.7 | 0.0065 / 0.0032 / 0.0452 | 27.02 | 118828 | 2590 |
| chair (diag.) | voxels 1 | S1 | ok | 5 / 0 | 63.2 | 0.0057 / 0.0032 / 0.0452 | 27.02 | 234976 | 1867 |

## 7. Renders (contact sheets)

One sheet per shape and resolution, from task Q4 (`../task-Q4/sheets/`), copied to `renders/`. Same orthographic camera, framing and lighting in every tile (dev-only Three.js page, captured with Playwright, software WebGL). Columns, left to right: reference surface, S0, strict Blocks, Smooth (distance), S1, S2, S3 no smoothing, S3 physical 0.016. S1, S2 and S3 smoothed use physical 0.016. Each tile carries its candidate name and triangle count. Flat shading shows terraces as they are.

Of the 12 sheets, torso-128 and bottle-128 were opened by eye in Q4. The other ten were produced by the same code and were not opened in Q4 or in this step. The visual gate is Ramsi's.

### torso

torso at 64:

![torso at 64: contact sheet](renders/torso-64.png)

torso at 128:

![torso at 128: contact sheet](renders/torso-128.png)

### head

head at 64:

![head at 64: contact sheet](renders/head-64.png)

head at 128:

![head at 128: contact sheet](renders/head-128.png)

### bottle

bottle at 64:

![bottle at 64: contact sheet](renders/bottle-64.png)

bottle at 128:

![bottle at 128: contact sheet](renders/bottle-128.png)

### mug

mug at 64:

![mug at 64: contact sheet](renders/mug-64.png)

mug at 128:

![mug at 128: contact sheet](renders/mug-128.png)

### crate (mechanical, diagnostic)

crate at 64:

![crate at 64: contact sheet](renders/crate-64.png)

crate at 128:

![crate at 128: contact sheet](renders/crate-128.png)

### chair (mechanical, diagnostic)

chair at 64:

![chair at 64: contact sheet](renders/chair-64.png)

chair at 128:

![chair at 128: contact sheet](renders/chair-128.png)

## 8. Limits of the reference and of this evidence

### What was run
- Q1: Blender 5.2.3 headless (`tools/blender/make-reference-union.py`, one run, about 15 s); `npm run quality:test` (41 tests); `npm run quality:baselines` (36 rows, 98 s); typecheck; check:deps.
- Q2: `npm run quality:render-data`, `npm run quality:sheets` (12 PNGs), typecheck, check:deps, build (no render page in `dist/`).
- Q3: `field.test.ts` and `distance.test.ts` (24 passed), `quality:test` (41 passed), `quality:s2` (258 s), typecheck, check:deps.
- Q3b: `marchingCubes.test.ts` (9 passed), `quality:s1` (472 s, 72 cells), typecheck, check:deps.
- Q4: `roundField.test.ts` (17 passed), full `npm test` (33 files, 343 tests), typecheck, build, check:deps, `quality:s3` (84 cells, 565 s).
- Task reviews (Q1 to Q4, each APPROVED, no blockers) read the records and the diffs and did not re-run the suites.
### Only inspected
- The offline experiment files (Ramsi's Python run at 64) were read, not re-run.
- Q4: only the torso-128 and bottle-128 sheets were opened by eye. The loop orientation in the marching cubes table was checked by tests (signed volume), not derived on paper.
- Not run in any Stage 1 task: Playwright end-to-end tests (no `src/` behavior change). The full `npm test` ran in Q4 only.
- Not done in this step: no test, harness or render was re-run.
### Reference
- Volume scores that use the truth files (`volume` in the JSON) come from the 256 × 256 column raster of exact inside intervals along depth. They cannot resolve features smaller than one raster column (about 0.0013 of the window), and at 128 the voxel centers fall on column boundaries, so the nearest-column lookup picks a side by rounding. The tables above use `volumeExact`, which casts rays through the reference surface at the voxel centers and has no raster limit.
- The truth file is not an analytic shape. A finer sampling of it would not create a finer reference. The surface reference is the Blender model geometry itself (union where parts overlap).
- Surface error uses 20,000 seeded area-uniform samples per direction, nearest reference triangle, and the face-normal angle at the nearest triangle (not interpolated). One run per cell.
- The outline metric rasterises the mesh projection at the mask pixel size, so values are quantised to pixel sizes.
- The reference is six Blender shapes. These scores do not show that a method works on real drawings.
### Blender union preparation (task Q1)
- Script `tools/blender/make-reference-union.py`: read each `o` part of `docs/fixtures/blender-<name>-model.obj` as its own mesh; check each part (every edge in two faces, positive signed volume); measure overlap with the Exact boolean (Intersect) on every pair with touching bounding boxes; union the parts one after another with the Boolean modifier (Union, Exact solver, `use_self` off); triangulate (beauty); write `blender-<name>-model-union.obj` (6 decimals) beside the original. No remesh, no fill, no merging of unrelated parts.
- All parts of all six models are closed. Overlap: head (7 parts, yes), torso (12, yes), bottle (4, yes), mug (2, yes, genus 1 kept), chair (6 parts that touch; the union removes internal contact faces). Crate (1 part) needed none and uses the original.
- Every union is closed and manifold (0 open edges, 0 non-manifold edges). The head union has 4 triangles that collapse under a 1e-6 weld (slivers from the exact boolean; they have no area).
- Agreement with the truth intervals: IoU 0.999988 to 1.000000, 0 columns with a different interval count; largest endpoint difference 0.000024 Blender units (the rounding of the OBJ and truth files).
- No boolean failed and no blocker arose; the Blender MCP session was not used. Details: `../task-Q1/coder-notes.md`, `../task-Q1/reference-union-report.json`.
### Other limits
- A visual hull cannot recover hidden concavities. Rounding and the S3 superellipse test are artist assumptions kept separate from the strict hull. Three silhouettes do not determine a shape in general; the axis-aligned ellipsoid test of S3 checks the implementation on an input that satisfies the assumption.
- S3 without smoothing keeps terraces on the torso (normal p95 at 128: 60.9 against S0 60.5), while on the bottle it gives 8.9 against S0 29.7. Continuous sampling alone does not remove every ridge.
- The outline value 0.008 is the spec's starting value. S0 itself exceeds it on the mug. The mug failure is shared by S0, S2 and S1 at both resolutions.
- Cost at 128: peak typed arrays below 57 MiB for S1, S2 and S3 against the 512 MiB budget; S2 and S3 runs take 1 to 3.5 s on this machine.

## 9. Open questions for Ramsi

1. **Which candidate goes on?** Options in the files: S2 (existing extractor), S3 (continuous rounded field), S1 (marching cubes on the S2 field), each with a smoothing setting. Facts: S3 physical 0.016 at 128 passes every computed gate and no setting passes at 64; S2 fails the mug outline everywhere; S1 repairs the checkerboard non-manifold cells at about twice the triangles and 1.0 degree higher normal p95; S3 no smoothing is visibly banded on the torso. She also decides go, change or stop.
2. **Outline tolerance.** The spec value is 0.008 model units at p95 (half a voxel at 64, one voxel at 128). S0 already measures 0.0131 (64) and 0.0111 (128) on the mug side view, so the value decides whether the mug blocks a candidate. Changing the tolerance changes which rows above fail.
3. **Is local depth tested (Q5)?** Not started. It is a separate assumption layered on the chosen candidate (R5) and is reported per shape. In the offline experiment it changed the torso (extra 5.69% → 3.39%, missing 0.89% → 1.91%) and not the head; that is one organic fixture with separate arms.
4. **App control changes (R8).** Not designed or built. Open items: how the chosen path appears behind the Surface and Rounded shapes controls, whether physical smoothing replaces the Smoothing levels, how the label states the assumption, and that the strict hull stays reachable and labelled (R2.2).
5. **Visual gate.** Her judgement of the renders in section 7 against S0.

Checkpoint Q is not ticked in `tasks.md`. It stays open until Ramsi decides.
