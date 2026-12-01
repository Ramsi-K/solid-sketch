// Dev server for the quality render page only (spec 6, Q2). Never built: the shipped app uses the root vite.config.ts,
// which does not know this folder. The mesh files come from scratch/quality-renders (git-ignored).
import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  root: import.meta.dirname,
  publicDir: resolve(import.meta.dirname, '../../../scratch/quality-renders'),
  server: { host: '127.0.0.1', fs: { allow: [resolve(import.meta.dirname, '../../..')] } },
});
