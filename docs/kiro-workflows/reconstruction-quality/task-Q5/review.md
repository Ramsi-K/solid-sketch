# Q5 review, round 2 (commits 8dc4a20 and 996e9b2 after 634ef0c)
Evidence read: diff, coder-notes.md, commit messages, tasks.md Q5. I did not re-run suites. Recorded runs: vitest src/reconstruction 226 passed, tsc clean, check:deps OK, quality:s4 passed twice (24 cells; 36 of 36 Blocks, S0 and Smooth hashes unchanged; geometry identical after the fix). Not run: full npm test, e2e, S4 renders. The notes say so.

## Round 1 finding: resolved
`assign()` in `roundField.ts` now treats every run at least `MAIN_BODY_FRACTION = 0.8` of the widest as main body. Near-equal parts (100 and 101 px) are treated alike. A new test covers parts of 30 and 31 px with and without a 50 px body. The fraction is exported and documented. With one run, `cap` stays Infinity, so single-run rows are unchanged (tested byte for byte). Local depth off builds no cap array, so default output is unchanged.

## Requirements check
- Pipeline in pure `src/reconstruction/roundField.ts`: S3 field, physical smoothing 0.016 (`COMBINED_SMOOTHING`), marching cubes via option `'mc'`, optional local depth. No React, DOM, worker or Three.js import, no new dependency.
- Local depth caps only separated runs and keeps the main body depth (R5.2). It is off by default and labelled as an assumption in `LOCAL_DEPTH_NOTE`. It is verified on the torso and on a generated body 0.4 wide and 0.8 deep with separate arms (body columns identical sample for sample, arms capped at their width).
- Shoulder notch: cause recorded (the cap follows the narrowing arm top, so the tip thins faster than the shoulder). The fix is recorded as a limitation, which the task allows.
- Marching cubes is not claimed to look better. Blocks and Smooth hashes are unchanged. The experimental file is outside tsc and vitest includes. Wording is neutral.
- Cost: about 340k triangles against the 1.2M cap, and about 42 MiB of large typed arrays at 128 against the 512 MiB budget. Notes state this excludes transient arrays and OBJ text.
- 64, 96 and 128 are measured on the four organic shapes. The 64 outline-gate failure for head and mug is disclosed.

## Disclosed limitations, not blockers
- With local depth on at 96 and 128, the torso arm depth (0.124) is below the reference (0.1367) by more than a voxel, failing the thin-part gate. The cause is inferred, not tested. The option is off by default and the failure is recorded.
- The 0.8 fraction means a body only slightly wider than its arms is not distinguished from them. It is a chosen threshold, disclosed.

## Blockers
None.
