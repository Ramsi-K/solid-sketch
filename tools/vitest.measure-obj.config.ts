import { defineConfig } from 'vitest/config';

// Own process so the peak RSS belongs to the OBJ measurement. Run with `npm run measure:obj`.
export default defineConfig({
  test: { include: ['tools/measure-obj.test.ts'], maxWorkers: 1, fileParallelism: false, testTimeout: 300_000 },
});
