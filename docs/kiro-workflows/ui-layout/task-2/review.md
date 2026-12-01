# Top bar and tool row with icons, Blocky renamed Angular

Task 2 moves Build model, Cancel build, Download OBJ and the comparison link into the top bar, adds decorative 34 px SVG icons (squares, lines, circles) to the top bar and tool row buttons, restyles those strips (blue primary, grey bordered buttons, blue active switch), and renames the Blocky preset label and tooltip to Angular. The internal preset key stays `blocky`, so `presets.ts` and behaviour are untouched. Only `src/ui/`, `e2e/` and docs changed; no protected directory, dependency or steering file is touched.

Watch for: the top bar wraps to two lines at 1440 px, which costs vertical space (confirmed, screenshot). The "Add ... to build" and out-of-date messages are now separated from the Build model button (confirmed, deferred to task 4 per coder notes). The viewport is about 41% of the width, close to the 40% floor (confirmed from screenshot; task 4 must keep it).

**Verdict**: APPROVED

## High-level view

The move is clean: same handlers, disabled rules and labels, and icons are `aria-hidden` so accessible names are unchanged. The only test edits are the allowed Blocky to Angular renames (e2e locators, a unit test title); the size-rules test is unchanged. The coder records tsc, build, 3 vitest tests and 35 Playwright tests passing at 1440x900 with no page scroll and 34 px icons.

Styling follows the mockup 1 direction in the visible top strip: light grey, white bordered buttons, blue primary Build model, blue-tinted active switch. The rest of the screenshot (drawing panels, viewport toolbar, properties panel, status bar) is still the task 1 shell with unstyled content, which belongs to tasks 3 and 4 and is not judged here.

<details>
<summary>Issues (4)</summary>

1. **Two-line top bar** (confirmed, minor) — at 1440 px the top bar wraps, using about 105 px of height. Consider a shorter comparison label styling or tighter gaps in task 4, without changing the label text.
2. **Build hint detached from Build model** (confirmed, minor) — "Add Front and Side to build." and the out-of-date warning remain in the Build section, away from the moved button. Task 4 must place them (status bar or viewport overlay) as the notes say.
3. **Empty line left in Build section** (confirmed, trivial) — a blank line remains in `Studio.tsx` where the button row was removed. Delete it.
4. **Viewport width margin** (confirmed, informational) — the viewport is about 598 of 1440 px (41%). Task 4 must not narrow it when styling the properties panel.

</details>

<details>
<summary>Details</summary>

### Rename scope and leftover mentions

A repo search finds "Blocky" only in the controls.md note that explains the rename, which is intended. Label, tooltip, e2e locators and controls.md help text all say Angular. Rounded is unchanged.

### Contrast and focus

Disabled buttons use #5b6472 on #eef0f3, about 5.3:1. The primary button is white on the blue accent. Focus uses a 4 px outline on `.btn`, inputs and selects (`styles.css` lines 29 and 114), and the new rules do not override it. The select and labels use the 17 px token. The coder did not measure the blue accent value; task 5's contrast pass should include it.

### Not tested

No new test checks that Cancel build appears in the top bar while building, or that each moved control still has exactly one accessible-name match. The existing 35 e2e tests exercise Build and Download, so the risk is low.

</details>

<details>
<summary>File map</summary>

- `src/ui/Studio.tsx`: actions moved to top bar, icons added, Angular label and tooltip
- `src/ui/icons.tsx`: new 34 px SVG icon set
- `src/ui/styles.css`: top bar and tool row styling
- `e2e/presets.spec.ts`, `src/ui/presets.test.ts`: Blocky to Angular rename only
- `docs/controls.md`: Angular name, region notes
- `docs/kiro-workflows/ui-layout/task-2/`: coder notes, screenshot

Full diff: `git diff c575a44 HEAD`.

</details>
