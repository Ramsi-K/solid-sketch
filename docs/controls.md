# Controls

A guide to every control and message on the main page, and briefly on `compare.html`. Labels are written as they appear on screen. Defaults are the values when the page opens.

## Where things are

One screen, no tabs. Top bar: app name, Start with an example, Angular, Rounded, Build model, Cancel build (while building), Download OBJ. Tool row: a short tagline (*Runs in your browser. No account or AI.*), Swap front and side, Overlay grid, Upscale, and the link to the reconstruction comparison. Left: the Front and Side drawing boxes side by side and the Top box below. Centre: the 3D viewport, with its toolbar (camera icons, Solid, Wireframe) in a bar above the model. Right: the Properties panel with collapsible sections: *Build* (the build settings), *Front*, *Side* or *Top* (the mask and frame controls of the selected drawing), *Views* and *Result*. Bottom: the status bar (status line, resolution, vertices, triangles, width, height, depth). The out-of-date warning is a strip between the tool row and the panels.

Selecting a drawing (click or Tab focus) highlights it (thick blue outline and a "Selected" tag in a blue header), opens its section in the Properties panel and scrolls the panel to it. Front is selected when the page opens. Selecting never marks the model out of date.

Note: the Surface menu may get a dedicated rounded entry later (for example Rounded off, Rounded on, Rounded smooth). Today the rounded field surface is the combination Surface = Smooth (distance) plus Rounded shapes on.

## Which settings to use

- **Boxy and mechanical objects, pixel-style results:** Surface Blocks, Rounded shapes off. This is the strict hull: exactly what the drawings agree on, with square voxel faces. This is how the page opens.
- **Characters and organic shapes:** Surface Smooth (distance) and Rounded shapes on. This is the rounded field surface: a continuous rounded field, field smoothing, marching cubes, resolution 128 by default. Every slice is rounded to an oval. That is an assumption, not something the drawings show.
- **Separate arms or legs:** also turn on Local depth. It is an assumption and is off by default. Known limits: arms can come out slightly thinner than drawn, and a small dip can appear at the top of an arm.
- Lower resolutions build faster previews. Raise the resolution for the final export.
- Silhouettes cannot recover eye sockets, nostrils, mouth detail or anything hidden inside, such as the inside of a cup.

## Examples

**Start with an example** (top bar, menu, "Choose an example…")
Loads ready-made front, side and top masks: Head, Torso, Bottle, Mug, Crate, Chair, Steps, Cube. An example only loads. It does not build: the status line reads *Example ready. Build model to preview.* Press Build model, or press a preset. Disabled while an example is loading. Picking one replaces all three views and clears errors. Resolution is set to 8 for Steps and Cube, otherwise to 128 if the rounded field is on, otherwise 64.

**Angular** and **Rounded** (preset buttons, top bar. Angular was called Blocky; same behaviour)
Each button sets the controls below to fixed values. Every control stays editable afterwards.
- *Angular* ("Angular: set Blocks, strict hull, no smoothing, 64³ and build."): Surface Blocks (voxel faces), Rounded shapes off, Smoothing Off, Resolution 64³, Local depth off.
- *Rounded* ("Rounded: set Smooth with Rounded shapes, no local depth, 128³ and build."): Surface Smooth (distance), Rounded shapes on, Smoothing Off, Resolution 128³, Local depth off.

When all required drawings are loaded and valid, a preset builds straight away with those values. Otherwise it only sets the controls and the status line reads *Preset set. Add the missing drawings, then Build.* A preset does not change Two-view mode or Depth. Any setting change, including a preset, cancels a running build.

**Open the reconstruction comparison** (tool row; local and repository builds only, not in the itch.io build, which does not ship the comparison page)
A link to `compare.html` (see the last section).

## Add and align your views (drawing boxes, tool row and the selected drawing's section)

Use the same pose and the same physical height in every drawing. Black pixels form the object. The blue frame maps each drawing to the model volume.

### Page-wide buttons

**Swap front and side** (tool row)
Exchanges the front and side drawings. Disabled while the front or side image is still reading, and when neither view is loaded. Use it if you loaded them in the wrong slots.

**Overlay grid** (tool row, switch, default on)
Draws guide lines on each blue frame. Lines of the same colour mark the same physical position in the views that share a dimension (height, width, depth). Use it to check that features line up across views.

**Upscale** (tool row, switch, default off)
Enlarges small images before the mask is made, so slanted edges are not stepped. Turn it on for small drawings. Keep it off for pixel art, because the enlarging smooths the edges. Changing it rebuilds all masks, scales each frame with the image, and marks the model out of date.

