# Review: FEAT-011 (Spec 5 task 11, demo video plan)

**Verdict**: APPROVED

Commit 6786ed1 adds `docs/submission/video-plan.md` and the coder notes only. Docs only, no dependency change, no `.research/` file in the commit, and no forbidden names found by grep.

## Acceptance criteria
- Timings: nine consecutive shots, 10+20+18+20+22+18+30+24+8 = 170 s = 2:50. The arithmetic is shown in the plan and is correct.
- Clicks name real labels: Start with an example, Head, Torso, Crate, Angular, Rounded, Build model, Two-view mode, Download OBJ, Left side, Top, Isometric, Wireframe and Solid all appear in `src/ui/`. The status texts "Model ready. Inspect it and export." and "OBJ downloaded. In Blender import with Forward -Z, Up Y." match `Studio.tsx`.
- Verification: the click path was not run, and the plan and notes say so. The e2e tests are cited per shot, which the FEAT allows.
- Examples: only Head, Torso and Crate are used, all in the built-in set. Blender import uses Forward -Z, Up Y. A "Ramsi decides" section exists. Open items are marked "assumed, Ramsi to confirm".

## Minor notes (not blocking)
- The word counts for the shot 2 caption (listed 13, actual 12) and shot 4 caption (listed 12, actual 13) are off by one. Both are far under the cap.
- The plan lives at `docs/submission/video-plan.md`, not the spec's `docs/demo/plan.md`. This follows the FEAT and the coder notes record it. The spec path and the `demo.mjs` check are for the closing step to reconcile.
- The Kiro shot does not name the MCP servers that R13.2 lists. The shot is described as "plan only", so this is acceptable.
- The working tree has uncommitted changes to unrelated PNGs and `shape-options/task-13/review.md`. They are not part of this FEAT's commit.
- Closing items (tasks.md tick, DevLog entry) are still to do, as the notes state.
