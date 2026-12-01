# Review task 6 (presets)
Verdict: APPROVED. No blocker or major findings.

Evidence:
- Diff touches only src/ui/Studio.tsx, new src/ui/presets.ts and presets.test.ts. No reconstruction, worker or export changes, so mesh and occupancy are unchanged. No dependency change.
- PRESETS values match FEAT-006. applyPreset calls invalidate(), sets only surface, rounded, smoothing, resolution and localDepth, then builds via start(p) if ready. Otherwise it shows "Preset set. Add the missing drawings, then Build." and no error. twoView and depth are untouched.
- start(o?) reads the override. rev.current is incremented synchronously in invalidate, so the build's version matches the new revision and the result is not stale. The Build button calls start() explicitly, so a click event is not read as an override.
- Tooltips match the specified text. Buttons use class btn (17px rule in CSS) and are native buttons, so they are keyboard operable. Examples still only load.
- npx vitest run src/ui re-run: 29 passed.

Minor (not blocking):
- The not-ready message also appears when the cause is an image error or an invalid depth, not only missing drawings.
- No browser test of the presets yet; plan task 7 covers it.
