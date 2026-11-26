# Tech

- Proposed stack: Vite, React, TypeScript, Canvas 2D (masks and alignment), Three.js (preview), Web Worker (reconstruction). Validate in the spike; the stack may change.
- Geometry core in `src/reconstruction/` is pure TypeScript with no React, DOM, worker or Three.js imports.
- Tests: Vitest and fast-check for the pure pipeline; a few Playwright end-to-end runs. Vitest `maxWorkers` at most 6 (hook uses 2).
- During iteration run affected tests only. Run the full suite once before review.
- Bound every long command with a timeout. Never launch bare `python`; use an explicit interpreter and script.
- Machine has 16 GB. Budget voxel arrays and mesh buffers. No unlimited resolution, no duplicate allocations.
- Windows Git Bash: `node` is aliased to `winpty`; piping input into it fails in that shell. Hooks are unaffected.
- Git: stage specific paths, never `git add -A`. Commit and push regularly. `.kiro/` must never be ignored (`npm run check:kiro`).
