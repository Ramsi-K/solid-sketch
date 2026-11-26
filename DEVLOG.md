# DevLog

Newest entry first. Every claim about Kiro links to evidence in this repo, and failures are recorded too.

## 2026-11-27: Hooks and guard scripts

- Four hooks now live in `.kiro/hooks/`, adapted from the first project's versions:
  - `shell-leak-warning.json` has two hooks. The SessionStart one warns at 24 Git Bash shells and the PreToolUse one blocks at 28.
  - `guard-kiro-not-ignored.json` runs `tools/check-kiro-not-ignored.mjs` when `.gitignore` is saved.
  - `devlog-after-task.json` asks for a DevLog entry after each spec task.
  - `test-on-save.json` runs `tools/run-tests-on-save.mjs` for reconstruction, alignment, input and export code. It skips until Vitest is installed, skips if a run started in the last 60 s, and caps workers at 2.
- Added a local git `pre-commit` hook that runs the `.kiro` check before every commit. It lives in `.git/hooks`, so it is not committed.
- Checked: `npm run check:kiro` passes (13 paths). The shell guard allows normal and cleanup commands with 6-7 shells open.
- Not checked: the blocking path of the shell guard (needs 28 leaked shells), and whether the installed Kiro IDE fires each hook event. The event names (`SessionStart`, `PreToolUse`, `PostFileSave`, `PostTaskExec`) are copied from the first project's working config.
- Failure worth noting: testing the guard from Git Bash first failed with "stdin is not a tty". This shell aliases `node` to `winpty node.exe`, which rejects piped input. The script was fine; calling the real `node.exe` passed.
- Added `.kiro/steering/devlog.md`, which the DevLog hook points to.

## 2026-11-27: Project skeleton

- Created the folder layout, `.gitignore`, README and this DevLog.
- `.kiro/` is committed on purpose so the Kiro work is visible. `.agents/` is git-ignored; workflow records are copied to `docs/kiro-workflows/` for publication.
- Kiro tools set up so far: Playwright MCP, Context7 MCP, Blender MCP (connected, Blender 5.2.3 LTS).
- Not yet used: hooks, specs, workflows, powers.
