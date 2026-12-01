# Task 9: Views: side camera, swap, two-view mode
## Done
- `src/ui/Studio.tsx`: Side card has a "Side camera" choice, Left or Right, with a plain note of which way the face points. It uses the existing mirror setting, so the mask and frame mirror together (`mirrorFrame`). Front and Top keep "Mirror horizontally". A note "Shown mirrored so the face points left." appears when Right is chosen.
- "Swap front and side" exchanges the two slots whole (mask, frame, settings, name, error, note). It is disabled while either slot is loading.
- "Clear front/side/top" on each loaded card cancels any queued import for that slot.
- Missing-view messages on the cards ("Side view missing.", "Top view missing. Add it, or turn on two-view mode."). Two-view mode marks Top "(not used)" with a note and keeps the top content.
- The result area shows "Occupied voxels: N" so the e2e test can compare builds.
- `e2e/studio.spec.ts`: "views: side camera, swap, clear, two-view mode". A right-facing side drawing marked Right gives the same occupied-voxel count as its mirrored copy marked Left. Also covers swap and swap back, missing side disables Build, cleared top disables Build and offers two-view mode, two-view mode enables Build and shows the warning.
## Checks
- `npm run typecheck`: clean.
- `npm run e2e`: 7 passed.
- `npm test` (once, bounded): 258 passed, 1 failed. The failure is `src/alignment/views.test.ts` "(right, mask, F) samples the same pixels as (left, mirrored mask, mirrored F)", a random property test (counterexample: width 7, frame x 5, w 2, nz 3). `fwdIndex` and `revIndex` round differently at exact half-pixel boundaries, so they are not exact mirrors. This is in code from an earlier task that I did not touch; I left it alone. It needs its own fix (rounding rule or the test's expectation).
## Notes
- Example slots have no source pixels, so the Side camera choice appears only for uploaded drawings.
- e2e rewrites `docs/kiro-workflows/image-input/task-8/mask-controls.png`; I restored it and did not commit it.

## Review fix pass
- Finding: R3.9 property test failed at exact pixel boundaries. Mirroring turns `floor(t)` into `ceil(t) - 1`, so with an integer `t` (voxel centre on a boundary) no single rule makes the two directions agree (for example the exact middle with even width and odd cells). I kept the core's floor rule and changed the test and `design.md` (Side frame space) to state it: exact match everywhere except ties, where the columns differ by exactly one pixel; rows always match.
- Ran: `vitest run src/alignment src/reconstruction` 14 files, 206 passed. Full `npm test` not rerun in the fix pass (as instructed).