### Each view (Front, Side, Top)

Each view has its own box. Front faces you. Side is seen from the character's left, with the face on the image left. Top has the back at the top and the front at the bottom. These directions show in the box while it is empty, and as a tooltip on its name afterwards. The file name is shown once, on a single line under the header. The Top box reads "(not used)" in two-view mode.

**Choose PNG or JPEG / drop a file** (a folder icon button in the box header; accessible name *Front image*, *Side image* or *Top image*)
Loads a drawing. You can also drop a file on the box. If you drop several, only the first is used and a note says so. Files are limited to 20 MiB and 8192 pixels on an edge. Reading happens in your browser.

**Clear front / side / top** (an X icon button in the box header; accessible name *Clear front*, etc.)
Removes that drawing. Shown once a drawing is loaded.

Messages in this box:
- *Front view missing.* A required view is not loaded. For Top it adds: add it, or turn on two-view mode.
- *Waiting for an earlier image…* and *Reading the image…*: the image is queued or being decoded.
- *Used the first file only.*
- Image errors are shown in red, prefixed with the view name.
- *Empty silhouette in the … view. Change the threshold or press Invert.* No pixel is inside the mask. Build stays off until it is fixed.
- *Shown mirrored so the face points left.* Appears on Side when Side camera is Right.

### Mask controls (Properties panel, section named after the selected drawing)

These apply to one view. Any change marks the model out of date.

**Mask from** (menu)
- *Transparency*: pixels that are see-through are outside, the rest are inside. Disabled with a note when the image has no transparency.
- *Difference from corner background*: pixels that differ from the background colour are inside.
Default: Transparency if at least 1% of pixels are transparent, otherwise Difference from corner background.

**Threshold** (slider, 0 to 255, default 128) and **Threshold number**
How different a pixel must be to count as the drawing. The number field takes a whole number from 0 to 255. A bad entry shows "Not valid" and keeps the last good value. Raise or lower it when the silhouette has holes or extra background.

**Pick background** and **Auto background**
Shown only in the Difference mode. Pick background lets you click the picture (or use the arrow keys, Shift for 10 pixels, then Enter) to choose the background colour. Auto background goes back to the colour taken from the image corners; it is disabled while no colour is picked. Use Pick when the corners are not the background.

**Invert** (checkbox, default off)
Swaps inside and outside. Use it for a white shape on black.

**Mirror horizontally** (checkbox, Front and Top, default off)
Flips the drawing left to right. The frame is mirrored with it.

**Side camera** (Side only; radio, default Left)
- *Left (face points left)*: the picture is used as is.
- *Right (face points right)*: the picture is mirrored.
Use Right when the face in your side drawing points right.

**Flip vertically** (default off)
Turns the drawing upside down. The frame resets to the silhouette.

**Rotate 90°**
Turns the drawing a quarter turn clockwise each press. The frame resets to the silhouette.

**Fill enclosed outlines** (checkbox, default off)
Fills areas closed by an outline. It also fills intentional holes. Close open outlines in your drawing first. A note appears while it is on.

**Speck removal** (slider, 0 to 2000 pixels, default 0)
Deletes drawn regions smaller than the chosen pixel count. Use it for dust and stray marks.

**Reset mask**
Returns that view's mask settings to the defaults, including background, fill, speck removal, flip and rotation.

Messages under the mask controls:
- *Inside: N of M pixels (X% of the image).* A quick check of the mask.
- *Almost the whole image is inside the silhouette. Try Invert or a different threshold.*
- *Small drawing: the silhouette is N pixels at its longest, so the result will be coarse.* Shown when the silhouette, measured in source pixels, is under 64.
- *For best results, remove the background first.*

### Alignment frame (Properties panel, same section)

**Drag on the picture**
Drag inside the blue frame to move it. Drag a white square handle to resize it. Press Escape during a drag to cancel. The frame stays inside the limits set by the mask.

**Alignment frame (pixels): Left, Top, Width, Height**
Exact frame values. Left and Top accept negative values down to −8192. Width and Height must be at least 1. Values beyond 8192 or non-whole numbers are ignored.

**Lock aspect ratio** (checkbox, default off)
Keeps the frame's shape when you resize it by a handle or by Width and Height.

**Match height to front** (Side only)
Sets the side frame so the drawing's top and bottom sit where the front's do. Disabled until a front drawing exists. Use it when front and side show the same height.

**Fit silhouette**
Sets the frame to the tight box around the silhouette. This is the starting frame.

**Use full image**
Sets the frame to the whole image. Use it when all views share the same framing.

