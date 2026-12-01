# Review: image-input task 17 (empty image crash), commit dbbbcd4

Verdict: APPROVED. No blockers.

- Fix: `Studio.tsx` import (`onDone`) checks `hasInside(mask)` before `tightFrame`. An empty mask gets the full-image frame, so no negative frame is created. It sets the existing "Empty silhouette in the front view..." error. `ready` (line 262) requires no `errors[n]` on required views, so Build stays disabled. The slot is kept, so threshold and Invert stay reachable, and the recovery path in `settings()` (line 206) clears the error.
- Compatibility check: `bandsByView` returns early and `CompatPanel` receives `{}` when any loaded view is empty. This also covers the same state reached by changing the threshold later. Both guards sit before `compareViews`, so the "-96" typed-array throw cannot be reached.
- Regression test: `e2e/studio.spec.ts` "an all-white image in Front..." loads the head example, imports a white PNG, and asserts the message, a visible Build button and Front input, and no page errors. The coder recorded it failing before the fix and passing after (commit message and coder-notes).
- Scope: 4 files plus notes, all confined to this fix. No dependency changes. No CSS or text-size changes, so the 17px rule is unaffected.
- Verification evidence: typecheck, build, the targeted Playwright test and vitest (99 passed) are recorded. Full e2e and check:deps were not run, and both are disclosed. Nothing in the diff touches dependencies, so I do not consider them required here.
