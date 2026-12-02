# Licenses and reused work

## Project license
Solid Sketch is released under the MIT License (`LICENSE`, copyright 2026 Ramsi Kalia; `package.json` field `"license": "MIT"`).

## Runtime dependencies
These three packages are the only entries in `dependencies` in `package.json`. Versions and license names were read from `node_modules/<name>/package.json` and the first lines of `node_modules/<name>/LICENSE` on 2026-12-02.

| Package | Version | License | Copyright line in its LICENSE file |
|---|---|---|---|
| react | 19.3.1 | MIT | Meta Platforms, Inc. and affiliates |
| react-dom | 19.3.1 | MIT | Meta Platforms, Inc. and affiliates |
| three | 0.187.0 | MIT | 2010-2026 three.js authors |

Not checked here: the licenses of these packages' own dependencies, and of the build and test tools listed under `devDependencies` (they are not shipped in the built app).

## Sample drawings
`docs/samples/head-front.png`, `head-side-left.png` and `head-top.png` are the head example's silhouettes (1024 x 1024, dark shape on a transparent background), written by `tools/submission/make-samples.mjs` from `src/reconstruction/fixtures-data/blender-head.json`. The head shape was made in Blender by this project's own script (`tools/blender/make-shape-fixtures.py`). No third-party artwork is used.

## Reused work, disclosed
Ramsi reused and adapted these files from her earlier project, WordArt Revival. They are development tooling only and are not part of the shipped app.

| File | What it does here |
|---|---|
| `.kiro/hooks/shell-leak-warning.json` | Warns when Git Bash shells are left running |
| `.kiro/hooks/guard-kiro-not-ignored.json` | Runs the check that `.kiro/` is not git-ignored |
| `.kiro/hooks/devlog-after-task.json` | Reminds to write the DevLog entry after a task |
| `.kiro/hooks/test-on-save.json` | Runs affected tests when a file is saved |
| `tools/reap-shells.mjs` | Cleans up leaked shell processes (`npm run reap-shells`) |
| `tools/check-kiro-not-ignored.mjs` | Fails if `.kiro/` is ignored (`npm run check:kiro`) |

Limit: how much each file was changed after copying was not measured for this list.