Messages:
- *Frame contains nothing: this view adds no volume and the build will be empty.*
- *Part of the silhouette is outside the frame (N%).* The part outside is cut off.
- *Cannot fit an empty mask.*

## Linked dimensions and compatibility panel

Shown once Front and Side are loaded (and hidden while any loaded view has an empty mask). It never blocks Build.

**Linked dimensions.** Front and side share one height H. Resizing a frame changes proportions: a wider front frame changes W, a wider side frame changes D. The panel lists the size in model units (W : H : D), the pixel sizes used, and, with a Top view, the top frame's width to height against the wanted W : D.

**Top-aspect warning.** *The top view's width-to-depth ratio (a) differs from the front and side ratio (b) by N%. The top view is stretched to fit.* It appears when the ratios differ by more than 5%. If you typed a Depth, it becomes the note *Top view stretched to match your depth.*, because the stretch is deliberate.

**Do the views agree?** For each pair of views sharing a dimension (front and side on height, front and top on width, side and top on depth), the panel compares 64 lines. It reports OK or Warning with how many lines differ. When they differ, it names the parts that cannot be built and lists the line numbers, counted from the left, top or back, first is 1. The same lines are hatched on the frames. *This does not stop Build.* Adjust the frames or the drawings.

**Missing top.** *The Top view is missing, so agreement is not checked for all required views.* Load a Top view or turn on two-view mode.

**Two-view mode note.** Only the front and side pair is checked.

**Empty result.** *The drawings share no volume, so the model is empty.* Check the frames.

## Build your model (Properties panel: Build section; Build model, Cancel build and Download OBJ in the top bar)

**Two-view mode** (switch, default off)
Builds from Front and Side only. Warning: *Without a top view, narrow features may extend through the object's depth.* Each horizontal slice is the front width times the side depth, so ears, arms or a nose can become strips as deep as the whole object. Use it only when you have no top drawing. A loaded Top view is kept but not used.

**Rounded shapes** (switch, default off)
Assumes each slice is an oval. This helps characters and round objects and cuts away parts of boxy ones, such as a crate or chair. It is an assumption, kept apart from the strict hull. With Surface Blocks it gives the assumed round section. With Surface Smooth (distance) it gives the rounded field surface. Turning it on while Smooth is chosen sets the resolution to 128.

**Local depth** (switch, default off)
Disabled unless the rounded field is active (Smooth plus Rounded shapes). Limits the depth of parts that are separate from the body in the front view, such as arms or legs, to their width. The main body keeps the depth from the side view. It is an assumption. Known limits: thin parts can come out slightly thinner than drawn, and a small dip can appear at the top of an arm. If you set it while Surface is Blocks, a note says it applies only to the rounded field.

**Resolution** (menu: 8³, 64³, 96³, 128³)
The voxel count along each axis. Default 64³. The rounded field uses 128³ by default (8³ stays 8³). Lower is faster, higher gives finer detail. A failed build suggests a lower resolution.

**Surface** (menu)
- *Blocks (voxel faces)*: the default. Square faces on the grid.
- *Smooth (distance)*: follows the silhouette edges, so slanted edges come out smooth. Without Rounded shapes it is an approximation that cannot recover hidden concavities, and Smoothing is switched off. With Rounded shapes on, it is the rounded field surface: the model gets a continuous rounded field, a fixed smoothing radius of 0.016 of the height, and marching cubes.

**Smoothing** (menu: Off, Light, Medium)
Default Off. Light is 3 passes and Medium is 8. It applies to Blocks only and is disabled for Smooth (distance), where it shows Off. It moves the surface slightly, so check thin features and silhouette edges.

**Depth (blank = from side)**
A build input: it is passed to the build, so changing it makes the shown model out of date until you build again. It is a number in units of the model height. 1 means as deep as tall. Blank (default) takes the depth from the side drawing. Typing a value stretches the side view and the top view's front-to-back direction together. Nothing is discarded. It reshapes the model; it does not set a real-world size. Set the real size in Blender. Must be a positive number up to 100, otherwise *Depth must be a positive number up to 100.* appears and Build is disabled.

**Build model** (top bar)
Builds in a background worker. Disabled while loading, while a required view is missing or has an error, when Depth is invalid, and while a build runs. Shows progress in the status line.

**Cancel build** (top bar)
Appears during a build. Stops it and keeps the previous result; the status line reads *Build cancelled. Previous result retained.* Changing any setting (including pressing a preset) also cancels a running build, and the status line then reads *Inputs changed. Build to update the model.*

