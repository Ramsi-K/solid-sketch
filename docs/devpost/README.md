# Devpost submission notes

Working notes for the Kiroween 2026 submission (category: Frankenstein).
Rules: https://kiroween.devpost.com/rules

## Checklist

- [ ] Functioning app URL (itch.io)
- [ ] Feature description and judge testing instructions
- [ ] Public GitHub repo, MIT license, root `.kiro/` included
- [ ] Public YouTube demo under 3 minutes
- [ ] Kiro usage write-up (specs, steering, hooks, MCP, agents, workflows, property tests)
- [ ] Optional blog post and social post (`#KiroweenHackathon26`)
- [ ] Reused work and licenses disclosed

## Deadline

December 4, 2026, 2 PM PST. No extensions.

## Kiro evidence index

Add one line per concrete example, with a repo path as proof.

| Kiro feature         | What it did                                                                                  | Evidence                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Hooks                | Shell-leak guard, `.kiro` ignore check, DevLog reminder, tests on save                       | `.kiro/hooks/`, `tools/reap-shells.mjs`, `tools/check-kiro-not-ignored.mjs`    |
| Steering             | DevLog rules                                                                                 | `.kiro/steering/devlog.md`                                                     |
| MCP                  | Blender MCP connected (Blender 5.2.3 LTS)                                                    | `DEVLOG.md`                                                                    |
| Specs                | Image input spec: EARS requirements R1 to R13, design, 17 tasks ticked so far                | `.kiro/specs/image-input/`                                                     |
| Property tests       | 35 `fc.assert` properties over generated images, masks and frames                            | `src/input/*.test.ts`, `src/alignment/*.test.ts`                               |
| Agents and workflows | Coder and reviewer subagents per task; notes, reviews and verdicts saved per task            | `docs/kiro-workflows/image-input/task-*/`                                      |
| Browser runs         | 16 Playwright runs on the production build, each failing on any request that leaves the page | `e2e/studio.spec.ts`, `docs/kiro-workflows/image-input/task-12/coder-notes.md` |
