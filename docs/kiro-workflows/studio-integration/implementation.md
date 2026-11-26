# Drawing-to-OBJ editor integration — 26 November 2026

Implemented the working path across the input/app/smoothing drafts, using the existing core. This is not a declaration that every requirement in Specs 2–5 is complete. No new dependencies, runtime models or remote processing were added.

## Delivered
- PNG/JPEG signature/dimension checks before decode; file and working-image caps.
- Transparency/background masks, threshold, inversion, horizontal mirror with frame transformation, opt-in enclosed-area fill.
- Visible masks and blue framing guides, numeric frame adjustment, tight/full-image shortcuts.
- Main-page example loading and user files through the same reconstruction entry point.
- Worker build, cancellation by termination, revision checks, visible failures/stale state and guarded OBJ download.
- Depth control, strict/assumed-round choice and bounded optional Taubin smoothing. Compressed typed-array adjacency avoids per-vertex JS Set overhead. Mesh topology is retained; shape fidelity after smoothing still requires visual judgment.
- Camera fit corrected for narrow viewports and large model depth.

## Verification
- Initial full suite: 194 passed. Following the outline-fill addition, affected tests: 9 passed; final full-suite result recorded in the DevLog.
- Production build passed (Three.js bundle size warning remains).
- Chrome production smoke: example, actual three PNG file inputs, downloaded OBJ, depth change, smoothing, stale export, invalid-file rejection/recovery, cancellation with delayed worker script, mobile page width, no page exceptions and no external requests.
- Desktop and mobile full-page screenshots inspected at scratch/studio-check/. The first mobile inspection exposed camera clipping; fixed using both horizontal and vertical field of view.
- Blender 5.2.3 background import of the actual browser-downloaded head OBJ: 16,636 vertices, 33,268 triangles; maximum nearest-vertex coordinate discrepancy 4.47e-8 after expected (x,-z,y) mapping. Dimensions/vertex count recorded in scratch/studio-check/blender-result.json.
- The first Blender assertion compared independently rounded decimal coordinates exactly and failed at rounding boundaries. Replaced with a documented 2e-6 geometric tolerance and measured actual discrepancy; original geometry/export was not changed to pass.
- A sandboxed Blender attempt also reported an extension-cache write permission error; the separate permitted process succeeded.

## Remaining scope
No project persistence, GLB, texture projection, local-part annotation, arbitrary sprite-sheet segmentation, pixel brush, pointer-drag frames or deployment/submission completion. No claim that artist output usefulness is proven from synthetic-file checks. Real artwork should be the next evaluation.

The comparison page remains a diagnostic using its old synchronous pipeline. The new editor is the worker-based user path. Review was source inspection plus automated/browser/Blender checks; no independent reviewer agent was run and no reviewed/approved verdict is fabricated.
