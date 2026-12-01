# Task 20 review: top-aspect warning (commit 1ce5a82)
Verdict: APPROVED. No blockers.

- Duplicate removed: `sizing.ts:44` already holds the percentage and "stretched to fit"; `CompatPanel.tsx` now renders `dims.warning` once with no suffix.
- Decision honored: with a typed, valid Depth (`Studio.tsx:339`, `depth!==''&&depthValid`), the warning is replaced by "Top view stretched to match your depth." (shown only when a warning exists). Invalid Depth keeps the normal warning.
- Regression test: `CompatPanel.test.tsx` "task 20" (3 tests, incl. property). Coder recorded 3 failed before the fix and all pass after, plus typecheck clean. Evidence accepted, not re-run.
- Scope: 4 files (component, one prop pass-through, test, notes). No dependency change.
- Text size: reuses `.note`/`.warn`, body font 18px (>=17px).
