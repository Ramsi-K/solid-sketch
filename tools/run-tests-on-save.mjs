// Targeted test run for the on-save hook.
// - Skips quietly until Vitest is installed.
// - Skips if another run started in the last 60 s (debounce / no overlap).
// - Caps workers so a 16 GB machine is not overloaded.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';

if (!existsSync('node_modules/vitest')) {
  console.log('Vitest not installed yet; skipping on-save tests.');
  process.exit(0);
}
const lock = 'scratch/tests-on-save.lock';
mkdirSync('scratch', { recursive: true });
if (existsSync(lock)) {
  const started = Number(readFileSync(lock, 'utf8'));
  if (Date.now() - started < 60_000) {
    console.log('A test run is already in progress; skipping.');
    process.exit(0);
  }
}
writeFileSync(lock, String(Date.now()));
try {
  const r = spawnSync(
    'npx',
    ['--no-install', 'vitest', 'run', '--passWithNoTests', '--maxWorkers=2'],
    { stdio: 'inherit', shell: true },
  );
  process.exit(r.status ?? 1);
} finally {
  rmSync(lock, { force: true });
}
