// R1: fail if any dependency is outside a short allowlist.
// No AI, model, or network client libraries may enter the app.
import { readFileSync } from 'node:fs';

const allowed = new Set([
  'react', 'react-dom', 'three',
  'vite', '@vitejs/plugin-react', 'typescript', 'vitest', 'fast-check',
  '@types/react', '@types/react-dom', '@types/three', '@types/node',
  '@playwright/test',
]);
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const names = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
  ...Object.keys(pkg.optionalDependencies ?? {}),
];
const extra = names.filter((n) => !allowed.has(n));
if (extra.length > 0) {
  console.error(`Dependencies outside the allowlist (tools/check-deps.mjs): ${extra.join(', ')}`);
  console.error('Add a name only after checking it has no AI, model or network-client role.');
  process.exit(1);
}
console.log(`Dependency allowlist OK (${names.length} packages).`);
