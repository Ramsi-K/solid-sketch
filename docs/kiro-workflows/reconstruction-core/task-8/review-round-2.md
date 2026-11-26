# Task 8 review, round 2
Reviewer: a separate reviewer agent, run after commit `f12dd1c` (not the coder, not a self-review). Only that commit was reviewed. No tracked file was left modified. Mutations ran on a `git archive` copy (deleted afterwards).

**Verdict: approved.** No blocker. One minor finding, three notes. Nothing from round 1 remains open.

## (a) Measurement and the new cap
I ran `npm run measure:limits` once (5.6 s). It overwrites the tracked `measurements.json`, so I read my numbers and then ran `git checkout` on that file. `git status` is clean.

| Synthetic worst case, 1,200,000 triangles | My run | Recorded in `measurements.json` |
|---|---|---|
| vertices (3 per triangle) | 3,600,000 | 3,600,000 |
| positions / indices / OBJ text | 41.2 / 13.7 / 133.4 MB | same |
| peak increase over baseline | **442.5 MB (86% of 512)** | 429.9 MB (84%) |
| within 512 MB | yes | yes |

The harness really uses 3 vertices per triangle: `tools/measure-limits.test.ts` has `const V = 3 * T` with a comment, and `positions = new Float32Array(3 * V)`. Run-to-run spread is about 13 MB, so "84%" is really 84 to 86%.

Is 1,200,000 sound? Yes. The 3-per-triangle measurement (527.5 MB at 1.5M) broke the budget. Peak scales near-linearly with T, and 1.2M gives about 80 MB of headroom (16%) with noise of about 13 MB. The figure is synthetic and still provisional, and the design says so. A 16% margin is fair for that. A plain 256^3 box needs 786,432 triangles (json `fullBox` n=256) and the head needs 628,560 strict and 596,248 section. All are under 1.2M (66% and 52%).

The design account is honest. `design.md` §9 says the first measurement used 2 vertices per triangle, was too optimistic, and that the true worst case measured 527.5 MB and broke the budget. Both old rows are kept and labelled. The 1.2M row matches `measurements.json` (41/14/133 MB, 429.9 MB). The table's 1.5M rows (527.5 and 424.5) are history. I cannot reproduce them from the current json because the harness now runs at the new cap. They match the coder notes and round 1 (411.4 re-run).

## (b) Stale 1.5M references
Grepped src, tools, .kiro, docs, DEVLOG.md and README.md for `1,500,000`, `1_500_000`, `1500000`, `1.5M` and `1.5 million`. Hits: design.md lines 137, 149, 150, 153 (all historical, labelled), coder-notes.md lines 6, 26 and 40 (historical, labelled), and review-round-1 files (a record of that round). No stale reference.

## (c) Mutations on the copy
| Mutation | Result |
|---|---|
| Move `assertVoxelBudget` after the Int32Array tables, before the Uint8Array volume | **Both new tests fail.** Spy test: `expected 11 to be less than 11`. 1e9 test: fails by `TestTimeoutError` (5 s test timeout; the test itself ran 13.5 s). No crash and no RangeError in this environment. The whole file ran in 17.9 s under a 60 s timeout. |
| Spy restricted to `Uint8Array` only, plus the same order mutation | the spy test **passes wrongly** (1 passed). This shows the extension to Int32/Float32/Uint32 was needed. |
| Restore both files | 15/15 pass |

The 1e9 test therefore fails through a timeout, which still fails the suite, but it is slow and its failure message is not about allocation. See finding 1.

## (d) tasks.md
Task 9 now has two bullets: wire `assertTriangleBudget` after the hull and before any mesh buffer with a no-allocation test (R7.4), and re-measure with the real mesher using up to 3 vertices per triangle (R7.1, R7.6). Its requirements line reads `R7.1, R7.4, R7.6, R8`. Task 10 re-measures the real OBJ writer, uses `Blob` parts if the margin is thin, and lowers `maxTriangles` and records why otherwise. Its line reads `R7.1, R9.1, R9.2, R9.4`. The traceability row is `R7 | 3, 8, 9, 10`. These are concrete, checkable bullets inside the tasks. They cannot be skipped silently.

## (e) Coder notes "After the review"
Accurate. Round-1 verdict, counts, the 411.4 versus 424.5 figures, the 3-vertices correction, 527.5 and 429.9, 786,432 and 628,560 all match the diff, json and my run. The admitted mistake is real and matches the diff: the new test now builds `views` first, with the comment "Build the inputs first". It lists `npm test`, typecheck, check:deps and measure:limits as run. It does not list `npm run build`, which I ran.

## (f) Commands
| Command | Result |
|---|---|
| `npm test` | 10 files, 135 tests passed |
| `npm run typecheck` | clean |
| `npm run build` | built, only the existing chunk-size warning |
| `npm run check:deps` | allowlist OK, 13 packages |

## (g) Round 1 items
Finding 1 (tasks 9 and 10): closed. Finding 2 (2T versus 3T): closed, re-measured, cap lowered. Finding 3 (spy only Uint8Array): closed, verified by mutation. Notes: the HullOptions comment is present (hull.ts, `Never forward this from page input or from a worker message`). The provisional-cap wording is now explicit in design §9.

## Findings
1. Minor: the 1e9 test fails only through the 5 s test timeout when the order is broken (13.5 s of allocation work). It works as a guard, but a failure would be slow and say "timed out". Not blocking.
2. Note: a rerun of the harness gives 442.5 MB, not 429.9 MB. Treat the margin as about 14 to 16%.
3. Note: the synthetic OBJ text build took 3.4 to 3.9 s at the cap (notes flag that Task 10 must time the real writer).
4. Note: running `measure:limits` rewrites a tracked file. Anyone re-running it should not commit the diff by accident.
