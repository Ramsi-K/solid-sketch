# Design: Image input and alignment (Spec 2)

Requirements: `requirements.md` (R1 to R13). Conventions: `.kiro/steering/reconstruction.md`. Core: `src/reconstruction/`.

## 1. Approach in one paragraph

Each of the three views is a **slot** holding a working image (or an example mask), mask settings and an optional frame override. Pure functions turn RGBA pixels and settings into a core `Mask` (`src/input/`). Other pure functions turn masks and frames into linked dimensions, a cropped share and a compatibility report (`src/alignment/`). A reducer owns the slot state; React components draw it and send actions. Build assembles the slots into the core's `ViewSetInput`, passes the three frames as the existing `frames` option, and shows the mesh in the existing viewer on the main thread. The core is not changed. The alignment model is the core's own `Frame`: a user's alignment is exactly three integer rectangles. No new dependency is added. No part of the finished app uses AI, a network call or a development tool (R1).

## 2. Stack (locked on approval)

Vite 8, React 19, TypeScript 7 strict, Canvas 2D for slots and alignment, the existing Three.js `MeshView` for the preview, Vitest and fast-check for pure code, Playwright for a few browser runs. **No new dependencies.** Image decoding uses the browser's `createImageBitmap` and Canvas 2D `getImageData`. Pointer and keyboard handling are plain React events. `npm run check:deps` stays green.
Alternatives rejected: an image library or a PNG/JPEG decoder in JavaScript (a dependency and a bundle cost for something the browser does; a decoder written by us is a risk with no benefit); `OffscreenCanvas` in a worker (Spec 3 owns workers; decoding at 2048 px is fast on the main thread); automatic fitting of frames (a research problem, not needed for the deadline).

## 3. Module layout

```
src/input/                     (pure unless noted)
  errors.ts          InputError(code, message, field) extends Error, like ReconstructionError
  imageHeader.ts     sniffFormat(bytes), readImageSize(bytes)           R2.2, R2.4
  limits.ts          INPUT_LIMITS and checkFile / checkSize             R2.3, R2.4
  rgba.ts            RgbaImage type, hasTransparency, downscaleSize     R2.5, R4
  settings.ts        MaskSettings, defaultSettings, clampSetting        R4 to R7
  extract.ts         autoBackground, extractRaw (alpha or background)   R4, R5
  cleanup.ts         invert, fillOutline, removeSpecks                  R6, R7
  pipeline.ts        buildMask(image, settings) -> MaskResult           R6, R13
  decode.ts          (DOM) File -> RgbaImage using createImageBitmap    R2
src/alignment/                 (pure)
  frames.ts          clampFrame, moveFrame, resizeFrame, croppedShare   R8
  dimensions.ts      linkedDimensions(frames, H) using sizeFromFrames    R9
  grid.ts            gridLines(frame, divisions)                         R9.2
  consistency.ts     lineProfiles, compareViews -> CompatReport          R10
  mirror.ts          mirrorFrame(frame, width)                           R3.9
src/ui/state/                  (pure TypeScript, no React or DOM; lives in ui/ because it may import ui/examples)
  slots.ts           SlotsState, reducer, actions, revisions             R2.8, R3, R8.7, R11.2
  assemble.ts        assembleViews(state) -> ViewSetInput + frames       R3, R11
src/ui/
  InputWorkspace.tsx   the three slot cards, two-view and side controls
  SlotCard.tsx         one slot: file button, drop zone, canvas, mask controls, frame fields
  SlotCanvas.tsx       Canvas 2D: image, mask tint, frame, grid, guides, mismatch bands, handles
  CompatPanel.tsx      linked dimensions and compatibility report
  useSlots.ts          reducer hook + import queue with request ids
  runViews.ts          the one build function (extracted from examples.ts runExample)
  App.tsx              modified: examples fill slots; workspace above the viewer
  examples.ts          modified: runExample delegates to runViews
```

**Import rules (inward only).** `reconstruction/` imports nothing from the other folders. `input/` may import `reconstruction/` only. `alignment/` may import `input/` and `reconstruction/`, never `ui/`; `input/` never imports `alignment/`. `ui/` (including `ui/state/`) may import all of them. `slots.ts` and `assemble.ts` sit in `src/ui/state/` because the slot type names `ExampleId` from `src/ui/examples.ts`; `alignment/` therefore stays free of `ui/`. `runViews.ts` is tested from `src/ui/`. `decode.ts` is the only DOM file in `input/` and is kept out of the pure tests. The source-text purity test (task 3, extended in task 4) bans React, DOM, worker and `ui/` imports in `src/input` (except `decode.ts`) and `src/alignment`, and bans `alignment/` imports in `src/input`.

## 4. Import and limits (R2)

Order of checks in `importFile(file, slot)` in `useSlots.ts`, each failure raising `InputError` (code, message naming the slot):