**Download OBJ** (top bar)
Saves `solid-sketch-<example id or drawing>-<resolution>.obj`. The first part is the id of the example that was built (for example `head`), or `drawing` for your own images. The number is the resolution of the result on screen. A Head example built at 128³ saves `solid-sketch-head-128.obj`. The name is lowercase and uses only letters, digits and hyphens. While the file is prepared the status line reads *Preparing the file…*, then *OBJ downloaded. In Blender import with Forward -Z, Up Y.* Disabled when there is no result, the result is out of date, a build is running, or the model has no triangles. It always saves the result on screen. In Blender, import with Forward −Z and Up Y.

Messages:
- *Load an example or add your drawings.* Starting text.
- *Example ready. Build model to preview.* An example finished loading. It has not been built.
- *Preset set. Add the missing drawings, then Build.* A preset set the controls but a required drawing is missing, so nothing was built.
- *Starting build…* A build began. The worker then reports *Building volume and surface*.
- *Build cancelled. Previous result retained.* Cancel build was pressed.
- *Preparing the file…*, *OBJ downloaded. In Blender import with Forward -Z, Up Y.* and *Export failed.* followed by the reason: the OBJ download.
- *Add Front and Side to build.* Lists the missing views.
- *Inputs changed. Build to update the model.* A running build was dropped because inputs changed.
- *Inputs changed. The model below is the previous result. Build again before exporting.* The result is out of date. Shown in a strip above the panels, not over the model.
- *Model out of date. Build model to update it.* The status bar shows this instead of *Model ready*, the build-result message or *OBJ downloaded* while the shown model is older than the inputs.
- *Model ready. Inspect it and export.*
- *The silhouettes have no shared volume. Adjust their frames.* The build produced nothing.
- *Build failed. Try a lower resolution.* and *Cannot start the background worker. Reload and try again.*
- *Smooth (distance) surface: an approximation…* Shown for Smooth without Rounded shapes.
- *Rounded field surface (assumption)…* Shown for the rounded field.
- *Local depth (assumption)…* Shown when Local depth is on.

## Inspect and finish in Blender (viewport, Result section and status bar)

Shown after a build. Before that, a placeholder says the model appears after building.

**Viewer.** Drag to orbit, scroll to zoom. A new result resets the camera.

**Front, Left side, Top, Isometric, Reset** (camera buttons: icons only in the viewport toolbar; the names and tooltips are unchanged)
The camera starts at an angle that fits the whole model box with a small margin, for every example. Front looks from +Z. Left side looks from +X, with the face on the left. Top looks down. Isometric looks along the corner diagonal. Reset returns to the starting angle.

**Solid / Wireframe**
Solid shows the surface. Wireframe shows the triangle edges. Default Solid.

**Axis legend.** Red is +X (right), green is +Y (up), blue is +Z (toward the front camera).

**Result label and views.** Two lines under the viewer describe the result on screen, not the current controls. The first names what was built: *Blocks, strict hull*, *Blocks, rounded shapes* (each with *, smoothing N passes* when smoothing was used), *Smooth (distance)*, or *Rounded field (assumption)* (with *, local depth* when it was on). The second reads *Views used: Front, Side, Top* (or *Front, Side* in two-view mode) and lists the views the build used. If you change a setting afterwards, both lines keep describing the old result until you build again.

**Facts under the viewer.** The occupied voxel count, vertex and triangle counts, and the width, height and depth of the mesh. Warnings from the build are listed here, except the top-aspect warning already shown in the panel. For the rounded field, its notes are listed too.

Closing note: this is an exterior base from silhouettes. Hidden cavities and internal details need more modeling in Blender.

## compare.html

Opened from "Open the reconstruction comparison". It shows two models side by side from a built-in example. It is a diagnostic page and does not use your own drawings.

- **Example buttons** (Head, Torso, Bottle, Mug, Crate, Chair, Steps, Cube): choose the example. Default Head.
- **Exponent** (slider 1 to 12, step 0.5, default 2) with **Ellipse (2)**, **Squircle (4)**, **Near box (12)**: how round the slices are in the right-hand model. Higher is closer to the strict hull.
- **Two-view mode** (switch, default off): drops the top view.
- **Left model, Strict hull:** what the drawings agree on. **Right model:** the assumed round section, labelled as an assumption. Each shows voxel and triangle counts, and the right one shows how many voxels fewer it has.
- **Camera buttons, Solid / Wireframe:** as in the main page. Both models move together.
- **Grid buttons** (64, 96 and 128 grid): rebuild on that grid size. Shown only for examples with more than one size.
- Messages: loading and load-failure status, and the two-view warning.
