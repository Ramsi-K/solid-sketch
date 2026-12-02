# Review: FEAT-007 (Spec 5 task 2, README Part C4), iteration 2
Range: 3320840..1864781 (README.md, coder-notes.md). Verdict: APPROVED.

## Acceptance criteria
- Headings: both exact headings are present.
- Numbers traced: every table cell matches `shapes-results.json` (1024 px, grid 64 rows: twoHull, threeHull, threeRound2). Head IoU 0.7089/41% and 0.8408/18.9% match `blender-head-results.json`. Slice (grid 128, row 55, 3 pieces) matches `slice.json`. The quoted limits match the Checkpoint C README.
- Previous finding fixed: the image-size sentence now gives two-view 0.707 to 0.716 and three-view 0.828 to 0.850. I computed min/max over all 15 rows of `blender-head-results.json`: 0.7069 to 0.7157 and 0.8276 to 0.8504.
- Rounded numbers are labelled as the exponent-2 experiment, not the shipped field, and kept apart from the strict hull. "Assumed round section" matches the app wording. No promise of internal facial features.

## Constraints
No dependency change (package.json unchanged), no `.research/`, no competitor or other AI tool names in README or notes, no UI changes, no stretch features. `check:kiro` pass is recorded by the coder, not re-run.

## Minor, not blocking
The commit also reformatted unrelated README parts (layout table, blank lines). Closing items (tasks.md status, DevLog, push) remain for after approval.
