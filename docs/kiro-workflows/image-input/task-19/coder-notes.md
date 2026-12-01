# Task 19 coder notes

Reproduction: `src/ui/CompatPanel.test.tsx` renders the panel with front and side loaded, three-view mode, Top empty. Before the fix the output contained "Views agree." (front and side only).

Failing before the fix: `npx vitest run src/ui/CompatPanel.test.tsx` gave 2 failed, 2 passed (Top-missing test and the property test).

Fix (`src/ui/CompatPanel.tsx`): in three-view mode with no Top, show "The Top view is missing, ..." and omit "Views agree." Two-view mode still checks front and side and says "Views agree." Pair lines and mismatch warnings are unchanged.

After the fix: `npx vitest run src/alignment src/ui` 9 files, 66 tests passed; `npm run typecheck` passed. Not run: `npm run build`, `npm run check:deps` (no dependency or build config change).
