# Spec 5 task 9 (FEAT-012, repository readiness scan): coder notes

Pre-task HEAD: 312d112707234c67ea71255167bd96e1b911f371

## Scan results
- `.research/`: `git ls-files` lists 0 paths under it; `git check-ignore .research` confirms it is ignored. Not touched.
- Other AI tool or provider names: a case-insensitive `git grep` over tracked files (a pattern of common assistant, model and provider names) found one package-name mention in these files. It was in a rejected-test-dependency note, and the files were `DEVLOG.md`, `.kiro/specs/submission/requirements.md`, `docs/kiro-workflows/submission/spec-review.md` and the task-3, task-6 and task-7 reviews. All were reworded to "an AI-service package" or "package name". The check wording is unchanged in meaning.
- Not fixed, reported to Ramsi: `docs/kiro-workflows/reconstruction-core/task-1/review.md` (and its `review.json`, same mention). The task rules exclude that folder (Spec 5 open question 18).
- Commit messages: `git log --format=%B` has 0 hits.
- Competitor products: Spec 5 holds no explicit competitor list, only the allowlist rule (R7). The scan used a pattern of well-known 3D modelling and image-to-3D product names. It had 0 hits in tracked files. This is a screen, not proof; Ramsi reads at Checkpoint H.
- Remaining generic word hits (`cursor` in CSS and code, `docs/submission/video-plan.md`) are the mouse pointer, not a tool name.
- Licence: `LICENSE` tracked, MIT, Copyright (c) 2026 Ramsi Kalia.

## Clean clone
`git clone . scratch/clone` (HEAD 312d112), `npm ci` (110 packages, 5 s), `npm run build` exit 0 (9 s total with npm ci; the large-chunk warning is the existing one). `npx vitest run src/export src/alignment` in the clone: 6 files, 61 tests passed. The clone is of committed HEAD, so it excludes the doc rewording above, which touches no code.

## Checks in the main tree
`npm run check:kiro`: ".kiro/ is not ignored (38 paths checked)". `npm run check:deps`: "Dependency allowlist OK (13 packages)".
