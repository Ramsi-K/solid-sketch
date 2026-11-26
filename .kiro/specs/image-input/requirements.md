# Requirements: Image input and alignment (Spec 2)

## Introduction

Let an artist bring their own front, side and top drawings into Solid Sketch and get them into the shape the reconstruction core expects: one clean silhouette mask per view, a frame per view that says how the drawing maps to the model's width, height and depth, and a visible warning when the three drawings do not fit together. Everything runs in the browser. Nothing is uploaded.
**Where this sits.** Spec 1 (`reconstruction-core`) gave us the pure core: `validateViews`, `reconstructHull`, `buildMesh`, OBJ export, and the preview pages. Its inputs are procedural masks and Blender-made fixtures. This spec adds the front end of the pipeline: image import, mask extraction, view assignment, and alignment. It feeds the core through the interfaces that already exist (`ValidatedViews`, and the per-view `frames` option on `HullOptions`).
**Later specs (out of scope here).** Spec 3 `app`: Web Worker with progress and cancel, depth control, the export button, the full stale-result rule for export, the final empty-result message, and the end-to-end runs. Spec 4 `shape-options`: the Rounded shapes switch and later shape ideas. Spec 5 `submission`: README, Devpost and the wrap-up.
**Target (from `product.md`).** Normal input is front, side and top. Front plus side alone is an explicit two-view mode with a warning. The opposite side view is optional. Silhouettes do not recover internal facial features (eye sockets, nostrils, mouth), and this spec does not promise them.

## Glossary

- **Source image:** a PNG or JPEG file the user picked, decoded to RGBA pixels.
- **Working image:** the source image after decoding, and after downscaling if its long side exceeds the working size.
- **Slot:** one of the three places a drawing goes: front, side, top. Each slot holds one working image (or one example mask), its mask settings and its frame.
- **Mask settings:** the extraction mode (alpha or background), thresholds, background colour, invert, fill outline and speck size of one slot.
- **Mask:** the core's boolean grid, true = inside the silhouette (`src/reconstruction/mask.ts`).
- **Frame:** the pixel rectangle of a mask that maps to the view's physical extents (`Frame` in `convention.ts`). It may extend beyond the image. Default: the tight bounding box of the silhouette.
- **Alignment:** the frames of the three slots, including any user edits.
- **Linked dimensions:** the three physical sizes (width W, height H, depth D) and the pairs of views that each size appears in. Height is in front and side. Width is in front and top. Depth is in side and top.
- **Guide:** a line drawn at the same fraction of the frame in the views that share a dimension, so the user can compare features across views.
- **Incompatible silhouettes:** drawings that cannot all come from one object, for example a front view that has a feature at a height where the side view is empty.
- **Out of date:** the preview shows a mesh built from inputs that have since changed.
- **Example:** a built-in set of three masks from Spec 1 (head, torso, bottle, mug, crate, chair, steps, cube).

## Priority

Deadline: 4 Dec 2026, 2 PM PST. Specs 3 to 5 still follow this spec, so Spec 2 has a fixed budget (see `tasks.md`). Each requirement or sub-requirement carries a tier. Stretch items are built only after every Must task is done and reviewed.
| Tier | Requirements |
|---|---|
| Must | R1; R2.1 to R2.4, R2.6 to R2.8, R2.10; R3 (all); R4; R5.1 to R5.5; R6.1 to R6.4, R6.7; R8.1 to R8.3, R8.5 to R8.8; R9.1 to R9.4 (R9.2 grid without handles); R10; R11; R12.1 to R12.4, R12.6; R13 |
| Should | R2.5 (downscale), R2.9, R5.6, R9.5, R12.5 |
| Stretch | R6.5, R6.6, R7 (fill outline and speck removal), R8.4 (aspect lock), R9.6 (match heights), handle drag and Escape-cancel (inside R12.4), hatched and labelled bands (inside R10.3; the panel text is Must) |

## Assumptions

