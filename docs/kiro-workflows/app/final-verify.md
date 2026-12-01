# Spec 3 final verification (2026-12-02)

Run on `main` at commit `e367260`, once each, bounded with a timeout. No fix was needed; no source file changed.

| Command | Result |
|---|---|
| `npm test` | exit 0. 37 test files passed, 374 tests passed, 0 failed (9.03 s). |
| `npm run typecheck` | exit 0 (`tsc`, no errors). |
| `npm run build` | exit 0. Built in 275 ms. Vite warned that one chunk (`dist/assets/styles-*.js`, 804.86 kB, gzip 216.30 kB) is over 500 kB. |
| `npm run check:deps` | exit 0. Dependency allowlist OK (13 packages). |
| `npm run check:kiro` | exit 0. `.kiro/` is not ignored (36 paths checked). |
| `npm run e2e` | exit 0. 35 passed, 0 failed (33.5 s), Playwright, Chrome, production build. |

Notes
- The e2e test at `e2e/studio.spec.ts:253` rewrites `docs/kiro-workflows/shape-options/task-9b/upscale-off.png` and `upscale-on.png`. After the run both files differed from the committed versions in bytes. Both were restored with `git checkout -- <path>`, so tracked files are clean.
- Review checkpoint E is not ticked.
