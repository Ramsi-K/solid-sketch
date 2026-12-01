# Task 12 coder notes: browser runs, full suite, wrap-up

Scope: Task 12 in `.kiro/specs/image-input/tasks.md`. Arrow-key nudging is not planned (checkpoint D), so the keyboard-only run uses the frame number fields, Tab, and Enter on Build and Download OBJ.

## Changes

- `e2e/studio.spec.ts`
  - Fixed the "mask controls" test. Its width checks assumed a 16× enlarged working image (`40 * 16` and similar). Since shape-options task 9b, Upscale is off by default, so the 64 px test image stays at 64 px. The checks now use pixels: dark block under 30, grey block joined over 40, inverted over 55. The app behaviour did not change. This test had failed in the task 11, 14, 15 and 16 records with "expected > 640, got 48".
  - New test "JPEGs in every slot build a mesh; upload, build and download send nothing": three generated JPEGs (front, side, top), Build, Download OBJ. A request log started after page load must contain only GETs with no body, to the page origin or `blob:` URLs.
  - New test "keyboard only: frame fields, Build and Download": crate example, Build with Enter, type a new side frame top in its number field, Tab to the height field, see the height warning, Build with Enter (occupied voxel count changes), Download OBJ with Enter.
- Existing runs that cover the rest of the Task 12 list: one-click example (`head example loads in one step and builds a mesh`), PNG in three views (`transparent PNGs in every slot build a mesh`), invalid file (`a text file named .png is refused...`), compatibility warning (`compatibility panel: examples agree, a shifted side frame warns...`). Every test also fails if any request leaves the page origin (`afterEach`).
- `docs/devpost/README.md` evidence rows and a `DEVLOG.md` entry.

## Checks (run once each at the commit)

| Command | Result |
|---|---|
| `npm test` | 28 files, 288 tests passed |
| `npm run typecheck` | clean |
| `npm run build` | built; Vite chunk-size warning (805 kB) only |
| `npm run check:deps` | Dependency allowlist OK (13 packages) |
| `npm run check:kiro` | `.kiro/` is not ignored (34 paths checked) |
| `npm run e2e` | 16 passed |

`npm test`, typecheck, build, `check:deps` and `check:kiro` ran before the e2e edits; the edits only touch `e2e/studio.spec.ts`, which Vitest does not include. `npm run e2e` rebuilds and typechecks first.

## Notes

- The e2e run rewrites screenshots in `docs/kiro-workflows/image-input/task-8/`, `task-11/`, `task-16/` and `shape-options/task-9b/`. They are not part of this commit.
- One slip: a heredoc check launched the bare `python` interpreter, which the tech steering forbids. It exited at end of input without side effects.
- No hooks reported output to this step. No MCP server was used in this step.
