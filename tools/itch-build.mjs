// Packs the production build (dist/) for itch.io: scratch/itch/site/ and
// scratch/itch/solid-sketch-itch.zip. Run `npm run build` first.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkSite, listFiles, listZip, makeZip, reachable } from './submission/itch.mjs';

const dist = 'dist';
const outDir = join('scratch', 'itch');
const site = join(outDir, 'site');
const zipPath = join(outDir, 'solid-sketch-itch.zip');

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}
const read = (n) => readFileSync(join(dist, n), 'utf8');
const names = reachable(listFiles(dist), read);
const problems = checkSite(names, read);
if (problems.length) {
  console.error('Itch build check failed:\n' + problems.map((p) => '  ' + p).join('\n'));
  process.exit(1);
}
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
for (const n of names) cpSync(join(dist, n), join(site, n), { recursive: true });
const zip = makeZip(names.map((n) => ({ name: n, data: readFileSync(join(dist, n)) })));
writeFileSync(zipPath, zip);
console.log(`Wrote ${zipPath} (${zip.length} bytes, ${names.length} files):`);
for (const e of listZip(zip)) console.log(`  ${e.name} (${e.size} bytes)`);
