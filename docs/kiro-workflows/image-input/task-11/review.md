# Task 11 review: compatibility panel (commit aa601d9)

Verdict: APPROVED. No blockers.

Evidence
- `src/ui/CompatPanel.tsx` calls `compareViews` from `src/alignment/consistency.ts`. That module uses 64 lines and `MAX_DISAGREEING_LINES = 3`, so a pair warns only above 3 of 64 (R10.3, R10.4).
- Each pair shows its line count and share. Disagreeing lines are listed 1-based, with the origin named (R10.2). The message comes from the core module and names the pair.
- Two-view mode drops the top from the comparison (R10.5). The panel recomputes through `useMemo` on the slot masks and frames (R10.7).
- Build is not gated by the panel. The e2e test checks that Build stays enabled while a warning shows (R10.6).
- The empty-result message appears only when the result is current and `count === 0`. It points to the warnings, or to the frames when the views agree.
- The top-aspect warning appears once in the panel. `Studio.tsx` line 290 filters the build warning that equals `dims.warning`. The e2e test checks one match for `% off)` and one for the stretch sentence (R9.4).
- W : H : D and the frame pixel sizes are carried over from the old inline section (R9.3).
- The e2e test checks all eight examples show "Views agree." (R10.8). It also checks a shifted side frame warns on height with the line list, and a no-shared-volume set builds empty.
- Screenshots are in the task folder.

Verification recorded by the coder: typecheck clean, `check:deps` OK, `npm run e2e` 10 passed and 1 failed. The failure is the mask-controls width assertion at line 151. The task 14 record says it fails identically without the change and is unrelated to this diff. No vitest was run. This is acceptable: the diff adds no pure logic, and `consistency.test.ts` already covers the core.
