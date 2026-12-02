import { defineConfig } from 'vitest/config';
// Submission tools. Not part of `npm test`. Run with `npx vitest run -c tools/vitest.submission.config.ts`.
export default defineConfig({
  test: {
    include: ['tools/submission/**/*.test.mjs'],
    maxWorkers: 2,
  },
});
