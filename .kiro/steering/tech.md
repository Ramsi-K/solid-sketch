# Tech

- Proposed stack: Vite, React, TypeScript, Canvas 2D (masks and alignment), Three.js (preview), Web Worker (reconstruction). Validate in the spike; the stack may change.
- Geometry core in `src/reconstruction/` is pure TypeScript with no React, DOM, worker or Three.js imports.
- Tests: Vitest and fast-check for the pure pipeline; a few Playwright end-to-end runs. Vitest `maxWorkers` at most 6 (hook uses 2).
- During iteration run affected tests only. Run the full suite once before review.
- Bound every long command with a timeout. Never launch bare `python`; use an explicit interpreter and script.
- Machine has 16 GB. Budget voxel arrays and mesh buffers. No unlimited resolution, no duplicate allocations.
- Windows Git Bash: `node` is aliased to `winpty`; piping input into it fails in that shell. Hooks are unaffected.
- Git: stage specific paths, never `git add -A`. Commit and push regularly. `.kiro/` must never be ignored (`npm run check:kiro`).
- Parallel workflows can share this working tree and its git index. To keep every commit atomic: commit with explicit paths (`git commit -m "..." -- <path> <path>`), which commits only those files even if another agent has staged others; if git reports `index.lock`, wait a few seconds and retry; push, and only if the push is rejected run `git pull --rebase --autostash origin main` and push again (a plain `git pull --rebase` refuses to run while another agent has uncommitted files in the tree; `--autostash` sets them aside and puts them back). Never commit or revert files another workflow owns. Workflows whose files overlap (for example two specs editing `src/`) each run in their own git worktree on their own branch, merged into main one at a time with the tests re-run after each merge.
