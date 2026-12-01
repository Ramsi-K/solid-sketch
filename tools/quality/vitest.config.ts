import { defineConfig } from 'vitest/config';
// Quality harness (spec 6). Not part of `npm test`.
//   npm run quality:test       metric property tests only
//   npm run quality:baselines  baseline run, writes docs/kiro-workflows/reconstruction-quality/results-baselines.json
export default defineConfig({
  test: {
    include: ['tools/quality/*.test.ts'],
    maxWorkers: 2,
    fileParallelism: false,
    testTimeout: 1_800_000,
    environment: 'node',
  },
});