1. `file.size === 0` → `empty-file`. `file.size > 20 MiB` → `file-too-large`.
2. Read the bytes (`file.arrayBuffer()`, at most 20 MiB). `sniffFormat`: PNG signature `89 50 4E 47 0D 0A 1A 0A`, or JPEG `FF D8 FF`. Anything else → `unsupported-type` ("Use a PNG or JPEG file").
3. `readImageSize`: PNG reads width and height from the IHDR chunk (bytes 16 to 23, big endian), requiring the chunk name `IHDR` at bytes 12 to 15. JPEG scans markers from byte 2: skips fill `FF`, skips stand-alone markers (`01`, `D0` to `D8`), reads each segment length, and takes height and width from the first start-of-frame marker (`C0` to `CF` except `C4`, `C8`, `CC`). A segment length below 2, a segment past the end, or `DA` (start of scan) reached without a frame marker → `corrupt-header`. This reads no pixels and allocates nothing.
4. Size limits: long side above 8192 → `image-too-large`; short side below 16 → `image-too-small`; width or height zero → `corrupt-header`.
5. `decode.ts`: the working size comes from the header size and `downscaleSize(w, h, 2048)` (scale so the long side is 2048, rounding, never below 1; no change if already within 2048). Call `createImageBitmap(blob, { imageOrientation: 'from-image', resizeWidth, resizeHeight, resizeQuality: 'high' })`, passing the resize options only when the image exceeds the working size. The browser then decodes straight to the working size and the full-size bitmap is never held. The resize dimensions come from the header's stored size, which is not rotated by an orientation tag of 5 to 8. Whether the resize options apply before or after the rotation is not verified, so task 7a tests it in Chromium with a generated tag-6 JPEG: if the resulting bitmap is not upright with a long side of 2048, `decode.ts` instead calls `createImageBitmap` with only `imageOrientation` and draws it down on a canvas, and the measured peak for 8192² is recorded as the cost of that choice. If the resulting bitmap's long side is still above 2048 (a browser that ignores the options), `decode.ts` draws it down to the working size on a canvas as well. Failure → `decode-failed` (technical detail to `console.error`, plain message to the user). Draw to an `HTMLCanvasElement` of the bitmap size with `imageSmoothingQuality = 'high'`, read `getImageData`, call `bitmap.close()`, set the canvas to 0×0. `getImageData` failure → `decode-failed`. Explicit `imageOrientation: 'from-image'` is what R2.6 relies on; Playwright (task 7d) loads a JPEG with orientation tag 6 and checks it appears upright. Task 7a records the measured peak (Chromium task manager or `performance.memory`) for an 8192 × 8192 JPEG, and the number goes in the task record.
6. The result is `RgbaImage { width, height, data: Uint8ClampedArray, name, downscaledFrom?: {width, height} }`.
   **Latest request wins (R2.8).** `useSlots` keeps a counter per slot. Each import takes the next number, is placed in the serial queue, and dispatches `importStart` (slot state `waiting`). When the queue reaches it, `useSlots` first checks the slot's current `pendingId`: if it is not this import's number, the import is dropped without decoding. Otherwise the slot becomes `loading` ("Reading the image"), the decode runs, and `importDone` or `importFailed` is dispatched with the number. The reducer ignores any `importDone` or `importFailed` whose number is not the slot's current `pendingId`. Out-of-order completion cannot happen through the serial queue, so the random-order test is a reducer-level test with generated action sequences, plus a queue test with a fake decoder that counts calls and shows a superseded queued import is never decoded. A slot is `waiting` or `loading` while `pendingId` is set. A failure keeps the previous content and sets `slot.error`; the error clears at the next import start or successful import.
   **Caps.** File 20 MiB, long side 8192, short side 16, working size 2048 are constants in `limits.ts`, all marked "proposed" in section 14. Memory: three working images of at most 2048² × 4 bytes = 16 MiB each (48 MiB), plus three masks of 4 MiB. The decode resizes inside `createImageBitmap`, so the full-size 8192² × 4 = 256 MiB bitmap is not held by our code; the browser's own decoder may still use memory proportional to the file, and the number is measured in task 7a, not assumed. (`PEAK_BUDGET_BYTES` in the core's `limits.ts` is the voxel and mesh budget and is not the budget for decoding.) The `getImageData` copy is at most 16 MiB. Imports run one at a time through a small promise queue so at most one decode is in flight. Drops of several files go to one slot only (R2.9), so the queue is rarely deeper than one.

## 5. Mask extraction (R4, R5)

`MaskSettings`:

```
mode: 'alpha' | 'background'
alphaThreshold: 1..255          default 128
background: 'auto' | {r,g,b}    default 'auto'
distanceThreshold: 0..255       default 40
invert: boolean                 default false
fillOutline: boolean            default false
speckSize: 0..2000              default 0
```

`defaultSettings(image)` sets `mode` to `'alpha'` when `transparentShare(image) >= 0.01`, where `transparentShare` is the count of pixels with alpha below 128 over all pixels (integer comparison: `count * 100 >= n`), otherwise `'background'` (R4.1). `hasTransparency(image)` (any alpha below 255) only decides whether the Alpha option is enabled (R4.3). An opaque white-paper PNG with a few faint-alpha corner pixels therefore gets background mode, and a downscaled PNG that gains a few semi-transparent edge pixels does too. Reset mask restores `defaultSettings(image)`.
`extractRaw(image, settings)` returns a `Uint8Array` of width × height, 1 = inside:

- Alpha: `a >= alphaThreshold`. Colour ignored.
- Background: composite each pixel over white, `c' = round((c * a + 255 * (255 - a)) / 255)` per channel in integers. The background colour is `settings.background` or `autoBackground(image)`: for each channel, sort the composited values of the border ring (top row, bottom row, left and right columns; duplicates of corners counted once) and take the element at index `floor(n / 2)`. Inside when `max(|r' - br|, |g' - bg|, |b' - bb|) > distanceThreshold`.
  Choice of rule: the border median needs no click and fails only when the subject touches more than half the border, in which case the user clicks the background (R5.4). Max-channel distance is chosen over Euclidean distance because it is integer-only (no float rounding at the threshold) and easy to explain. The click takes the pixel from the working image at the clicked canvas position, mapped back to image coordinates with `Math.floor` and clamped; a click outside the image is ignored.
  `buildMask(image, settings)` runs extract → invert → fill → specks (R7.4) and returns:

```
{ mask: Mask | null, inside: number, share: number, status: 'ok' | 'empty' | 'almost-full' }
```

The result also carries `tight: Frame` and `small: boolean`, where `small` is `max(tight.w, tight.h) < SMALL_DRAWING_PX` (64, a named constant in `limits.ts`, R6.7); `small` only drives a card warning. `mask` is `null` when `inside === 0`; the core's `validateMask` would reject it (R3.8 in Spec 1), so `input/` stops it earlier and the UI says why. `almost-full` is `share >= 0.95`. The mask is built directly as `{ width, height, data }` and run through `validateMask` once as a backstop, so the core's invariants hold.

## 6. Clean-up (R6, R7)

- `invert`: `data[i] ^= 1`.
- `fillOutline`: allocate `reached = Uint8Array(n)` and an `Int32Array(n)` stack. Seed with every border pixel that is not inside. Pop, visit the four neighbours, push those that are not inside and not reached. Afterwards every pixel with `reached === 0` is inside. Four-connected flooding means a diagonal gap in the outline stops the flood (the outline holds), which matches the hint text in R7.2. Cost O(n), memory two arrays of n.
- `removeSpecks(size)`: label four-connected inside regions with the same stack technique, tracking area and the first pixel of each region; remove regions with `area < size`; if every region would be removed keep the one with the largest area (ties: the one whose first pixel comes first in scan order). `size = 0` is a no-op.
  Each function returns a new array and does not touch its input.

## 7. Slot state and reducer (R2, R3, R8.7, R11.2)

```
type SlotName = 'front' | 'side' | 'top'
interface Slot {
  source: { kind: 'image'; image: RgbaImage } | { kind: 'example'; mask: Mask; exampleId: string } | null
  settings: MaskSettings | null      // null for examples and empty slots
  frameOverride: Frame | null        // null = tight box. Side slot: canonical coordinates (see below)
  pendingId: number | null
  status: 'idle' | 'waiting' | 'loading'
  error: string | null
}
interface SlotsState {
  slots: Record<SlotName, Slot>
  sideCamera: 'left' | 'right'       // default 'left'
  twoView: boolean
  resolution: number                 // voxel grid size of a build: 64 (default), 96 or 128 for user images
  rounded: boolean                   // the existing Rounded shapes switch, default false
  exponent: number                   // section exponent, used only when rounded
  overlayGrid: boolean               // guide grid on the canvases; display only, no revision bump
  showImage: boolean                 // display only, no revision bump
  revision: number                   // +1 on every change that can affect a build
  builtRevision: number | null       // set by `built`
}
```

`exampleId` is a plain `string` in the slot (the example page keeps its own `ExampleId` type), so the state type needs no import of the example list.

**Side frame space (R3.9, R8.9).** The side slot's mask in state is always canonical (left-side orientation), and `frameOverride` for the side slot is stored in the same canonical space. The side canvas, the numeric fields, the compatibility check (section 9) and the frames passed to the core all use canonical coordinates. `setSideCamera(c)` with `c` different from the current camera rebuilds the stored side mask with the mirror applied after clean-up (extract, invert, fill, specks, then `mirrorHorizontal`; the settings still apply in source space), replaces a set `frameOverride` with `mirrorFrame(f, maskWidth)` = `{ x: width - (x + w), y, w, h }` (an involution, tested), and increments `revision`. Tie rule: a voxel centre that falls exactly on a pixel boundary samples the pixel after it (floor). Mirroring turns floor into ceil minus one, so a Right drawing and its mirrored copy can differ by one pixel column at those exact boundaries, and only there; the property test states this. A frame at x=10 in a 200-px right-side image becomes x = 200 − 10 − w after the switch and stays on the same drawn feature. Example slots are already canonical and use the same path. `assembleViews` passes the canonical mask to the core with `camera: 'left'`, so the core's `toCanonicalSide` does not mirror a second time. `state.sideCamera` is kept for the label "Right side, shown mirrored" and for the control.

Actions: `importStart`, `importDone`, `importFailed`, `loadExample`, `clearSlot`, `swapFrontSide`, `setSetting`, `resetMask`, `setFrame`, `resetFrame`, `setSideCamera`, `setTwoView`, `setResolution`, `setRounded`, `setExponent`, `setOverlayGrid`, `setShowImage`, `built`. Every action that changes slot content, settings, frames, camera, two-view, resolution, rounded or exponent increments `revision` (the overlay grid and Show image do not); `built` sets `builtRevision = revision` (the revision of the inputs the build used, passed in the action, so a change during a build leaves the preview out of date). **Out of date** is `builtRevision !== revision`.
Derived data is not stored in state. `useSlots` computes `buildMask` per slot with `useMemo` on `(image, settings)`, so a slider drag recomputes one slot only. Slider changes are committed through a `requestAnimationFrame` throttle (at most one `buildMask` per frame), and task 7a measures one `buildMask` on a 2048 × 1536 image with fill outline and specks on; if it exceeds 50 ms the slider commits on release plus a low-resolution live preview is not added (the number goes in the task record and the commit-on-release fallback is used). A 2048 × 1536 image is about 3 M pixels, and extraction plus clean-up is a few linear passes, so a drag stays interactive. `frame = frameOverride ?? tightFrame(mask)`.
`importDone` and `loadExample` reset `frameOverride` and `settings` (R2.10). `setSetting` clamps with `clampSetting` (R5.6); the form field keeps its own text so a typed invalid number is shown as invalid while the stored value stays valid. `setFrame` always stores `clampFrame(frame, imageSize)`. `swapFrontSide` swaps whole slots (content, settings, override); it is a pure swap, so occupancy changes only through the new assignment.
Examples: `loadExample(id)` takes the three `ExampleMasks` from `loadExample(id)` in `examples.ts` and stores them as `kind: 'example'` slots, with the side as `left` (the examples are canonical left-side views). Example slots have no source image and no mask settings; their card shows the mask only and hides the extraction controls but keeps the frame controls. This makes "one click loads an example" and "edit the alignment of an example" the same path as user images. After `loadExample` the app builds once automatically (R3.4). `App` keeps the existing `useExample` hook for loading and passes the result to the reducer, so the failure and retry behaviour of the existing example buttons is unchanged.