These are my reading of an ambiguous brief. Values marked "(proposed)" are listed as open questions in `design.md`, section 14, and are not decided. Until Ramsi answers, the proposed value is what the spec and the code constants use, and each lives in one constant (`src/input/limits.ts`, `src/input/settings.ts`, `src/alignment/consistency.ts`) so an answer changes one line, not the structure.

- Terms: **resolution** is the voxel grid size of a build (64, 96 or 128 for user images, 64 the default; the examples keep their own list, 8 for steps and cube). **Overlay grid** is the guide grid drawn over a frame. The two are never both called "grid".
- Input is orthographic front, side and top drawings. Isometric or perspective images are not constrained and are not accepted as a view (`product.md`, handoff).
- Each drawing shows one silhouette against a plain background, or on a transparent background.
- The preview in this spec builds on the main thread with the Spec 1 pipeline. Spec 3 replaces that with a worker.
- No project is saved between page loads. Reloading clears the slots.

## Requirements

### R1. No AI, no development tools, nothing leaves the device

**User story:** As an artist and as a judge, I want my drawings to stay on my computer and the result to come from plain geometry, so that I can trust and repeat it.

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the finished app, including image import, mask extraction, alignment and compatibility checks.
2. THE SYSTEM SHALL NOT depend at runtime on any development tool. Kiro, MCP servers and Blender are development aids only.
3. WHEN the user imports an image, edits a mask or moves a frame, THE SYSTEM SHALL NOT make any network request.
4. THE SYSTEM SHALL NOT add any new dependency: the `dependencies` and `devDependencies` of `package.json` are unchanged by this spec, and `npm run check:deps` passes.
   _Property-test idea:_ a source-text test over `src/input`, `src/alignment` and the new `src/ui` files finds no `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon`. This is a weak check for pure code. The real check is the Playwright request log, which records zero requests during an upload, a mask edit and a frame edit on the production build. A test compares the `package.json` dependency lists with the baseline recorded in task 1.

### R2. Import PNG and JPEG files safely

**User story:** As an artist, I want to pick or drop a PNG or JPEG into a view and see it appear, or be told plainly why it was refused, so that I never wonder if the app is stuck.

1. WHEN the user chooses a file for a slot (file picker, or drag and drop onto the slot), THE SYSTEM SHALL decode it and show it in that slot.
2. THE SYSTEM SHALL decide the file type from the first bytes of the file (PNG signature or JPEG start marker `FF D8 FF`), not from the file name or the browser's MIME type. It SHALL accept a JPEG whose first segment is any marker (not only APP0) and SHALL refuse GIF, WebP, BMP and any other type.
3. IF the file is empty, larger than the file size cap (20 MB, proposed), not a PNG or JPEG, or cannot be decoded, THEN THE SYSTEM SHALL refuse it, keep the slot's previous content unchanged, and show a message that names the slot and the reason.
4. THE SYSTEM SHALL read the image width and height from the file header before decoding, and SHALL refuse a file whose long side exceeds 8192 pixels (proposed) or whose short side is below 16 pixels (proposed), before any pixel buffer is allocated.
5. WHEN the long side of a source image exceeds the working size (2048 pixels, proposed), THE SYSTEM SHALL downscale it to that size while decoding (the full-size bitmap is never held) and say so in the slot.
6. WHEN the user chooses a JPEG that carries an orientation tag, THE SYSTEM SHALL show it upright. The decode call sets the orientation option explicitly and does not rely on a browser default.
7. WHILE a file is waiting for its turn to decode, THE SYSTEM SHALL show a "Waiting" state on that slot, and WHILE it is being decoded, a "Reading the image" loading state.
8. IF the user imports into a slot while an earlier import for the same slot is waiting or decoding, THEN THE SYSTEM SHALL drop the earlier import if it has not started, and SHALL in every case show only the result of the latest request.
9. WHEN more than one file is dropped on a slot, THE SYSTEM SHALL use the first file and say that the others were ignored.
10. WHEN a new image replaces the previous content of a slot, THE SYSTEM SHALL reset that slot's mask settings and frame to their defaults.
    _Property-test idea:_ for many generated byte strings (valid PNG and JPEG headers with random sizes, truncated headers, random bytes, wrong signatures with right extensions), the type sniffer and size reader never throw anything but a named input error, and agree with the generated width and height. Valid PNG and JPEG headers include JPEGs with random leading segments (not only APP0); GIF, WebP and BMP signatures are refused. For random sequences of `importStart` and `importDone` or `importFailed` actions with ids in any order (a reducer-level test, because the real queue is serial), the slot ends with the latest request's result. A queue test with a fake decoder that counts calls shows that a superseded import that has not started is never decoded.

