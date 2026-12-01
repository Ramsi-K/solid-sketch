# Task 13 review (commit 11ab0b0)

Verdict: APPROVED. No blockers.

Evidence
- R7.3: `removeSpecks` in `src/input/cleanup.ts` labels four-connected inside regions, clears those with area < size, and keeps the largest (first in scan order on ties, strict `>`) when none reach the size. `size <= 0` is a no-op.
- R7.4 order: `extractMask` (`src/input/image.ts`) runs extract, invert (and mirror in the write), `fillEnclosed`, then `removeSpecks`, then flip/turns. Specks are removed before the geometric transforms, matching design section 5.
- Each pixel is pushed to the stack once (`seen` is set on push), so the stack and member buffers of data.length cannot overflow. Allocation is a few typed arrays per call, within budget.
- UI: slider 0 to 2000 with a live label, tooltip in the "Name: action." form, `aria-label`, native keyboard operation. Reset mask clears `speckSize`. The default of 0 is unchanged.
- Tests: `src/input/cleanup.test.ts` (62 lines). The commit records `vitest src/input src/ui` 53 passed, typecheck clean and check:deps OK. No browser run.

Limitations (not blockers)
- No rAF throttle or measured `buildMask` timing was recorded for the slider; design section 14 allows a commit-on-release fallback if it is slow.
- The slider was not exercised in a browser or e2e run. The earlier recorded e2e failure (mask controls width > 640) is stale and was pre-existing in task 14.
