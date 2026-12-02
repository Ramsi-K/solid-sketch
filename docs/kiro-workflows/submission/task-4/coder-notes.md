# Spec 5 task 2 (README Part C4): coder notes
Pre-task HEAD: 3320840899912089fcda326a41c6092525bd48e9

## Changed
- `README.md`: new sections "What happens without a top view" and "When Rounded shapes helps and when it hurts", placed before "Validate". Text written by hand; the generator and checker in the task list (`numbers-source.mjs`) are not part of this step.

## Number trace (all read from `docs/kiro-workflows/reconstruction-core/checkpoint-c/`)
- Slice: grid 128, row 55, 3 pieces: `slice.json`.
- Six-shape strict hull, front+side / three views (1024 px, 64 grid): `shapes-results.json` `twoHull`, `threeHull` extraPct/missingPct: head 36.5/15.0, torso 53.0/16.8, bottle 27.8/4.4 (missing 0.4), mug 49.8/1.6, crate 0/0, chair 0/0.
- Rounded column: `threeRound2`: head +3.7 -0.7, torso +5.7 -0.9, bottle +0.8 -0.6, mug +1.4 -1.9, crate -21.2, chair -19.3. "About a fifth": 21.2 and 19.3.
- Head: `blender-head-results.json` 1024/64: twoHull IoU 0.7089, 41%; threeHull IoU 0.8408, 18.9%. Image size 1024 to 64 px: two-view strict IoU 0.7069 to 0.7123 across rows (about 0.01).
- Limits text: Checkpoint C README "Limits" and "Measurement notes".

## Checks
- Checkpoint C README tables compared with the JSON files by reading: no disagreement found (the 256/128 three-view IoU 0.8395 is printed as 0.840 in that README, a rounding choice). Nothing in `docs/kiro-workflows/reconstruction-core` was edited.
- `npm run check:kiro`: passed (38 paths).
- The experiment is a round section with exponent 2, not the shipped Rounded field. The README says so; the shipped setting was not re-measured.
- Not done here: closing items (tasks.md status line, DevLog entry, push) which the brief assigns to after approval.
- Smoothing, revolve and hollow are not mentioned.

## Iteration 2
Pre-iteration HEAD f8777cedf871a4c76e1114f2e7c5f0f677b192d1. Fixed review finding: README image-size sentence now gives both ranges (two-view 0.707 to 0.716, three-view 0.828 to 0.850, from blender-head-results.json). Docs only, no tests run.
