import { defineConfig } from 'vitest/config';

// Experiments only. Not part of `npm test`.
export default defineConfig({
  test: { include: ['tools/blender-head-experiment.test.ts', 'tools/blender-head-slice.test.ts'], maxWorkers: 1, fileParallelism: false, testTimeout: 600_000 },
});
