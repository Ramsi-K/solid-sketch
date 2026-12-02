# Coder notes: Spec 5 task 9b (README completion), iteration 1
Pre-task HEAD: bb5640eabf6d3c0ffb569b223bbfc371af02cd7a

## Changed
- `tools/submission/readme-shots.mjs`: serves `dist/` with `vite preview` on port 4191, drives the built app in installed Chrome at 1440x900, follows the judge steps for Head and Torso with Angular and Rounded, saves the screenshots and the downloaded OBJ (to git-ignored `scratch/`), counts vertices and faces, and records browser errors.
- `docs/images/readme-{head,torso}-{angular,rounded}.png` (131,515 / 161,107 / 136,946 / 182,666 bytes).
- `README.md`: new sections "What it is", "Try it in one minute" (judge steps with the labels read from `src/ui/Studio.tsx` and the e2e specs), "Run it locally", "Which settings to use" (links `docs/controls.md`), "Licenses and reused work" (links `docs/submission/licenses.md`), and the four pictures with alt text.

## Verified
- `npm run build`: passed. `node tools/submission/readme-shots.mjs`: 4 runs, downloads `solid-sketch-head-64.obj` (16,636 v, 33,268 f), `solid-sketch-head-128.obj` (116,106 v, 232,208 f), `solid-sketch-torso-64.obj` (24,658 v, 49,312 f), `solid-sketch-torso-128.obj` (170,588 v, 341,172 f); 0 browser errors.
- Head Rounded screenshot viewed: three drawings, model, status "Model ready.".
- `npm run check:deps` OK (13 packages); `npm run check:kiro` OK (38 paths).
- All four linked image paths exist.

## Not done / assumptions
- Blender import step not re-run. No hosted URL stated (none exists; Spec 5 task 8a is open). Local-processing sentence left as already in README; the screenshot script did not record requests (the e2e specs assert no cross-origin requests).
- Existing README text (status, "Use the editor", validate) left in place; "Use the editor" overlaps with the new steps.
- Full `npm test` and `npm run e2e` not run (docs and one tool script only). `.research/` untouched.
