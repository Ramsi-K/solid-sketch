// Writes the README pictures from the production build (dist/) and follows the README judge steps.
// Run after `npm run build`: node tools/submission/readme-shots.mjs
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = path.join(root, 'docs', 'images');
const PORT = 4191;
const base = `http://127.0.0.1:${PORT}`;
mkdirSync(out, { recursive: true });

const server = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
const stop = () => server.kill();
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [];
  const run = async (example, preset, file) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(base);
    await page.getByLabel('Example', { exact: true }).selectOption(example);
    await page.getByText('Example ready. Build model to preview.').waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: preset, exact: true }).click();
    await page.getByText('Model ready. Inspect it and export.').waitFor({ timeout: 60000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, file) });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download OBJ' }).click()]);
    const tmp = path.join(root, 'scratch', `readme-${file}.obj`);
    mkdirSync(path.dirname(tmp), { recursive: true });
    await dl.saveAs(tmp);
    const text = readFileSync(tmp, 'utf8');
    console.log(`${example}/${preset}: ${file} ${statSync(path.join(out, file)).size} bytes; download ${dl.suggestedFilename()}, ${text.split('\n').filter((l) => l.startsWith('v ')).length} vertices, ${text.split('\n').filter((l) => l.startsWith('f ')).length} faces`);
    await page.close();
  };
  await run('head', 'Angular', 'readme-head-angular.png');
  await run('head', 'Rounded', 'readme-head-rounded.png');
  await run('torso', 'Angular', 'readme-torso-angular.png');
  await run('torso', 'Rounded', 'readme-torso-rounded.png');
  await browser.close();
  console.log(`browser errors: ${errors.length}`, errors);
} finally {
  stop();
}
