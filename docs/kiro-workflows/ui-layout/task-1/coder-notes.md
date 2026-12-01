# Spec 7 task 1 coder notes: theme and page shell

- `src/ui/Studio.tsx`: JSX regrouped into the R3.1 regions: top bar (name, example picker, presets, comparison link), tool row (Swap, Overlay grid, Upscale), drawings area (intro text and the three panels, Front and Side side by side, Top below), viewport (camera, Solid/Wireframe, 3D view, axis legend), properties panel (Views check, Build controls, Result facts), status bar (status line). No control, label, handler or state changed.
- `src/ui/styles.css`: `.studio` tokens (light grey workspace, white panels, blue accent, 17 px text, 34 px icons) and a 100vh grid shell. Panels scroll inside themselves. Below 1280 px wide the regions stack and the page scrolls. Other pages (`compare.html`) keep their look.
- Moved only: the status line now lives in the status bar. Build model, Cancel build and Download OBJ stay in the Build section until task 2. Mask and frame controls stay in each panel until task 3. Collapsible sections come in task 4.
- Measured at 1440x900 after a head build: page scrollHeight 900 (no page scroll), viewport width 599 px (41.6%).
- Preset still named Blocky (rename is task 2).
- Ran: `npm run build` ok; `npx playwright test` 35 passed. Screenshot: `screenshot.png`.
