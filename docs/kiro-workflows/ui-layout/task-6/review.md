# Review: Build section compaction so the selected drawing's controls show on open

Commit `fefe155` adds one appended CSS block (4 rules) to `src/ui/styles.css`. It tightens the Build section's row gap and margins and sets 44 px switch buttons. Measured at 1440x900, the first Front control now spans 766-834 px inside a properties panel that ends at 848 px, where before it spanned 871-940 px. The commit also ticks the carried item in `.kiro/specs/ui-layout/tasks.md` and adds the coder notes.

Watch for: the first control clears the panel bottom by 14 px (confirmed from the recorded measurement), so a later change to Build row heights could push it out again. No e2e assertion guards this. Possible, low impact.

**Verdict**: APPROVED

## High-level view

The change is CSS only and affects the Build section alone. No component, label or behaviour changed, and the commit adds no dependency. The recorded results are vitest `src/ui` 29 passed and Playwright 41 passed.

The acceptance criterion "first control inside the visible panel, measured" is met: 834 px against a panel bottom of 848 px.

<details>
<summary>Issues (2)</summary>

1. **No regression guard for first-control visibility** (possible, non-blocking) — the 14 px margin is checked only by `scratch/measure-a1.mjs`. Consider an e2e bounding-box assertion if Build is touched again.
2. **Duplicate `.row > label` selector** (confirmed, non-blocking) — two adjacent rules target `#sec-build .row > label`. Merge them in the CSS cleanup already carried in tasks.md.

</details>

<details>
<summary>Details</summary>

## Constraint check

Text and icon sizes are unchanged. The diff touches only gap, margin, flex alignment and `min-height: 44px`, and adds no `font-size` or icon size. A grep of the diff and the commit message found no competitor product names and no AI tool names. `package.json` and the lockfile are untouched, so no dependency was added. The commit contains only the three listed files. The modified screenshots under `docs/kiro-workflows/` appear in the working tree but not in the commit, so nothing unrelated was bundled.

## Spec item

The "Initial controls visibility" bullet under "Carried to the visual-style pass" is updated with a dated outcome and the measured numbers. The uneven-preview and CSS-cleanup bullets stay open, as Ramsi decided.

</details>

<details>
<summary>Files</summary>

- `src/ui/styles.css`: Build compaction block
- `.kiro/specs/ui-layout/tasks.md`: carried item outcome
- `docs/kiro-workflows/ui-layout/task-6/coder-notes.md`: measurements and verification

Full diff: `git diff e0d3d8c fefe155`

</details>