## 8. Alignment model (R8, R9)

**Model.** The core maps a frame to a physical extent: front frame → W × H, side frame → D × H, top frame → W × D (Spec 1 design §4). So "scale, position and common height" is three rectangles. Moving a frame slides the drawing relative to the model box; resizing scales it. The common height is built in: front and side frame heights both equal H, and resizing a frame is not only an alignment move: a wider front frame lowers W relative to the drawing (`W = H · front.w / front.h`) and a wider side frame changes D the same way, so the panel states that resizing changes the model's proportions. "Match side height to front" (Stretch, R9.6) is a pure function `matchHeight(frontMask, frontFrame, sideMask, sideFrame)` that sets the side frame's `y` and `h` so the side silhouette's top and bottom rows sit at the same fractions of the side frame as the front's do of the front frame; it is one `setFrame` action. The user aligns them by placing the frames' top and bottom lines at the same features (the sole of the foot and the top of the head). The guides make this visible. Nothing in the core changes.
**`frames.ts`.**

- `clampFrame(frame, image)`: round all four values; `w = clamp(w, 1, 4 * max(iw, ih))` and `h` likewise (a fixed minimum of 1 pixel, so the function needs no default frame and a tiny tight frame is never enlarged); then clamp `x` into `[-(w - 1), iw - 1]` and `y` into `[-(h - 1), ih - 1]`, so the frame overlaps the image by at least one pixel. Idempotent. Output always passes the core's `assertFrame`.
- `moveFrame(frame, dx, dy, image)`: translate then clamp.
- `resizeFrame(frame, handle, dx, dy, lockAspect, image)`: handle is one of the eight (`n s e w ne nw se sw`). The opposite edge or corner stays fixed. With `lockAspect`, the dragged axis dominates and the other is `round(size * aspect)`. Then clamp. Dragging past the opposite edge clamps to the minimum size (no flipping). With `lockAspect` (Stretch), the result satisfies `|w' * h0 - h' * w0| <= max(w0, h0)`. When the mask of a slot changes (a setting edit), the reducer re-applies `clampFrame` to a stored override against the new image size, so an override is always valid (R8.7). `swapFrontSide` mirrors both overrides with `mirrorFrame` when `sideCamera` is right, because the side override is canonical and the front one is not.
- `croppedShare(mask, frame)`: count of inside pixels outside the frame divided by the total inside pixels. A share of exactly 1 means the frame holds no inside pixel, so the view contributes nothing to the intersection and the slot shows "Frame contains nothing: this view adds no volume" (R8.8). The card text for any share above 0 is "part of the silhouette is outside the frame" (Must), with the percentage as Stretch.
- `mirrorFrame(frame, width)` in `mirror.ts`: `{ x: width - (x + w), y, w, h }`.
  **Interaction (`SlotCanvas.tsx`).** The canvas shows the working image at 40% opacity (toggle "Show image"), the mask in a solid tint, the frame as a 3 px outline with eight handles at 20 px (hit area at least 34 px), the grid, and the guides. The canvas scales to the card width and keeps the image aspect. Pointer events use `setPointerCapture`; a drag converts the pointer delta from CSS pixels to image pixels using the current scale; a drag in progress dispatches `setFrame` on each move (cheap: no rebuild). Keyboard: the canvas is focusable (`tabIndex=0`, role `group`, `aria-label` "Front frame"); arrows move by 1 px, Shift+arrows by 10 px, Alt+arrows resize the east and south edges (Alt+Shift: 10 px). The numeric fields x, y, w, h and the aspect lock checkbox are the accessible alternative to dragging and are the primary route in the Playwright tests. Escape during a drag restores the frame at drag start.
  **Grid and guides (`grid.ts`).** `gridLines(frame, n)` returns `n - 1` interior positions at `frame.x + round(i * frame.w / n)` (vertical) and the same for rows, strictly increasing and inside the frame when `w, h >= n`; for smaller frames it returns fewer lines (deduplicated). The four-division default draws quarters. Paired lines use the same colour in the views that share a dimension: horizontal lines at fraction f in front and side (height), vertical lines at fraction f in front and top (width), and for depth the side column at fraction f is paired with the top row at fraction 1 − f. The depth rule follows the convention: the canonical side maps `u → −Z` and the top maps `v → +Z`, so the same physical depth sits at opposite ends of the two axes; this agrees with the reversed `side.cols` in section 9. `gridLines` returns positions for one view and `pairedFraction(dimension, view, i, n)` in `grid.ts` gives the pairing, so the canvases and the compatibility check share one definition. The property test compares the pairing with `sidePixel` and `topPixel` from the core for the same voxel index k. Because every frame maps to the same physical extent, a feature that sits at the same line in both views is aligned. The side canvas is drawn in the canonical orientation, so for a right-side drawing the preview is mirrored and labelled "Right side, shown mirrored".
  **Linked dimensions (`dimensions.ts`).** `linkedDimensions(frames, H = 1)` calls `sizeFromFrames` and returns `W`, `H`, `D`, the top frame's `w / h`, the wanted `W / D`, and the relative difference; the warning uses `topAspectWarning` unchanged so the text and tolerance are the core's. The panel shows the aspect warning once: the build result's `warnings` entry with the same text is filtered out of the build warnings list when the panel is visible. The core's warnings are plain strings with no code, so the filter removes the entry equal to the string `linkedDimensions` got from `topAspectWarning` for the same frames (same function, same inputs, so equal text). The panel lists: Height (front frame h px, side frame h px, shared), Width (front frame w px, top frame w px), Depth (side frame w px, top frame h px). Pixel sizes differ between drawings by design; the shared quantity is the physical size, shown as W : H : D.

