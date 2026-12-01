# Task 12 review: browser runs, full suite, wrap-up

Verdict: APPROVED. No blockers.

Reviewed commit `10d1789` against Task 12 in `.kiro/specs/image-input/tasks.md` and checkpoint D. I did not re-run suites.

## Evidence
- Recorded results (commit message and `coder-notes.md`): `npm test` 288 passed (28 files), typecheck clean, build OK, `check:deps` OK, `check:kiro` OK, `npm run e2e` 16 passed. All required done-criteria commands are recorded as passing.
- Required browser runs are covered by `e2e/studio.spec.ts`: one-click example (line 20), PNG in three views (43), invalid file (55), compatibility warning (266), new JPEGs in all slots with request log (380), new keyboard-only run (399). Arrow-key nudging is skipped as instructed. The run uses frame number fields, Tab and Enter, which satisfies keyboard operability of the controls.
- Request log test only allows body-less GETs to the page origin or `blob:`; the notes also say every test fails on off-origin requests (`afterEach`).
- The changed assertions in the mask-controls test (pixels instead of 16x) match the default of Upscale off from shape-options 9b; the app code is unchanged, so no behaviour was added. This clears the failure recorded in tasks 11, 14, 15 and 16.
- The `npm test` and build runs were before the e2e-only edits; Vitest does not include `e2e/`, so they remain valid.
- Devpost and DevLog entries carry concrete paths and numbers, record the failure, the bare `python` slip and the limitations, and mention only features actually used.

## Notes (not blockers)
- Screenshots rewritten by the e2e run are uncommitted working-tree changes; they are not part of the commit.
- Task 12 is still unticked in `tasks.md`; the finish step handles that.
