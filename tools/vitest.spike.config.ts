import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/spike/spike.test.ts', 'tools/extraction-spike.test.ts'], maxWorkers: 1, fileParallelism: false, testTimeout: 300_000 },
});
