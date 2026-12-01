# Review: Q3b marching cubes (commit 899d38a)
Verdict: APPROVED. No blockers.

- Condition met. `task-Q3/s2-result.md` documents an extractor-related failure that marching cubes could fix: torso 128 at 0.5 voxels and five chair cells, with checkerboard faces and 4-triangle edges, and it states "What marching cubes could fix". The file's own opinion that this does not justify building Q3b does not change that the task text and Ramsi's wording ("documented extractor-related failure") are satisfied. Building is consistent with them. The earlier skip commit (bdef155) is withdrawn in the coder notes.
- R4.1 (S1): `src/reconstruction/marchingCubes.ts` is new, with a TypeScript case table built at first use (no pasted table) and no dependency. Its imports are only `./convention`, `./limits` and `./mesh`, so it is pure. Nothing outside its test imports it, so it is not wired. It uses the same padded field, sign convention and triangle limit as the S2 surface nets.
- No app code changed. The commit touches the new module and test, `tools/quality/candidates.ts` (`runS1`), `tools/quality/s1.test.ts`, the `quality:s1` script in `package.json`, notes and `results-s1.json`. `distance.ts` is untouched.
- Existing hashes unchanged: recorded `hashCheck.allUnchanged` true (s0, blocks, smooth, 36 runs). S1 occupancy equals S2 in all 72 cells.
- Evidence separates run from inspected. Run: 9 unit tests, `quality:s1` (72 cells, all S1 meshes valid, the 6 S2 failures fixed), typecheck, check:deps. Inspected only: loop orientation. Not run: full suite, e2e, renders. The coder also states honestly that S1 gives a slightly higher normal-angle 95th percentile than S2 and repairs only the manifold failure.
- Wording is neutral. A grep of the new files and notes found no mention of any AI tool or assistant.
- I did not re-run the suites.