### R3. Assign the views

**User story:** As an artist, I want to say which drawing is the front, the side and the top, and which way the side faces, so that the model is not mirrored or rotated.

1. THE SYSTEM SHALL offer three slots labelled front, side and top, each showing a short note of the orientation it expects (front: seen from the front; side: see 3; top: seen from above, top of the image is the back).
2. THE SYSTEM SHALL let the user choose, for the side slot, whether the drawing is a left-side view (the character's face points to the left of the image) or a right-side view (the face points to the right), and SHALL convert it to the canonical orientation with the core's `toCanonicalSide`.
3. THE SYSTEM SHALL let the user clear any slot and swap the contents of the front and side slots.
4. WHEN the user loads an example, THE SYSTEM SHALL fill all three slots with that example's masks in one click, with default settings and tight frames, and SHALL build and show its mesh.
5. WHEN the front or side slot has no usable mask, THE SYSTEM SHALL disable Build and name the missing views.
6. WHEN the top slot has no usable mask and two-view mode is off, THE SYSTEM SHALL disable Build, name the top view as missing, and offer two-view mode.
7. WHERE two-view mode is on, THE SYSTEM SHALL build from front and side only, show the core's two-view warning next to the preview, and mark the top slot as not used.
8. WHEN the user turns two-view mode on while a top mask exists, THE SYSTEM SHALL keep the top slot's content and not use it.
9. WHEN the user changes the side camera (Left or Right), THE SYSTEM SHALL keep the same physical alignment: the side mask is mirrored and the side frame is mirrored with it (`x' = width - (x + w)`). The side frame is stored, shown, edited and compared in canonical (left-side) coordinates.
   _Property-test idea (R3.9):_ for a random mask and frame F, building with (camera right, mask, F) gives the same occupancy as (camera left, mirrored mask, mirrored F). Mirroring a frame twice returns it. Switching the camera twice returns the original state.
   _Property-test idea:_ for random masks, building the view set with the side marked right is equal to building it with the horizontally mirrored mask marked left. For random subsets of filled slots and random two-view settings, the set of missing views that the assembler reports equals the set the core's `validateViews` rejects with, and Build is enabled exactly when `validateViews` accepts.

### R4. Masks from transparency

**User story:** As an artist with cut-out drawings, I want transparent pixels to be outside the shape, so that I get a mask without choosing a colour.

1. WHEN at least 1% of an image's pixels have alpha below 128, THE SYSTEM SHALL select alpha mode by default. Otherwise it SHALL select background mode (R5.1). The user can switch modes at any time.
2. WHILE alpha mode is on, THE SYSTEM SHALL mark a pixel inside the silhouette if and only if its alpha is at least the alpha threshold (default 128, range 1 to 255).
3. WHEN an image has no pixel with alpha below 255, THE SYSTEM SHALL disable alpha mode and say that the image has no transparency.
4. THE SYSTEM SHALL ignore colour values in alpha mode.
   _Property-test idea:_ the default mode is alpha if and only if at least 1% of pixels have alpha below 128 (generated images with 0, 0.5%, 1% and 50% transparent pixels; an opaque image with four faint-alpha corners gets background mode). Alpha mode is disabled if and only if no pixel has alpha below 255. For random RGBA buffers and thresholds, the mask equals `alpha >= t` pixel by pixel; changing only the RGB channels never changes the mask; raising the threshold never adds inside pixels (monotone).

### R5. Masks from a background threshold

**User story:** As an artist with a dark drawing on white paper, I want to choose how different from the background a pixel must be to count as the drawing, and see the result live.

1. WHEN alpha mode is not the default (R4.1), THE SYSTEM SHALL select background mode by default, with the background colour taken automatically from the image border.
2. THE SYSTEM SHALL compute the automatic background colour as the per-channel median of the pixels on the outermost one-pixel border of the image, after compositing any transparency over white.
3. WHILE background mode is on, THE SYSTEM SHALL mark a pixel inside the silhouette if and only if the largest per-channel difference between the pixel (composited over white) and the background colour is greater than the distance threshold (default 40, range 0 to 255).
4. WHEN the user clicks a pixel of the image, THE SYSTEM SHALL use that pixel's colour as the background colour, and SHALL offer a way to return to the automatic colour.
5. WHEN the user changes the threshold, the mode, the background colour or any other mask setting, THE SYSTEM SHALL update the mask preview of that slot without a page reload.
6. WHEN the user types a number outside a setting's range or not a number, THE SYSTEM SHALL keep the last valid value and mark the field as invalid with the allowed range.
   _Property-test idea:_ for a generated image made of a known background colour and a known shape colour, plus bounded noise below the threshold, the extracted mask equals the shape. For random images, raising the distance threshold never adds inside pixels; an image that is all one colour gives an empty mask; the automatic background of an image whose border is one colour is that colour.

### R6. Mask preview, invert and reset

**User story:** As an artist, I want to see exactly what the app took as my silhouette and fix it with one click, so that I never build from a mask I have not seen.

1. THE SYSTEM SHALL show, for every slot with content, the mask drawn over or beside the source image, so the user can see both the drawing and the silhouette.
2. WHEN the user presses Invert, THE SYSTEM SHALL swap inside and outside in that slot's mask.
3. WHEN the user presses Reset mask, THE SYSTEM SHALL restore that slot's mask settings to the defaults of R4 and R5.
4. IF a slot's mask has no inside pixels, THEN THE SYSTEM SHALL show an "empty silhouette" state on that slot, name the slot, suggest changing the threshold or pressing Invert, and treat the slot as having no usable mask.
5. (Stretch) IF a slot's mask covers 95% or more of the image (proposed), THEN THE SYSTEM SHALL show a warning on that slot that the silhouette fills almost the whole image and suggest Invert or a different threshold. The mask stays usable.
6. (Stretch) THE SYSTEM SHALL show the number of inside pixels and their share of the image for each slot.
7. WHEN the longer side of a mask's tight frame is shorter than 64 pixels (proposed, open question 1), THE SYSTEM SHALL show a warning on that slot that the drawing is small and the result will be coarse. The mask stays usable and Build stays enabled. The slot shows the tight frame size in pixels.
   _Property-test idea (R6.7):_ for random masks, the small-drawing warning is shown if and only if `max(tight.w, tight.h) < 64`, and it never changes the mask or disables Build.
   _Property-test idea:_ invert twice returns the original mask; invert gives a mask whose inside count is total minus the original; Reset mask after any random sequence of setting changes gives the same mask as a fresh import; a mask with zero inside pixels is always reported as empty and never passed to the core.

### R7. Fill outline and remove specks (Stretch tier)

**User story:** As an artist with a line drawing, I want the area inside my outline to count as part of the shape, and I want scanner dust to go away.

1. WHERE Fill outline is on, THE SYSTEM SHALL mark inside every pixel that is not connected, through non-inside pixels in the four directions, to the image border. Default: off (proposed).
2. WHEN Fill outline is on and the outline has a gap, THE SYSTEM SHALL output the flood result unchanged (the gap lets the flood in, so the interior stays outside) and show a hint that a gap in the outline stops the fill.
3. WHERE the speck size is greater than 0 (default 0, proposed), THE SYSTEM SHALL remove every four-connected inside region smaller than that many pixels, and SHALL keep the largest region if removal would otherwise leave nothing.
4. THE SYSTEM SHALL apply the steps in a fixed order: extract, invert, fill outline, remove specks.
   _Property-test idea:_ for random masks, fill outline gives a superset of the mask, is idempotent, and leaves no non-inside pixel that is unreachable from the border; filling a generated ring gives a disc, and filling a ring with a one-pixel gap gives the ring unchanged; speck removal never adds pixels, never returns an empty mask for a non-empty input, and keeps every region at or above the size.

### R8. Frames and the alignment model

**User story:** As an artist, I want to place and scale each drawing against the model's box, so that drawings made with different margins and scales still line up.

1. THE SYSTEM SHALL give each slot a frame that defaults to the tight bounding box of its mask.
2. WHEN the user edits a frame (drag a handle, use the arrow keys, or type x, y, width or height), THE SYSTEM SHALL keep the frame's values integers, its width and height at least 1 pixel, at most four times the image's long side, and overlapping the image by at least one pixel.
3. WHEN the user presses Reset frame on a slot, THE SYSTEM SHALL restore the tight bounding box of the current mask.
4. (Stretch) WHEN the user turns on aspect lock for a frame and resizes it from `w0 × h0` to `w' × h'`, THE SYSTEM SHALL keep `|w' * h0 - h' * w0| <= max(w0, h0)`.
5. THE SYSTEM SHALL pass the three frames to the core as `frames` without changing the core's sampling rule, and SHALL show the frame and the mask together so that parts of the silhouette outside the frame are visible.
6. WHEN part of a silhouette lies outside its frame, THE SYSTEM SHALL say how large that share is (Stretch: the percentage; Must: the words "part of the silhouette is outside the frame").
7. WHEN the mask of a slot changes after the user edited its frame, THE SYSTEM SHALL keep the user's frame, re-clamped to R8.2 against the new mask's image. WHEN a new image replaces the slot, THE SYSTEM SHALL reset the frame (R2.10).
8. WHEN a frame contains no inside pixel (the cropped share is 100%), THE SYSTEM SHALL mark that slot with a warning that this view contributes nothing and the build will be empty. 100% always means this, and Build stays enabled.
9. THE SYSTEM SHALL keep side frames in canonical coordinates (R3.9), so that the frame edited, the frame compared (R10) and the frame passed to the core are the same rectangle.
   _Property-test idea:_ for random frame edit sequences on random masks, every resulting frame passes `assertFrame`, satisfies the limits above and overlaps the image; Reset frame always equals `tightFrame(mask)`; with the default frames the occupancy built through this spec's assembler equals the occupancy of the core called directly with no frames; the cropped share equals a brute-force count; after a random mask change, the stored override is re-clamped and valid; the "contributes nothing" warning appears if and only if the frame holds no inside pixel; a frame edit never changes any other slot's frame.

### R9. Common height, overlay grid and guides, linked dimensions

**User story:** As an artist, I want one height shared by all views and lines that show me where features should match, so that I can see if my side view is lower than my front view.

1. THE SYSTEM SHALL treat the front frame's height and the side frame's height as the same physical height H, and SHALL say so next to the two frames. THE SYSTEM SHALL also say that resizing a frame changes the model's proportions (a wider front frame changes W, a wider side frame changes D), not only the alignment.
2. THE SYSTEM SHALL draw an overlay grid over each frame, with lines at equal fractions of the frame's width and height (quarters by default), and SHALL colour paired lines the same: for height, front row and side row at the same fraction f; for width, front column and top column at fraction f; for depth, the side column at fraction f is paired with the top row at fraction 1 - f (the canonical side's columns run toward -Z, the top's rows toward +Z).
3. THE SYSTEM SHALL show the linked dimensions: W, H and D in model units (H = 1), the ratio of top-frame width to height compared with W : D, and the size of each frame in pixels.
4. WHEN the top frame's width-to-height ratio differs from W : D by more than the core's tolerance (5%), THE SYSTEM SHALL show the core's top-aspect warning text and the percentage, and SHALL say the top view is stretched to fit. The panel shows this warning once, even though the build result carries the same warning.
5. WHEN the user turns the overlay grid off, THE SYSTEM SHALL hide the overlay grid and keep the frame outline.
6. (Stretch) WHEN the user presses "Match side height to front", THE SYSTEM SHALL set the side frame's `y` and `h` so that the side silhouette's top and bottom fall at the same fractions of the side frame as the front silhouette's top and bottom do of the front frame, and SHALL leave the side frame's `x` and `w` unchanged.
   _Property-test idea:_ for random frames, W / H equals front width over height, D / H equals side width over height, and the reported top mismatch equals the core's `topAspectWarning` trigger exactly (warning if and only if the relative difference is above 5%); overlay grid line positions are strictly increasing, inside the frame, and identical for two frames of equal size. For depth, the paired guide positions agree with the core's sampling: the side column at fraction f and the top row at fraction 1 - f select the same voxel index k as `sidePixel` and `topPixel` for the same k (within one pixel).

### R10. Show incompatible silhouettes

**User story:** As an artist, I want to be told where my drawings disagree, so that I can fix the drawing or the alignment before building.

1. WHEN the front, side and top masks and frames exist, THE SYSTEM SHALL compare the three line profiles on a 64-line scale: for each height line, whether the front frame and the side frame each contain a silhouette pixel; for each width line, front against top; for each depth line, side against top (after the side is in canonical orientation).
2. THE SYSTEM SHALL report, for each pair, the number of lines (out of 64, always) where exactly one view has a silhouette pixel, and list those lines. The share shown is that number divided by 64.
3. WHEN a pair has more than 3 disagreeing lines out of 64 (proposed, open question 8), THE SYSTEM SHALL show a warning that names the pair and what it means ("the front view has parts at heights where the side view is empty, so those parts cannot be built"), and SHALL list the disagreeing lines in the panel (Stretch: mark them on both views with a band that uses a pattern and a label as well as a colour).
4. WHEN every pair has at most 3 disagreeing lines, THE SYSTEM SHALL show that the views agree.
5. WHERE two-view mode is on, THE SYSTEM SHALL check the front and side pair only.
6. THE SYSTEM SHALL NOT block Build because of a compatibility warning. IF the build returns an empty intersection, THEN THE SYSTEM SHALL say that the drawings share no volume and point to the compatibility warnings.
7. THE SYSTEM SHALL update the compatibility result whenever a mask or frame changes.
8. THE SYSTEM SHALL show "views agree" for every built-in example with its tight frames, so that no shipped example warns.
   _Property-test idea:_ for a random voxel solid, projecting it to three silhouettes with an independently written copy of the convention formulas and tight frames gives zero mismatch in every pair. Erasing the pixels of one line from one view gives a positive share for the affected pair and lists that line. Mismatch is symmetric in the two views and independent of the order of the pair. Every example (all eight) has at most 3 disagreeing lines in every pair, with the head and the chair named in the test. The check is a necessary condition for a non-empty hull, not a sufficient one.

### R11. Feed the core and say when the preview is out of date

**User story:** As an artist, I want to build my drawings into a mesh and always know whether what I see matches what I have set.

1. WHEN the user presses Build, THE SYSTEM SHALL pass the assembled views, the side camera, the frames, the chosen resolution and the Rounded shapes setting (switch and exponent) to the Spec 1 core and show the resulting mesh in the existing viewer.
2. WHEN the user changes any slot content, mask setting, side camera, frame, two-view mode, resolution, Rounded shapes switch or exponent after the last build (the overlay grid and "Show image" do not count), THE SYSTEM SHALL mark the preview "Out of date" in text and with an icon until the next build.
3. WHEN the core returns an error (including a limit error), THE SYSTEM SHALL show its message next to the preview, keep the previous mesh marked out of date, and leave the inputs unchanged.
4. THE SYSTEM SHALL build the same occupancy for the same slots, settings, frames and grid every time, and the same occupancy regardless of the order in which the user filled the slots.
5. THE SYSTEM SHALL NOT change the existing example pages' results: an example built through the new path with default frames equals the Spec 1 result byte for byte, checked against hashes of the OBJ output recorded from the code before the refactor and against `reconstructHull` (or `reconstructSection`) called directly with no frames. The resolution options for user images are 64, 96 and 128, default 64. The examples keep their own list.
   _Property-test idea:_ for random sequences of edits, the preview is marked out of date exactly when the build revision is older than the input revision; two runs of the same slots give identical occupancy; filling the slots in any permutation gives identical occupancy; toggling Rounded shapes or changing the exponent or resolution always makes the preview out of date; every example through the new path equals the recorded pre-refactor hash and the direct core call.

### R12. Interface rules, states and keyboard

**User story:** As a judge testing alone, I want to load an example in one click and see what to do next, and I want to operate everything from the keyboard.

1. THE SYSTEM SHALL use text of at least 17 px and icons of at least 34 px, build the interface from squares, lines, circles, CSS and SVG, and use no generated art. A Playwright computed-style check covers every `button`, `input`, `label` and `select` (font-size at least 17 px) and every control `svg` (at least 34 px).
2. THE SYSTEM SHALL give every control a short plain tooltip in the form "Name: short plain action."
3. THE SYSTEM SHALL show these states visibly: empty slot (with an obvious "Choose image" button and a hint to drop a file), loading, invalid file, waiting, empty silhouette, small drawing, almost-full silhouette (Stretch), frame crops the silhouette, frame contains nothing, views disagree, and out of date.
4. THE SYSTEM SHALL let the user do every action with the keyboard: choose a file, change mask settings, select a frame and move or resize it with the arrow keys (1 pixel; 10 pixels with Shift; resize with Alt), reset, clear, swap and build, with a visible focus outline. (Stretch: dragging frame handles with the pointer, and Escape to cancel a drag. The numeric fields and the keys are the Must route.)
5. THE SYSTEM SHALL NOT copy the user's requests or file contents into the interface other than the file's name in a slot caption.
6. WHEN the page first opens, THE SYSTEM SHALL show the example buttons first, so that one click loads an example, and the next step (Build, or edit) is evident.
   _Property-test idea:_ for random sequences of keyboard commands on a random frame, the frame ends up identical to applying the same moves through the pure frame functions; every generated tooltip string matches `^[A-Z][^:]*: .+\.$` and is at most 80 characters; a reducer test over random action sequences never reaches a state where Build is enabled without a usable mask in each required slot.

### R13. Deterministic, bounded, tested processing

**User story:** As the maintainer, I want the processing to be repeatable and to stay inside the memory budget on a 16 GB machine.

1. THE SYSTEM SHALL give identical masks for identical working-image pixels and identical settings.
2. THE SYSTEM SHALL keep at most three working images, three masks and one preview in memory, SHALL decode with a resize so that a bitmap larger than the working size is never held, and SHALL release the bitmap as soon as the working image is built. Task 7a records a measured peak for an 8192 × 8192 file.
3. THE SYSTEM SHALL keep each working image within the working size (R2.5), so that three RGBA images take at most 3 × 2048 × 2048 × 4 bytes (about 48 MB).
4. THE SYSTEM SHALL keep extraction, clean-up and compatibility code pure TypeScript with no React, DOM or worker imports, in `src/input/` and `src/alignment/`.
   _Property-test idea:_ the same random image and settings give identical masks across repeated calls and when other slots change; extraction on a random image never allocates more than a fixed multiple of the pixel count (checked by buffer lengths); a source-text check shows the pure folders import no DOM, React or worker modules.

## Out of scope

- Isometric or perspective drawings, camera calibration, and automatic detection of which drawing is which view.
- Drawing or painting a mask by hand, a brush or polygon editor, or editing single pixels.
- Rotating or flipping images to correct a drawing made in another orientation. Open question 5 in `design.md`: Ramsi decides whether it comes in. It is out of scope until she says so.
- Saving and loading a project or the settings between page loads (open question 10, out of scope until answered).
- Assigning files to views from their file names (open question 7, out of scope until answered).
- Web Worker, progress, cancel, the depth control, the export button, export blocking on stale results, the final empty-result message and the end-to-end suite (Spec 3).
- The Rounded shapes switch, revolve, hollow and smoothing (Spec 4). The switch already on the preview page is left as it is.
- README and Devpost material (Spec 5).
- The opposite-side slot in the interface (Open question in `design.md`). The core already supports it.
- Automatic fitting of the three frames to each other.
- Recovering internal detail such as eye sockets, nostrils or mouths.
