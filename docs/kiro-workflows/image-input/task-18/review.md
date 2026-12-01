# Review: image-input task 18 (commit 9b61cba)
Verdict: APPROVED. No blockers.

- Requirement: Studio.tsx width/height inputs now call `setFrameSize(frame, key, value, !!lockAspect[n])`. Locked 200x300, width 100 gives height 150; height 90 gives width 60. The result passes through `frame()` and `clampFrame` (frames.ts:18). x/y fields are unchanged. Unlocked behavior is unchanged. Pointer resize is untouched.
- Regression test: `setFrameSize` tests in frames.test.ts (examples plus a property test). The coder recorded 3 of 9 failing before the fix because `setFrameSize` was missing. They fail without the fix.
- Scope: one pure helper, one changed line in Studio.tsx, tests and notes. No new dependency (package.json untouched; check:deps OK).
- Text size: no CSS or font changes.
- Evidence: vitest alignment+ui 62 passed, typecheck, build, check:deps recorded. A browser check was not run, and the wiring is a single call that is simple to read. Only at the clamp limit (4x image size) could the ratio differ, which is acceptable.
