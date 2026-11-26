# Solid Sketch

Turn aligned 2D orthographic silhouettes (front, side, top) into a 3D mesh you can inspect in the browser and export to Blender.

Status: early development for the Kiroween 2026 Hackathon (Frankenstein category). Name is provisional.

## Goal
Load front/side/top drawings, align them, reconstruct a coarse voxel visual hull, preview it, and export a mesh to color in Blender.

## Principles
- Runs locally in the browser. No server, no login.
- No AI anywhere in the runtime pipeline.
- Visual hulls approximate shape from silhouettes. Hidden concavities cannot be recovered.

## Repository layout
| Path | Purpose |
|---|---|
| `src/input/` | Image import and mask extraction |
| `src/alignment/` | View alignment |
| `src/reconstruction/` | Pure geometry core (visual hull) |
| `src/workers/` | Web Worker wrapper |
| `src/preview/` | 3D viewport |
| `src/export/` | Mesh export |
| `src/ui/` | Interface |
| `public/examples/` | Built-in example silhouettes |
| `tools/` | Repo scripts |
| `docs/` | Docs, Devpost notes, saved Kiro workflow records |
| `.kiro/` | Specs, steering and hooks |
| `.agents/` | Local workflow task records (git-ignored; published copies are in `docs/kiro-workflows/`) |

## License
MIT. See `LICENSE`.
