Ramsi's checkpoint U feedback (layout direction stays):
1. Camera buttons cover too much of the 3D view: put Front, Left side, Top, Isometric, Reset, Solid, Wireframe in one compact horizontal toolbar along the top edge of the viewport (icons at least 34 px; accessible names and tooltips unchanged).
2. Drawing previews too small: repeated instructions, filenames and file buttons take too much room. Make the panel header compact (choose file and Clear as compact buttons with unchanged accessible names), show the filename once in a small line, and show the instructions only while the panel is empty (or in the tooltip). Give the space to the preview.
3. Build settings push the drawing controls out of sight: selecting a drawing must make its controls easy to reach (for example open its section and scroll it into view in the properties panel; implementer's choice, report it).
4. Status contradiction: after a frame edit, export is disabled and the out-of-date warning shows, but the status bar still says "Model ready." The status bar must reflect the out-of-date state (one source of truth). Add a browser test.
5. Move the out-of-date warning out of the model area (not over the viewport).
6. Remove the section numbers (1, 2, 3).
7. The tagline sits below the drawing panels: move it to a sensible visible place (for example the top bar next to the app name) or keep it short there.
8. The torso looks too small in the viewport: improve the initial camera fit to the model bounds with a margin, without cropping any built-in example (check all examples).
What worked (no change needed): PNG imports, builds, Angular/Rounded presets, drawing selection, mask adjustments and reset, keyboard background picking, frame edits, swap, grid visibility, camera controls, shading, two-view mode, cancellation, OBJ download, no browser errors. Visual style is discussed after this; do not restyle colours or fonts now.
