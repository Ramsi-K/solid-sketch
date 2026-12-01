# Review task 9 (controls.md)
Verdict: APPROVED (no blocker or major findings).

Diff: only docs/controls.md changed; no source, dependency or mesh/occupancy change.

Checked against code:
- Preset values and tooltips match src/ui/presets.ts and Studio.tsx:316 (Blocky 64, Rounded 128, Smoothing Off, local depth off).
- Build-straight-away vs set-only (Studio.tsx:300) matches, and the set-only message matches exactly. Examples load only (line 179, message matches).
- Messages quoted exist in code: Starting build… (277), Build cancelled… (377), Inputs changed… (167), Preparing the file… (305), OBJ downloaded… and Export failed. (307-308).
- File name pattern matches src/ui/exportName.ts (lowercase, letters/digits/hyphens, 'drawing' fallback); head-128 example is right. `solid-sketch.obj` no longer appears.
- Result label strings match src/ui/resultLabel.ts, including ', smoothing N passes' and ', local depth'. 'Views used' derives from the displayed output.
- Depth documented as a build input. No tool, model or other product mentioned. check:kiro passed per the coder notes.

Minor: the Facts sentence repeats 'occupied voxel(s)' (Facts line in "Inspect" section). Not blocking.
