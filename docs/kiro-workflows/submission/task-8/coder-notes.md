# Coder notes: FEAT-011 (Spec 5 task 11, demo video plan)

Pre-task HEAD: 17fb4c4346cd94ae40e0e911cf441ccf5e617ee6

## Changed
- `docs/submission/video-plan.md` (new): nine-shot table, click path and caption per shot, preparation list, verification list, take log, "Ramsi decides" table.

## Checks
- Timing arithmetic: 10+20+18+20+22+18+30+24+8 = 170 s = 2:50. Consecutive start/end times, no gap or overlap.
- Caption word counts are at most 2.5 words per second for every shot (largest ratio: shot 1, 8 words in 10 s against a cap of 25).
- Every quoted label was checked in `src/ui/Studio.tsx`, `src/ui/viewControls.tsx`, `src/ui/examples.ts` (Start with an example, Head, Torso, Crate, Angular, Rounded, Build model, Two-view mode, Download OBJ, Left side, Top, Isometric, Wireframe, Solid).
- Click path was not run in the browser. Existing e2e tests that cover it are cited in the plan. No code run; docs only.

## Not done
- No dry run, so timings are planned, not measured.
- Spec `tasks.md` tick and DevLog entry are left for the closing step after approval.
- Spec text says the plan lives at `docs/demo/plan.md`; the FEAT names `docs/submission/video-plan.md`, which is used.
