import { defineConfig } from 'vitest/config';

// Measurements only. Not part of `npm test`. Run with `npm run measure:limits`.
export default defineConfig({
  test: {
    include: ['tools/measure-limits.test.ts'],
    maxWorkers: 1,
    fileParallelism: false,
    testTimeout: 300_000,
  },
});
