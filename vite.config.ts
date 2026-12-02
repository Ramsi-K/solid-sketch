import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// `vite build --mode itch` builds only the main page: the comparison page is not shipped to itch.io.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        ...(mode === 'itch' ? {} : { compare: resolve(import.meta.dirname, 'compare.html') }),
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    maxWorkers: 2,
    environment: 'node',
  },
}));
