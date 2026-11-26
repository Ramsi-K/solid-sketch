# Product

**Solid Sketch** (provisional name) turns aligned front, side and top silhouettes into a 3D mesh in the browser. The mesh exports to Blender, where the artist colors it.

- Audience: artists and game devs who want a quick base mesh from drawings. Judges testing alone with no account.
- Kiroween 2026, Frankenstein category: a 2D mask editor, a volumetric reconstruction core and a 3D viewport/exporter joined into one workflow.
- MVP: built-in example, or import front/side/top images, then masks, alignment, visual hull, inspect, export OBJ.
- Later specs: smoothing, GLB, procedural head fixture. Stretch: vertex colors projected from the drawings.

## Hard rules
- **No runtime AI anywhere in the pipeline.** No models, no AI services, no learned components, no generated art. Reconstruction is deterministic geometry.
- Local browser processing. No server, no login. Verify before claiming uploads stay on the device.
- Do not claim accurate 3D recovery. A visual hull cannot recover hidden concavities.
- Out of scope: texture synthesis, rigging, semantic interpretation, multiplayer.
