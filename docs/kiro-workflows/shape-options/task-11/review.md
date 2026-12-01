# Review: task 11 Smooth surface display fix (b726f98)
Verdict: APPROVED.

- Fix: `src/ui/Studio.tsx` shows Rounded shapes `false` and Smoothing `0` while Surface is Smooth. The `rounded` and `smoothing` state and the build input are untouched, so the earlier values return on Blocks. This matches Ramsi's decision.
- Regression test: `e2e/studio.spec.ts` adds a test that sets on/Medium, switches to Smooth and expects "off", disabled and value 0. It then switches to Blocks and expects on and 8. The coder notes record it failing before the fix (received "Rounded shapes: on") and passing after.
- Worker unchanged, and no new dependency. The diff touches only Studio.tsx, the e2e spec and the coder notes. No font sizes changed.
- Recorded evidence: typecheck, build, Playwright 18 passed, vitest ui/workers 20 passed. This is sufficient. A unit test was not possible for lack of a DOM test library, which is justified.
- The Smooth path stores no new state, so no build input differs from the old behaviour.

No blockers.
