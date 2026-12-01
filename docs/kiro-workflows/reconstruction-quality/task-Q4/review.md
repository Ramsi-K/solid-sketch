# Review: Spec 6 Q4 (S3 continuous rounded field)

Verdict: APPROVED. No blockers.

Evidence (read, not re-run): coder notes and commit 90225c8 record roundField.test.ts 17 passed; npm test 33 files / 343 tests; typecheck clean; build passed with no render page or roundField code in dist; check:deps OK; quality:s3 84 cells; hashCheck.allUnchanged true (s0, blocks, smooth, 64 and 128, six shapes).

Checked against the fixed decisions:
- roundField.ts is pure (imports only reconstruction modules), not imported by worker or UI. The only change to existing source is exporting `sampleField` in distance.ts (one keyword), covered by the unchanged-hash check.
- Field = max(round value, strict hull field per view), so the result lies inside the strict hull. Sub-pixel run extents come from zero crossings of the per-view distance at the voxel row's own height (`rowRunExtents`). Extractor is the existing surface nets, as chosen in Q3; marching cubes is not used for S3 and the notes say so.
- Runs with and without light smoothing; the outer layer is forced outside after smoothing.
- The ellipsoid test is framed as a special case that satisfies the exponent-2 assumption and says nothing about other shapes. The header comment and the label state the rounded shape is an assumption (`ASSUMED_ROUND_LABEL`), separate from the strict hull.
- Gates are applied to the organic shapes. The mechanical shapes are diagnostics plus the Blocks hash check. The axis-aligned share is a diagnostic only. No Q5, real-drawing or app integration work. No new dependency (package.json adds only a script). Neutral wording; a search of the diff for AI tool names found nothing.
- Results are reported honestly: S3 without smoothing does not fix the torso terraces, S3 does not beat S2 on every shape, and no setting passes at 64. Run vs inspected is separated: only torso-128 and bottle-128 sheets were opened. The render page is dev-only and not in the build.

Non-blocking observation: where a voxel is inside the hull but not strictly inside a run at its own row (aHalf or bHalf is 0), the round term is skipped and the hull value stays. This is conservative and stays within the hull, and the limits are partly documented.
