# Task 6 coder notes (Part A1: initial controls visibility)

Pre-task HEAD: e0d3d8cb109efe2d3f25cd19325540198d7f1e68

## Change
`src/ui/styles.css`, one appended block (4 rules, CSS only, labels and behaviour unchanged): the Build section rows use a 4 px row gap, 4 px margin, no label margin, and 44 px switch buttons (text stays 17 px or more, icons stay 34 px).

## Measurement (Chrome, 1440 x 900, head example loaded, `scratch/measure-a1.mjs`)
| | before | after |
|---|---|---|
| Build section height | 516 px | 411 px |
| Front section top | 816 px | 711 px |
| First Front control (Left label) top-bottom | 871-940 px | 766-834 px |
| Properties panel bottom | 848 px | 848 px |

Before, the first control was below the panel bottom. After, it is fully inside the panel (834 < 848).

## Verification
- `npx vitest run src/ui`: 7 files, 29 tests passed.
- `npx playwright test` (after `npm run build`): 41 passed.
