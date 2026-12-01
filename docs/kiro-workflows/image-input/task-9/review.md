# Review: task 9 (commit 37a363a)
Verdict: changes requested.

Evidence
- Read the diff (`src/ui/Studio.tsx`, `e2e/studio.spec.ts`), the coder notes, the commit message and Task 9 with R3.2, R3.3, R3.5 to R3.9 and R12.3. Recorded results: typecheck clean, `npm run e2e` 7 passed, `npm test` 258 passed and 1 failed. I did not rerun the suites.
- Browser spot-check (Playwright library with Chrome, 1500 x 1101 layout, fresh build of HEAD in `scratch/r9/dist`; the Playwright MCP browser was not available; the shell guard did not trigger): empty page shows "Front view missing.", "Side view missing.", "Top view missing. Add it, or turn on two-view mode."; Build and Swap are disabled; no visible text under 17 px; Swap and Clear buttons are 18 px text, 52 to 54 px tall; Swap works from the keyboard (focus, Enter) and announces "Front and side drawings swapped." Tooltips follow "Name: short plain action."
- Logic read: the Side camera radio reuses the existing `mirror` setting and `mirrorFrame`, so mask and frame mirror together (R3.2, R3.9 in the UI). Swap exchanges whole slots and is disabled while loading. Clear bumps the ticket and cancels the queue. Missing-view and two-view messages match R3.5 to R3.8.

Blockers
1. The R3.9 property test fails, so the required validation "tests from 6b pass" is not met, and the failure is a real defect that Task 9 exposes to users.
   - `src/alignment/views.test.ts:21` "(right, mask, F) samples the same pixels as (left, mirrored mask, mirrored F)" fails (coder's counterexample: width 7, frame x 5, w 2, nz 3).
   - Cause: `fwdIndex` uses `floor` (`src/reconstruction/convention.ts:48`) and `sidePixel` uses `revIndex` on the mirrored frame (`convention.ts:71`). Mirroring maps `floor(t)` to `w - ceil(t)`. These differ by one pixel whenever a voxel centre lands exactly on a pixel boundary (`t` an integer). The new Side camera switch now makes this reachable: switching Left/Right on a drawing, or building a right-facing drawing against its mirrored copy, can change occupancy for some resolutions and frame widths. R3.9 requires the same physical alignment, and Task 9's own check says a right drawing builds the same mesh as its mirrored copy. The e2e only covers one case that does not hit a tie.
   - The coder left the failure and said it is out of scope. It is a Task 9 acceptance condition (Task 9 validate cites the 6b tests), so it must be resolved here, not carried forward.
   - Correction: make the mirrored pixel exact. Either change the tie rule in `fwdIndex`/`revIndex` so `revIndex(a) = w - 1 - fwdIndex(a)` holds for all integers (for example a mirrored form that uses `ceil(t) - 1` on the reverse axis, applied consistently to front, top and side so the core tests still pass), or, if Ramsi prefers keeping the core, change the Right-camera path to sample with the matching rule and amend the test and `design.md` to state the tie rule. Then run `src/alignment/views.test.ts`, `src/reconstruction` tests and `npm run e2e`, and record the full `npm test` as green.

Non-blocking notes
- Example slots have no source pixels, so the Side camera choice does not appear for examples (coder noted this).
- The e2e rewrote the task-8 screenshot; coder restored it.
