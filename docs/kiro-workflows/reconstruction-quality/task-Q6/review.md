# Q6 review (commit 8e894ce)

Verdict: APPROVED. No blockers.

Evidence read: the commit diff (`src/workers/build.ts`, `src/ui/Studio.tsx`, tests, e2e), the coder notes and the commit message. Suites were not re-run. The recorded runs are vitest on workers, ui and export (36 passed), tsc clean, check:deps OK and Playwright (24 passed, including the 17px text and 34px icon rule and the no-external-requests test). Not run, and stated as such: full `npm test`, Blender import (both Q7).

Requirements checked:
- Path: the rounded path runs only when `surface==='smooth' && rounded`, in the existing worker. It calls `reconstructRound` with `extractor:'mc'` and `COMBINED_SMOOTHING` (physical radius 0.016). Blocks and Smooth (distance) branches are unchanged, with only `path` and `notes` fields added. `git diff 5b3c2ab 8e894ce -- src/reconstruction` is empty, so the reconstruction code and hashes are untouched and the purity rule holds.
- Local depth: switch is off by default. It is disabled when the rounded path is not active, and the build input is `roundedField && localDepth`. An assumption warning is shown, and the pipeline notes are displayed. Separated-runs-only behaviour (R5.2) comes from the Q5 code, which is unchanged here.
- Resolution: the rounded path sets 128 on entry, on example load and on upload. 64 and 96 stay selectable, and 8-grid examples stay 8. The initial default stays 64.
- Labels: the result shows "Rounded field (assumption)". The OBJ `# Source:` line records marching cubes, radius 0.016 and local depth state. The page text does not claim that marching cubes looks better. The OBJ writer is unchanged. Memory is bounded by `assertVoxelBudget` in `roundField` (128³ is below the 2^24 cap).
- Verification: e2e covers the torso, head and bottle. Displayed dimensions match the downloaded OBJ bounds within 0.0006. Local depth is checked for stale state after the toggle. The drawn set was screenshot-checked. No runtime AI and no new dependency.
- The UI choices (Smoothing select disabled with its tooltip, Rounded now enabled under Smooth, fixed smoothing) are reported in the coder notes.

Observations, not blockers:
- Resolution 128 stays after the user turns Rounded off or returns to Blocks. It is still selectable and the initial default is unchanged.
- The torso arm-top notch and the thinner local-depth arm are recorded as Q5 limitations. The coder did not view them in the app. The torso, head and bottle previews were asserted, not inspected by eye.
- The requirement to check a body deeper than wide with separate arms belongs to Q5. It is not re-verified here, and that is acceptable.
