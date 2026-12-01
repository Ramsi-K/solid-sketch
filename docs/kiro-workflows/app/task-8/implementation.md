# App spec, task 8: browser tests for Cancel, out of date, empty result, size cap

## What changed
- `e2e/build-states.spec.ts` (new): four tests against the production build.
  - cancel: a test-only `addInitScript` wraps `Worker.prototype.postMessage` and delays it by a flag (`window.__delay`) set after the first build, so the 128 rounded build is still running. Clicks "Cancel build"; checks "Build cancelled. Previous result retained.", the model stays visible, Build is enabled, Cancel is gone.
  - out of date: after a build, changing Resolution shows "Inputs changed. The model below is the previous result. Build again before exporting." and disables Download OBJ; rebuilding clears it and re-enables Download OBJ.
  - empty result: same drawings as the compatibility test (no shared volume); Download OBJ is disabled, both the status message and the Compatibility "model is empty" text show.
  - size cap: 128x128 PNGs (front and side 1-pixel stripes, top nearly full) at 128 with Blocks. The status names "triangles. The limit is 1,200,000.", the requested count parsed from the text is above 1,200,000, it says "Lower the resolution", the earlier result is marked out of date, Download OBJ is disabled, Build is enabled. The real triangle cap is reached at 128, so no voxel-cap fallback was needed.
- `e2e/png.ts`: new helper `stripesPng(width, height, period, on)`.
- No app source file changed.

## Commands and results
- `npm run build`: ok.
- `npx playwright test -g "cancel|out of date|empty|cap"`: 10 passed (the 4 new tests plus 6 existing tests matching the pattern).

## Limits
- The cancel test uses a 20 s test-only delay; it never waits for it.
- A fully opaque PNG reads as an empty silhouette under the default mask settings, so the top image leaves a 1-pixel transparent border.
- Not committed (the close step commits).
