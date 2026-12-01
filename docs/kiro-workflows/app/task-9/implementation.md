# Task 9: controls.md (coder notes)

## Changed
`docs/controls.md` only.
- Examples: examples load only and do not build; added Blocky and Rounded presets with exact values, build-straight-away rule, set-only message when drawings are missing, controls stay editable.
- Build section: Download OBJ now documents `solid-sketch-<example id or drawing>-<resolution>.obj` (head-128 example) and the "Preparing the file…" message; the fixed name `solid-sketch.obj` is gone. Cancel build documents that any setting change also cancels. Depth is described as a build input.
- Messages list: added Example ready, Preset set, Starting build…, Build cancelled, Preparing the file…, OBJ downloaded, Export failed.
- Section 3: added the result label wording and the "Views used" line (from the displayed result).

## Checked against
`src/ui/Studio.tsx`, `src/ui/resultLabel.ts`, `src/ui/exportName.ts`, `src/ui/presets.ts`. Quoted strings were copied from them.

## Commands
- `npm run check:kiro`: passed (.kiro/ is not ignored, 36 paths checked).
- `grep -c "solid-sketch.obj" docs/controls.md`: 0.

## Limits
Not committed. The note near the top about a possible future Surface menu entry was left as is (outside this task's list). No source files touched.
