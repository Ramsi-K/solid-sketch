# Spec 7 task 2 coder notes: top bar and tool row
- `src/ui/icons.tsx` (new): 34 px SVG icons from squares, lines and circles (example, angular, rounded, build, cancel, download, compare, swap). Decorative (`aria-hidden`), so accessible names are unchanged.
- `src/ui/Studio.tsx`: Build model, Cancel build and Download OBJ moved from the Build section into the top bar (same handlers, disabled rules and labels). The comparison link is now a button-styled link in the top bar. Swap front and side keeps its place in the tool row and gains an icon. Blocky renamed Angular (label and tooltip only). The internal preset key stays `blocky`, so behaviour and `presets.ts` are untouched.
- `src/ui/styles.css`: top bar and tool row styling (blue primary Build model, grey bordered buttons, blue-tinted active switch, visible focus rings, disabled buttons use dark grey on light grey for contrast).
- `e2e/presets.spec.ts`: only the Blocky to Angular rename. `src/ui/presets.test.ts`: test title only.
- `docs/controls.md`: Angular name, and a region note on the moved controls.
- Not touched: the "Add ... to build" and out-of-date messages stay in the Build section (task 4 decides their place).
- Measured at 1440x900 after a head build: scrollHeight 900, all top bar and tool row icons 34 px. The top bar wraps to two lines at this width.
- Ran: `tsc` clean, `npm run build` ok, `vitest src/ui/presets.test.ts` 3 passed, `npx playwright test` 35 passed. Screenshot: `screenshot.png`.
