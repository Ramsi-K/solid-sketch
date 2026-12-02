# Submission task 1 (FEAT-004): itch.io static build and zip

Pre-task HEAD: `32139b3316a75901d3193bfd7c5090e0115d5934`

## What changed
- `tools/submission/itch.mjs`: file picker (keeps only files reachable from `dist/index.html`, so `compare.html` and `assets/compare-*.js` drop out), `checkSite`, a minimal zip writer (`makeZip`, node:zlib deflate, fixed 1980-01-01 timestamp) and `listZip`.
- `tools/itch-build.mjs`: reads `dist/`, checks, writes `scratch/itch/site/` and `scratch/itch/solid-sketch-itch.zip`. Exits 1 if `dist/index.html` is missing or a check fails.
- `package.json`: script `itch:build`. No dependency added.
- `tools/vitest.submission.config.ts` and `tools/submission/itch.test.mjs` (6 tests, one fast-check property for zip round trip).
- `.kiro/specs/submission/tasks.md`: dated Status lines on tasks 0 and 5 (neither ticked).

## Checker
Fails on: `index.html` not at root, any compare file, no `assets/reconstruct.worker-*.js`, an `http(s)://` URL in html/js/css, a root-absolute `src`/`href`/`url()` path, a protocol-relative URL. Allowed URL-shaped text: `http://www.w3.org/...` (XML namespace names in the Three.js and React bundle) and `https://react.dev/errors/` (error message text). Neither is fetched by the page.

## Results (build at HEAD above plus this change)
- `npm run build`: passed.
- `node tools/itch-build.mjs`: wrote `scratch/itch/solid-sketch-itch.zip`, 263,732 bytes, 11 files: `index.html` (515 B) at root; `assets/main-*.js` 50,371; `assets/styles-*.js` 805,329 (largest); `assets/styles-*.css` 13,121; `assets/reconstruct.worker-DSJRek3t.js` 27,117 (worker present); six `assets/blender-{bottle,chair,crate,head,mug,torso}-*.js` example chunks (26,630 to 40,902). No `compare.html`, no `compare-*.js`.
- Extracted the zip with `C:\Windows\System32\tar.exe`; `diff -r` against `scratch/itch/site/` showed identical.
- `npx vitest run -c tools/vitest.submission.config.ts`: 6 passed.
- `node tools/check-deps.mjs`: OK (13 packages).
- `git check-ignore scratch/itch/solid-sketch-itch.zip`: ignored, so the zip is not tracked.

## Deviations and limits
- Spec task 5 says to use `tar -a` and no hand-written zip writer; FEAT-004 asked for plain node, so a writer is used and checked by extraction with Windows tar.
- Not done (cut order): `--twice` reproducibility run, first-load size report, host upload limits, `--expect-worker` flag (the worker check is always on). The writer is deterministic (tested for equal output on equal input), but no second full build was compared.
- Task 0 (host probe) needs a real host upload and is not done. Nothing was uploaded; the zip has not been tested on itch.io.
- The `.test.mjs` files run only through `tools/vitest.submission.config.ts`, not `npm test`.
