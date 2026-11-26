import { defineConfig } from 'vitest/config';
// Development check only (task 14, R13). Not part of `npm test`.
export default defineConfig({
  test: { include: ['tools/blender-check-export.test.ts'], maxWorkers: 1, fileParallelism: false },
});
