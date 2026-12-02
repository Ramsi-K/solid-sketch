# Review FEAT-005 (Spec 5 task 2, itch embed harness)

**Verdict**: APPROVED

Commit 1a00c99 (since pre-task HEAD 2012188) adds `tools/itch-harness.mjs`, notes, report JSON, one screenshot, spec status lines and a DevLog entry. I read the recorded results and did not re-run the suites.

## Acceptance criteria
- Harness passes (worker loads, 5 examples build, Rounded 64 and 128 builds finish, OBJ downloads, 0 external requests): met. The report records 105 requests, 0 external; head-64 28,884 v / 57,764 f; head-128 116,106 v / 232,208 f. The command is recorded in the notes and the DevLog.
- Recommended embed size and fullscreen advice with numbers: met. 1280x800 (minimum 1280x720), no scroll from 1280x720 up, one column about 3,300 px tall below 1280 px wide. Fullscreen marked "assumed, Ramsi to confirm".

## Constraints
- No new dependency: package files untouched. Uses the already installed Playwright.
- No `.research/` files in the commit. No competitor product or other AI tool named in the added lines. Matches for "blender" are the app's own example chunk names and the export target.
- DevLog entry is factual, lists Kiro features used and unused, and states credit use is unknown. Limits recorded: the itch default embed size and the real-host sandbox were not measured, and variants A and C, the negative runs and the keyboard run were cut. The task asked for layout at the itch default size. The notes say it was not measured and make no claim about it.
- Spec tasks.md status lines are dated and say what is not done. Screenshot is 114 KB.
- Privacy fact is stated as a local measurement only.

## Non-blocking notes
- Counts were not compared with the on-screen summary. This is recorded as not done.
- Unrelated modified screenshots under `docs/` were left uncommitted, as the notes say.
