# Product

**Solid Sketch** (provisional name) turns artist reference silhouettes into an editable 3D base form in the browser. The mesh exports to Blender, where the artist refines and colors it.

- **Target:** a useful, editable base form from ordinary artist reference sheets. Normal input is front, side and top views. Front plus side alone is an explicit two-view mode with a warning (decided at Checkpoint C, 2026-11-27). The opposite side view is optional.
- Audience: artists and game devs who want a quick base mesh from drawings. Judges testing alone with no account.
- Kiroween 2026, Frankenstein category: a 2D mask editor, a volumetric reconstruction core and a 3D viewport/exporter joined into one workflow.
- MVP: built-in examples, or import front, side and top images, then masks, alignment, visual hull, inspect, export OBJ.
- Shape options: a Rounded shapes switch, off by default (rounding helps characters and round objects, cuts away parts of boxy ones). Ideas for later: revolve from one profile, hollow with a wall thickness (`docs/ideas.md`). Later specs: smoothing, GLB. Stretch: vertex colors projected from the drawings.

## Hard rules
- **No runtime AI anywhere in the finished app.** No models, no AI services, no learned components, no generated art. No dependency on development tools (Kiro, MCP servers, Blender).
- Local browser processing. No server, no login. Verify before claiming uploads stay on the device.
- Do not promise that silhouettes recover internal facial features (eye sockets, nostrils, mouth). A visual hull cannot recover hidden concavities.
- Any artist-chosen shape assumption (for example rounded cross-sections) is labeled as an assumption and kept separate from the strict hull.
- Out of scope: texture synthesis, rigging, semantic interpretation, multiplayer.
