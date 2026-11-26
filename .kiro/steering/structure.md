# Structure

| Path | Purpose |
|---|---|
| `src/input/` | Image import, mask extraction |
| `src/alignment/` | View assignment, scale/offset alignment |
| `src/reconstruction/` | Pure visual hull and surface extraction |
| `src/workers/` | Worker wrapper around reconstruction |
| `src/preview/` | Three.js viewport |
| `src/export/` | Mesh serialization (OBJ first) |
| `src/ui/` | React interface |
| `public/examples/` | Built-in procedural example silhouettes |
| `tools/` | Repo scripts and guards |
| `docs/` | Docs, `devpost/`, `kiro-workflows/<spec>/task-N/` |
| `.kiro/` | specs, steering, hooks (committed) |
| `.agents/` | Local workflow records, git-ignored |

Dependencies point inward: `ui` and `workers` may import `reconstruction` and `export`; `reconstruction` imports nothing from the others.
