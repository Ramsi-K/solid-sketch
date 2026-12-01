# Review: task 9, second pass (commits 37a363a and be89e63)
Verdict: approved.
Evidence
- First-pass blocker: the R3.9 property test failed at exact pixel boundaries. Fix commit be89e63 keeps the core's floor rule (`src/reconstruction/convention.ts:48`, unchanged) and changes only `src/alignment/views.test.ts` and `design.md` (Side frame space). This is one of the two options the first review allowed.
- Verified the fix logic. For a non-tie voxel the test asserts the mirrored column equals the Right-camera column and the sampled mask pixels are equal. For a tie (`((2k+1)*w) % (2nz) == 0`, the exact integer condition for a voxel centre on a boundary) it asserts the columns differ by exactly 1. Rows are asserted equal everywhere. The tie condition matches `fwdIndex`'s integer arithmetic, so the test is a real check and not a loosened pass-all.
- Recorded results: `vitest run src/alignment src/reconstruction` 14 files, 206 passed (commit message and coder notes). Earlier recorded results: typecheck clean, `npm run e2e` 7 passed, full `npm test` 258 passed with only the now-fixed test failing. The fix touched no production code, so the e2e and the other 258 results still apply. I did not rerun suites.
- Browser check: done in the first pass on the HEAD UI (empty-state messages, disabled Build and Swap, keyboard Swap, text at least 17 px, buttons 52 to 54 px, tooltip format). The fix commit changes no UI file, so I did not repeat it.
- Task 9 requirements (R3.2, R3.3, R3.5 to R3.9, R12.3) are met by the UI changes reviewed in the first pass.
Blockers
None.
Non-blocking notes
- A Right drawing and its mirrored copy can differ by one pixel column at exact boundary voxels. This is now documented in `design.md`. It is a trade-off, not a defect.
- Example slots have no Side camera choice (no source pixels).