## 9. Compatibility check (R10)

`lineProfiles(mask, frame, n = 64)` returns three boolean arrays:

- `rows[a]`: some inside pixel in frame row span `[floor(a * h / n), ceil((a + 1) * h / n))` (clamped to at least one row), considering only columns inside both the frame and the image;
- `cols[a]`: the same for columns.
  Pixels outside the image count as outside (the core's R5.2 rule). `compareViews(front, side, top, frames)` takes the side mask already in canonical orientation (`toCanonicalSide`) and compares:
- height: `front.rows` against `side.rows` (both rows run top to bottom for −Y);
- width: `front.cols` against `top.cols` (both left to right for +X);
- depth: `side.cols` reversed against `top.rows` (the canonical side's `u → −Z`, the top's `v → +Z`).
  For a pair the report holds `count` (the number of the 64 lines where exactly one view is non-empty, so the denominator is always 64), `share = count / 64` for display, and the list of disagreeing line indices. `CompatReport { pairs: {height, width?, depth?}, ok: boolean }` where `ok` is `count <= MAX_DISAGREEING_LINES` (3, a named constant, proposed) for every present pair. A threshold in lines avoids the 1.6%-per-line granularity problem of a percentage and a small union count cannot inflate a share. A thin feature such as a mug handle can flip several lines in one pair; that case warns, which is accepted: the warning says the views disagree and does not block Build. Two-view mode computes the height pair only (R10.5). The check is O(pixels) per view and runs in `useMemo` keyed on masks and frames; at 3 M pixels it is a few milliseconds.
  Why line profiles and not a full hull: it needs no voxel grid and no build, so it answers while the user is dragging a frame, and the three equations it checks are necessary conditions for a non-empty hull, not sufficient ones. It does not catch every conflict (a front view with a hole where the side view has none still passes); the build's own empty-intersection result remains the final word (R10.6). The side mask and side frame given to `compareViews` are canonical (section 7), so a camera change needs no special case here. Task 5 includes a test that all eight examples, with tight frames, have `count <= 3` in every pair (the head and the chair are named cases), so a shipped example never shows a warning; if one fails, the constant or the profile rule is revisited in task 5, not at the end. In Stretch (task 16) disagreeing lines are drawn on both canvases as bands along the frame edge with a diagonal hatch and a label ("Height: 12 lines disagree"), not by colour alone.

## 10. Build (R11)

`runViews(views: ValidatedViews, opts: { grid, frames, rounded, exponent? })` is the body of today's `runExample` (hull or section, then `buildMesh`) with the `frames` option added. `runExample` calls `validateViews` and then `runViews` with no frames, so its output is unchanged (R11.5). A test that compares `runViews` with `runExample` would compare the same code with itself, so the pin is different: **before any change to `examples.ts`** (task 6a), a script records, for every example at its first grid, strict and rounded, a hash of the occupancy bytes and of the OBJ text produced by the current code, in `docs/kiro-workflows/image-input/task-6a/example-hashes.json`. The test then checks (a) `runExample` after the refactor against those recorded hashes, and (b) `runViews` with default frames against `reconstructHull` (and `reconstructSection` when rounded) called directly with no `frames`. `assembleViews(state)` in `assemble.ts`:

1. Collect the masks; list the missing or empty slots among front, side and (unless `twoView`) top.
2. If any is missing return `{ ok: false, missing: ViewName[], reasons }` (R3.5, R3.6). Build is disabled and the card of each missing view says so.
3. Otherwise return `{ ok: true, input: ViewSetInput, options: { twoViewMode }, frames }`, where `input.side = { camera: 'left', mask }` (the stored side mask is already canonical, section 7) and `top` is omitted in two-view mode. `frames` holds the three effective frames (`frameOverride ?? tightFrame(mask)`), with the side frame in canonical coordinates. `validateViews(input, options)` then runs inside the Build handler, which is the single place the core's errors are turned into the message beside the preview.
   The Rounded shapes switch stays exactly as it is on the page, but its value and the exponent now live in `SlotsState` (`setRounded`, `setExponent`), so a change bumps `revision` and marks the preview out of date (R11.2). The frames go to `reconstructSection` as well because `SectionOptions extends HullOptions`. Spec 4 owns the switch's design.
   **Interim main-thread build.** The build runs synchronously inside the click handler, as the example page does today. The resolution options are 64, 96 and 128 for user images, default 64 (an example keeps its own list, 8 for steps and cube; loading an example sets `resolution` to its first grid). A large grid freezes the page for a moment. The page shows "Building…" first, by yielding one frame (`requestAnimationFrame` then a `setTimeout 0`) before the heavy call, so the label is visible. Spec 3 replaces this with the worker, progress and cancel. The page keeps the previous mesh on screen while it is out of date (R11.2).
   **Out of date.** The status line shows an icon (34 px) and the text "Out of date: the preview does not match your settings. Press Build." beside the viewer. It is derived from `builtRevision !== revision`. Spec 3 reuses the same flag for export blocking.

## 11. UI layout and states (R12)

The page keeps the existing header and example buttons on top (R12.6). Below: the workspace, then the viewer.

```
Example buttons (existing)
[Side: Left | Right]   [Two-view mode]   [Overlay grid on/off]   [Show image on/off]   [Resolution 64 | 96 | 128]   [Rounded shapes]
┌ Front ───────┐ ┌ Side ────────┐ ┌ Top ─────────┐
│ slot canvas  │ │ slot canvas  │ │ slot canvas  │
│ Choose image │ │ Choose image │ │ Choose image │
│ mask controls│ │ mask controls│ │ mask controls│
│ frame x y w h│ │ frame x y w h│ │ frame x y w h│
└──────────────┘ └──────────────┘ └──────────────┘
Compatibility panel: linked dimensions, aspect warning, line-profile pairs
[Build]  status: Built / Out of date / Building / error      (existing viewer below)
```

Mask controls per image slot: mode (Alpha, Background; Alpha disabled with a note when the image has no transparency), the threshold slider with its number field, "Pick background" (click mode) and "Auto background", Invert, Fill outline, speck size, Reset mask. Each is a button or input of at least 52 px height, text at least 17 px, icons at least 34 px, drawn in SVG (square, line, circle shapes only). Tooltips follow "Name: short plain action." (for example "Invert: swap inside and outside."). The drop target is the slot card; during a drag over it the outline thickens and the text reads "Drop to use as the front view".
States, each visible with text and an icon, not colour alone: empty slot, loading (spinner built from a CSS circle plus "Reading the image"), invalid file (message with the slot name and reason, previous content kept), empty silhouette, almost-full silhouette, cropped silhouette ("12% of the silhouette is outside the frame"), views disagree, out of date, building, build error. The existing `LoadStatus` component is reused for the example load state. Light styling follows `styles.css`; new classes go in the same file.
Drag-and-drop uses the standard `dragover` and `drop` events and calls `preventDefault` so the browser does not navigate to a dropped file; the file input is the keyboard route.

## 12. Error handling

| Operation                                                                           | Failure                                                                                                    | Class                    | Caller gets                                                                                          | Log                            |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------ |
| Import: size, type, header, limits                                                  | `empty-file`, `file-too-large`, `unsupported-type`, `corrupt-header`, `image-too-large`, `image-too-small` | recoverable, user-caused | `InputError` with plain message naming the slot; slot keeps old content, `slot.error` set            | none (expected)                |
| Import: `createImageBitmap` or `getImageData` rejects (damaged file, out of memory) | `decode-failed`                                                                                            | recoverable              | `InputError` "Could not read this image. Try saving it again as PNG."                                | `console.error` with the cause |
| Import superseded by a newer import                                                 | stale result                                                                                               | not an error             | dropped before decoding if still queued, otherwise ignored by the reducer                            | none                           |
| Multiple files on a drop                                                            | extra files                                                                                                | not an error             | first used; note "Used the first file only."                                                         | none                           |
| Mask empty                                                                          | `status: 'empty'`                                                                                          | recoverable              | slot "empty silhouette" state; Build disabled, view named                                            | none                           |
| Setting out of range or not a number                                                | invalid field                                                                                              | recoverable              | last valid value kept, field marked invalid with the range                                           | none                           |
| Frame edit out of limits                                                            | clamped                                                                                                    | not an error             | clamped frame stored                                                                                 | none                           |
| Frame crops silhouette                                                              | `croppedShare > 0`                                                                                         | warning                  | text on the card; share 100% shows "frame contains nothing: this view adds no volume"                | none                           |
| Views disagree                                                                      | `CompatReport.ok === false`                                                                                | warning, does not block  | panel text and the list of disagreeing lines (bands: Stretch)                                        | none                           |
| Build: missing or empty view                                                        | `assembleViews` not ok                                                                                     | recoverable              | Build disabled, missing views named                                                                  | none                           |
| Build: core `ReconstructionError` or `LimitError`                                   | e.g. `voxel-cap`, `triangle-cap`, `missing-view`                                                           | recoverable              | its message beside the preview; previous mesh kept, marked out of date                               | `console.warn` code and field  |
| Build: `status: 'empty intersection'`                                               | empty hull                                                                                                 | recoverable              | "The three drawings share no volume." plus the compatibility warnings. Spec 3 owns the final wording | none                           |
| Build: any other exception                                                          | bug                                                                                                        | fatal for that build     | "Something went wrong building the shape." Inputs unchanged                                          | `console.error`                |
| Decode caps hit (memory)                                                            | see `decode-failed`                                                                                        | recoverable              | as above                                                                                             | as above                       |

Internal functions assume validated input and throw plain `Error` for programming errors (for example a mismatched buffer length), which the build catch turns into the last row.

## 13. Validation of external inputs

| Input                     | Required      | Type and limits                                                                              | On failure                                               |
| ------------------------- | ------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| File (picker or drop)     | yes, per slot | PNG or JPEG by magic bytes; 1 byte to 20 MiB; long side at most 8192, short side at least 16 | refuse, keep previous content, message                   |
| Alpha threshold           | optional      | integer 1 to 255                                                                             | clamp on commit; invalid text keeps the last value       |
| Distance threshold        | optional      | integer 0 to 255                                                                             | same                                                     |
| Speck size                | optional      | integer 0 to 2000                                                                            | same                                                     |
| Background colour (click) | optional      | pixel inside the working image                                                               | ignore clicks outside                                    |
| Background colour (auto)  | default       | derived                                                                                      | not user input                                           |
| Frame x, y, w, h          | optional      | integers; w and h within the R8.2 limits; overlap with the image                             | clamp and show the clamped value                         |
| Side camera               | required      | `'left'` or `'right'`                                                                        | default `left`; the control cannot produce another value |
| Resolution                | required      | resolution: 64, 96 or 128 for user images (an example keeps its own list)                    | default 64 (or the example's first grid)                 |
| Two-view mode             | optional      | boolean                                                                                      | default off                                              |

Typed values come from `<input type="number">` plus `Number()`; `NaN`, infinities and non-integers go through `clampSetting`, which rounds and clamps and returns the previous value for `NaN`.

## 14. Open questions for the user

These are not decided here and stay open for Ramsi. The proposed value is what the draft uses so the design is complete; each value lives in one named constant, so an answer changes one line. They do not block the pure tasks (1 to 6b), which only read the constants. Questions 4, 5, 7 and 10 are scope questions: the draft keeps all four out of scope.

1. **Image limits.** File size cap 20 MiB, long side reject above 8192 px, short side reject below 16 px, working size 2048 px (larger images are downscaled). Checkpoint C showed image size barely changes the result from 1024 down to 64 px, so only a mild warning is proposed: R6.7 warns when the longer side of the tight frame is below 64 px, and the mask stays usable. Are these numbers acceptable? **Open question:** should the small-drawing warning threshold be 64 px, and should it ever refuse a drawing (the draft only warns; the hard limit stays the 16 px short side)?
2. **Fill outline default.** Proposed off, because it removes real holes (a mug handle). Line-art drawings need it on. Should the default be on, or should it switch on automatically when the mask is mostly thin lines?
3. **Speck removal.** Proposed as a slider, default 0. The draft already places it in the Stretch tier (R7, built last, cut first). **Open question:** keep it as a Stretch item, or cut it from the spec now?
4. **Opposite-side slot.** The core accepts an opposite side view for a consistency warning. The draft treats it as out of scope (Out of scope list). **Open question:** confirm it stays out of Spec 2, or say it should come in.
5. **Flip and rotate for imported drawings.** A top view drawn with the face down, or a front view mirrored, cannot be fixed today except by editing the file. Per-view flip and 90° rotate are cheap pure transforms (`mirrorHorizontal` and `flipVertical` exist), and real drawings of top views are often rotated. The draft keeps them out of scope. **Open question:** Ramsi decides whether to add them (estimated at about 2 hours as one task after task 9; the task is written in `tasks.md` as optional task 14 and stays unstarted unless she says yes).
6. **Background rule.** Auto colour from the border median and max-channel distance 40. Acceptable, or should the first version always ask the user to click the background?
7. **File name hints.** Should dropping several files on the page assign them to front, side and top from names containing "front", "side", "left", "right", "top"? Proposed: no, drops go to a chosen slot only (out of scope in the draft). **Open question:** confirm.
8. **Compatibility threshold.** More than 3 disagreeing lines out of 64 before a warning (about 5%, stated in lines because one line is 1.6%). **Open question:** acceptable? Task 5 checks that no shipped example warns at this value.
9. **Interim main-thread build.** Spec 2 builds in the click handler with the current grids (up to 128) until Spec 3's worker arrives. The draft offers 64, 96 and 128 for user images, default 64. **Open question:** is a brief freeze at 128 acceptable for this spec, or should this spec cap the resolution at 96?
10. **Saving the session.** Reloading clears the slots. Should a saved settings file be added in a later spec? The draft treats it as out of scope. **Open question:** confirm.
11. **"Show image" default.** Proposed: the image at 40% under the mask tint. Fine, or mask only?

## 15. Edge cases

- A JPEG has no alpha and its edges blur: the threshold turns blur into a one-pixel soft edge. Specks from compression noise are what R7.3 handles.
- An image with a transparent border (at least 1% of pixels below alpha 128) but opaque white background elsewhere: alpha mode is default and everything opaque is inside. The user switches to background mode in one click. An opaque image with only a few faint-alpha pixels (rounded corners, anti-aliased edges after a downscale) stays in background mode.
- A subject touching the whole border: the auto background is the subject colour and the mask is mostly empty or inverted. Picking the background fixes it. Almost-full and empty states point to Invert and the threshold.
- A frame larger than the image: allowed up to four times the long side. Pixels outside the image count as outside (core rule), so padding around a drawing is a valid way to scale it down against the model box.
- Two silhouettes with their tight boxes touching an image edge: the tight frame equals the image edge; fine.
- A drawing with two separate pieces (a mug and a detached lid): both are inside; `removeSpecks` keeps pieces above the size.
- Swapping front and side while an import is pending: the pending id belongs to the slot name, so the late result lands in whichever slot now has that name. To avoid surprise, `swapFrontSide` is disabled while either slot is loading.
- Left side chosen with an example: the examples are canonical, so the default is left. Changing the camera to right mirrors the example, which is correct.
- Same file picked twice in a row: the file input value is cleared after each pick so the second pick fires.
- Huge frame values typed: clamped (R8.2).
- Very small silhouette in a large image (a 20 px silhouette): the default tight frame is small; the voxel sampling is coarse. The compat panel shows the pixel size of each frame so the user can see this.

## 16. Invariants and who enforces them

| Invariant                                                             | Owner                                                                                                                                              | Why there                                                               |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Only PNG or JPEG within the limits reaches decoding                   | `input/imageHeader.ts`, `limits.ts`                                                                                                                | before any large allocation, and testable without a browser             |
| A mask given to the core has at least one inside pixel                | `input/pipeline.ts` returns `null`; the core's `validateMask` is the backstop                                                                      | the user needs the reason on the slot, not a thrown error at build time |
| A stored frame is valid and overlaps the image                        | `alignment/frames.ts` (`clampFrame` in the reducer); the core's `assertFrame` is the backstop                                                      | one place for all edit sources (drag, keys, fields)                     |
| The latest import for a slot wins                                     | `ui/state/slots.ts` reducer                                                                                                                        | a pure reducer is testable with random completion orders                |
| The preview is marked out of date when inputs change                  | `ui/state/slots.ts` (revisions)                                                                                                                    | every input change passes through the reducer                           |
| Occupancy is unchanged by anything this spec adds with default frames | recorded pre-refactor hashes and direct core call                                                                                                  | the core owns correctness; this spec only supplies frames               |
| No network use                                                        | no network code; `check:deps`; Playwright request log on the production build                                                                      | cheapest and most honest check                                          |
| Pure folders have no DOM, React or worker imports                     | a source-text test over `src/input` (except `decode.ts`) and `src/alignment`, which also bans `ui/` imports and `alignment/` imports from `input/` | enforced by a test, not by convention                                   |

## 17. Testability

**Unit and property (Vitest with fast-check, node environment, no DOM):** header sniffing and size reading; extraction; clean-up; `buildMask`; frames; grid; dimensions; consistency; reducer; assembler; `runViews` against the recorded pre-refactor hashes and the direct core call. Generators: random RGBA images with known shapes; random byte strings with valid and broken headers; random frame edit sequences; random voxel solids rendered by an independent copy of the convention formulas (written in the test, as Spec 1 did); random action sequences for the reducer.
**Playwright setup (does not exist yet; verified by search, no `playwright.config.*`, no e2e folder, no script).** Task 7d creates `playwright.config.ts` (testDir `e2e/`, Chromium only, `webServer: { command: 'npm run build && npx vite preview --port 4173', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120000 }`, test timeout 30 s), the folder `e2e/`, the script `"e2e": "playwright test"` run with a bounded timeout, and a smoke test (the page loads, one click on an example, a mesh canvas appears). `npx playwright install chromium` is a one-time machine step recorded in the task notes. `@playwright/test` is already a dev dependency, so no dependency changes. Until task 7d, tasks 1 to 7c validate with Vitest, typecheck and build only. Screenshots saved by tests go in the task's records folder.
**Integration (Playwright, a few runs, from task 7d on):** one click on an example, Build, mesh visible; upload a PNG with transparency (generated in the test by a tiny encoder using `node:zlib`, so no binary fixtures are committed beyond what the test makes); upload a JPEG (generated in the page with `canvas.toBlob('image/jpeg')`, which also checks the decode path); refuse a text file renamed `.png`; edit a frame with the numeric fields and with the keyboard; zero network requests; compatibility warning appears for a deliberately mismatched set and an empty intersection after Build points to it; a JPEG with orientation tag 6 appears upright; a computed-style sweep of every `button`, `input`, `label`, `select` (font-size at least 17 px) and control `svg` (at least 34 px) (R12.1); a request log with zero requests. Visual checks with screenshots for the slot states.
**Not unit-testable and covered by Playwright and by eye:** `decode.ts` (browser APIs), canvas drawing, pointer drag.
Tests run affected files only during a task; the full suite runs once before the review (`tech.md`).

## 18. Risks

- Pointer-drag handles on a scaled canvas are fiddly. Mitigation: the numeric fields and the keyboard route are built first and carry the tests; drag is the last piece of the alignment task and can be cut to move-only without losing function.
- The main-thread build freezes at resolution 128 on large masks. Mitigation: R11 says it is interim; Open question 9.
- Schedule. Deadline 4 Dec 2026, 2 PM PST; Spec 1 Checkpoint C was 27 Nov; Specs 3 to 5 follow. Spec 2 is cut into Must, Should and Stretch tiers (requirements, Priority) and `tasks.md` gives each task a day budget; the Must tasks end at checkpoint D. Stretch tasks start only after the Must tasks are reviewed and only if Ramsi says to continue.
- Decode with resize options plus orientation is unverified in browsers (section 4); task 7a tests it and has a fallback.
- Main-thread mask work on a 3 M pixel image is unmeasured (section 7); task 7a measures it and has a commit-on-release fallback.
- Browser downscale smoothing is not identical across browsers, so masks from the same file can differ by a pixel between browsers. Determinism (R13.1) is stated over the working-image pixels, not over files.

## 19. Requirement coverage

| Requirement | Design sections |
| ----------- | --------------- |
| R1          | 2, 16, 17       |
| R2          | 4, 7, 12, 13    |
| R3          | 7, 10, 11       |
| R4, R5      | 5               |
| R6, R7      | 5, 6            |
| R8          | 8               |
| R9          | 8               |
| R10         | 9               |
| R11         | 7, 10           |
| R12         | 11, 17          |
| R13         | 3, 4, 5, 16     |
