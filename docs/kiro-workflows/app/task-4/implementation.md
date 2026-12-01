# Task 4: result label

## Changed
- `src/workers/build.ts`: `BuildOutput` gains optional additive fields `shape` ("strict"|"rounded") and `smoothing` (blocks path), `localDepth` (rounded-field path). Mesh, occupancy and hashes are untouched.
- `src/ui/resultLabel.ts` (new): `resultLabel(output)` and `resultViews(output)`, pure, derived from the output only.
- `src/ui/resultLabel.test.ts` (new): every combination, two-view list, fast-check over path/shape/smoothing/localDepth.
- `src/ui/Studio.tsx`: the "Surface:" paragraph is replaced by `data-testid="result-label"` and `data-testid="result-views"`, rendered from `result.output` only.
- `e2e/studio.spec.ts`: three "Surface: ..." assertions now check `result-label` text.

## Commands and results
- `npx vitest run src/workers src/ui`: 7 files, 41 tests passed.
- `npm run typecheck`: clean.
- `npm run build`, then `npx playwright test -g "smooth distance surface builds|rounded field path"`: 5 passed. A first run failed 4 tests because my regex had unescaped parentheses; fixed to plain strings.

## Limits
- `result.description` (OBJ header) is built at build start from the same inputs and does not contradict the label, so it was left as is.
- The shell guard hit 28/32 shells; I ran the documented guard-pause plus `npm run reap-shells` procedure.
- Not committed (the close step does).
