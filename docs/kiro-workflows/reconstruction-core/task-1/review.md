# Task 1 review: scaffold and tooling check

Reviewed by a separate reviewer agent (not the coder session). Commit `fa0442f` was made before this review ran, so the review checks a commit that already exists. Only that commit was reviewed. The working tree has later uncommitted changes (smoke.test.ts shown deleted, convention.ts and errors.ts untracked), so I exported the commit with `git archive fa0442f` into `scratch/rv/` (git-ignored) and ran the checks there. No source file was edited.

## Verdict: approved

## Commands run (all with timeouts)
| Command | Where | Result |
|---|---|---|
| `npm run typecheck` | scratch/rv | exit 0 |
| `npm test` | scratch/rv | 1 file, 1 test passed (Vitest 5.1.2, fast-check property plus assertion) |
| `npm run build` | scratch/rv | exit 0, builds `index.html` and `compare.html` |
| `npm run check:deps` | scratch/rv | "Dependency allowlist OK (13 packages)", exit 0 |
| `npm run check:kiro` | real repo | ".kiro/ is not ignored (22 paths checked)", exit 0 (in scratch/rv it fails only because the archive has no `.git`; not a defect) |
| Negative check: copy of `package.json` in scratch/rv with `openai` and `axios` added, then `node tools/check-deps.mjs` | scratch/rv | prints "Dependencies outside the allowlist: openai, axios", exit 1 |

The real `package.json` was not touched.

## Against the Task 1 acceptance list
- Vite, React, TypeScript, Vitest, fast-check: present in `package.json` (lines 20-35 of the commit).
- `three` (dependency) and `@playwright/test` (dev): present.
- Trivial test, type check, production build: pass.
- `tools/check-deps.mjs` fails on a disallowed name and is wired to `check:deps`: proven above. It checks dependencies, devDependencies and optionalDependencies. It does not check peerDependencies, which is acceptable at this stage.
- Scripts `test`, `dev`, `build` exist (`build` runs `tsc && vite build`).
- Vitest `maxWorkers: 2`: `vite.config.ts` line 18.
- R1: no AI or network client libraries in the dependency list. A grep of `src/`, `index.html` and `compare.html` found no `fetch`, `XMLHttpRequest` or `axios`.
- Coder notes: the versions, scripts and check results match what I observed. "Version fallback not needed" is true: TypeScript 7.0.2 and Vite 8.3.8 worked.

## Findings
- Note: the Vite config uses `__dirname` (`vite.config.ts` line 11). Vite prints a warning about `configLoader: 'native'` on every test and build. It does not fail anything. Using `import.meta.dirname` would silence it.
- Note: the tasks.md validation line "the `test-on-save` hook script now finds Vitest" is not mentioned in the coder notes. The check in `tools/run-tests-on-save.mjs` line 8 is `existsSync('node_modules/vitest')`, which is true after install, so the requirement is met. The notes just do not say so.
- Note: the allowlist is a closed 13-name list, so any new legitimate dependency needs an edit to the tool. This is the intended design.

No blocking findings.
