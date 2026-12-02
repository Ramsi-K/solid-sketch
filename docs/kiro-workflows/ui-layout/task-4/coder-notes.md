# Spec 7 task 4: properties panel, viewport toolbar, status bar
Screenshot: `screenshot.png` (1440 x 900, head example built, Front selected).
Changes: `src/ui/Section.tsx` (new), `src/ui/Studio.tsx`, `src/ui/styles.css`, `e2e/studio.spec.ts` (two new tests only).
- Properties panel: collapsible sections Build, Front/Side/Top (selected view), Views, Result. Header is a button with `aria-expanded` and `aria-controls`; Enter and Space work. Bodies stay mounted (`hidden`), so collapsing changes no setting. A collapsed section with `.warn` content shows a warning mark and "N warnings". The Views section appears once Front and Side are loaded (as the compatibility panel did before).
- Viewport: camera buttons and Solid / Wireframe sit in a column over the top-left corner of the 3D view (shown once a model exists, as before). The out-of-date warning (same text) is over the viewport and no longer in the Build section.
- Status bar: status line left; Resolution, vertices, triangles and W/H/D of the shown mesh right (the old vertices line moved here, same wording).
- Result section: with no model it shows "No model yet. Build model to see the result here." (empty state).
- Decision: all four sections open at the start. Views and Result do not fit below Build at 1440 x 900, so the panel scrolls inside itself; collapsing them would break existing tests that read their text.
- Not changed: section numbers (1, 3, 2) in headings; Ramsi can decide at checkpoint U.
- Checks: `tsc --noEmit` clean; `npm run check:deps` OK; full `npx playwright test` 37 passed before the two new tests, then the two new tests pass.
