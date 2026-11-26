# Task 1: Scaffold and tooling check

Run by the orchestrator session directly (no workflow launched), at Ramsi's request.

## Done
- Installed the current stable versions: Vite 8.3.8, React 19.3.1, TypeScript 7.0.2, three 0.187.0, Vitest 5.1.2, fast-check 4.11.0, Playwright test 1.65.1, plugin-react 6.3.0.
- Added `tsconfig.json` (strict, `noUncheckedIndexedAccess`), `vite.config.ts` (two pages: `index.html`, `compare.html`; Vitest `maxWorkers: 2`), page shells under `src/ui/`.
- Added `tools/check-deps.mjs` and `npm run check:deps`: fails on any dependency outside a 13-name allowlist (R1).
- Added scripts: `dev`, `build`, `typecheck`, `test`, `check:kiro`, `check:deps`.
- Removed `.gitkeep` files from `src/` folders that now hold real files. `public/examples/` still has one.

## Checked
- `npm run typecheck`: passes (TypeScript 7.0.2).
- `npm test`: 1 test file, 1 test passes (Vitest and fast-check smoke test).
- `npm run build`: builds both pages.
- `npm run check:deps`: passes (13 packages).

## Version fallback
Not needed. TypeScript 7 and Vite 8 worked together on the first try.

## After the review
- Verdict: approved, no blocking findings (`review.md`, `review.json`). The commit was made before the review ran, which broke the agreed order. The review was run afterwards by a separate reviewer agent.
- Minor note taken: `vite.config.ts` now uses `import.meta.dirname` instead of `__dirname`. The change is covered by the Task 2 review.
- Note taken: the `test-on-save` hook script finds Vitest (`tools/run-tests-on-save.mjs` checks `node_modules/vitest`), which is true after install.
