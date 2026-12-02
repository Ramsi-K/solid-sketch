# Task 7 coder notes: uneven preview sizes (FEAT-002)

Pre-task HEAD: e61e8f352cb606b0daddd254e3a98d36a6667eac

## Change
`src/ui/styles.css`: the Top preview cap in the left drawings panel went from `max-width: 320px` to `max-width: 240px` (one line). Front and Side stay in two columns, Top spans both. Labels and behaviour unchanged. The duplicate `.slot-head h3` and `.sel-tag` blocks were not touched (CSS cleanup deferred).

## Measured preview canvas sizes (head example loaded, px, width x height)
| Viewport | Front / Side before | Top before | Front/Top height before | Front / Side after | Top after | Front/Top height after |
|---|---|---|---|---|---|---|
| 1440 x 900 | 201 x 158 | 320 x 252 | 63% | 201 x 158 | 240 x 189 | 84% |
| 1280 x 800 | 174 x 137 | 320 x 252 | 54% | 174 x 137 | 240 x 189 | 72% |

Both after-values meet the 70% criterion. Measured with a throwaway Playwright script in `scratch/` (git-ignored) against the dev server.

## Verification
- `npx vitest run src/ui`: 7 files, 29 tests passed.
- `npm run e2e`: 41 passed.
- The e2e run rewrote screenshots under `docs/kiro-workflows/`; they are not part of this commit.

## Limitation
At 1440 x 900 the Top preview is centered in a full-width row, so there is blank space on both sides of it.
