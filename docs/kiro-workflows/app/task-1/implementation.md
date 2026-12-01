# Task 1 coder notes: spec text update (finish plan, FEAT-001)

Docs only. No source file changed.

## What changed
- `.kiro/specs/app/requirements.md`
  - Introduction, Priority table (new "Not planned" row), Assumptions (depth is a build input, examples load only, built structure note).
  - R2.1: examples load only; only the Blocky and Rounded presets build straight away.
  - R3.1 as built ("Starting build…" then one stage message); R3.2, R3.4, R3.5 not planned.
  - R5.4: an input change during a build cancels it, status "Inputs changed. Build to update the model.", no result from a cancelled build is shown.
  - R6.6 not planned.
  - R7 rewritten: Depth is the text field (blank = from side), a build input; a change calls `invalidate()`, cancels a running build and marks the result out of date. No post-build slider, Reset depth or `scaleDepth`. R7.6 not planned. `CompatPanel` `depthTyped` unchanged.
  - R8, R9: R9.2 (Export older result) not planned; "or export the older result" removed from R9.1; `-older` removed from R8; R9.3 to R9.6 kept (R9.4, R9.6 wording lost the second button).
  - R10.3, R11 (R11.3 to R11.5 not planned), R12.4, R13, R14.2, R14.4 reworded to match; R14.7 not planned.
  - New R16 (presets), R17 (result label), R18 (file name and "Preparing the file…"), each with a property-test idea. The no-AI requirement R1 is untouched.
- `.kiro/specs/app/design.md`: new section 1a (built structure: pure `build.ts`, 9-line worker, `Studio.tsx` state); sections 3 to 7 marked "Not planned (Ramsi, 2026-12-01)"; section 8 rewritten for the Depth text field; section 9 note for Export older result; interface table and layout without slider, Reset depth and older button; section 15 answers (3, 5, 7, 10, 13; question 1 no longer applies); coverage table has R16 to R18.
- `.kiro/specs/app/tasks.md`: tasks 2, 3, 6, 7, 9, 10, 11 are `[-]`; tasks 1, 4, 5, 8a, 8b, 8c rewritten to the remaining work and kept `[ ]`; new task 12 (controls guide); schedule cut text, preface lines, notes and the coverage table updated. Review checkpoint E is still `[ ]`.

## Commands run
- `npm run check:kiro`: passed (".kiro/ is not ignored (36 paths checked)").
- `git diff --stat`: only the three `.kiro/specs/app/*.md` files (plus this record).

## Limits
- I did not have the numbered decision list, only the FEAT steps. I mapped decisions 3, 7, 8, 9, 10, 13 to the step text. Design section 15 answers are recorded only where a step states the outcome (3, 5, 7, 10, 13); questions 8 and 9 (hosting, `?stageDelayMs`) are left open. `?stageDelayMs` is not built, so the Cancel browser test (task 8b) must use real timing or Ramsi must decide on a test aid.
- R7.5 (depth text kept on example load) is from reading `Studio.tsx` (only one `setDepth` call, in the field's `onChange`); no test covers it yet.
- Requirements text for R16 does not list the preset settings; they live in `src/ui/presets.ts` (task 4).
- Task 12 was added; the finish plan's task numbers differ from `tasks.md` numbers (finish task 2 and 3 = tasks.md 1; finish 4 and 5 = tasks.md 4 and 5; finish 6 = tasks.md 4 and 5; finish 7 = 8a; finish 8 = 8b; finish 9 = 12; finish 10 = 8c).
