// Spec 6, Q2 (output folder argument added in Q4): captures one contact sheet per shape and resolution with Playwright (installed Chrome, as playwright.config.ts).
// Run after `npm run quality:render-data`. Writes PNGs to the folder given as the first argument (default
// docs/kiro-workflows/reconstruction-quality/task-Q2/sheets/).
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const dataDir = resolve(root, 'scratch/quality-renders');
const outDir = resolve(root, process.argv[2] ?? 'docs/kiro-workflows/reconstruction-quality/task-Q2/sheets');
mkdirSync(outDir, { recursive: true });
const sheets = readdirSync(dataDir).filter((f) => /^[a-z]+-\d+\.json$/.test(f)).map((f) => f.replace('.json', '')).sort();
if (sheets.length === 0) { console.error('No manifests in scratch/quality-renders. Run npm run quality:render-data first.'); process.exit(1); }

const server = await createServer({ configFile: resolve(import.meta.dirname, 'vite.config.ts'), logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
try {
  const page = await browser.newPage({ viewport: { width: 4000, height: 1360 }, deviceScaleFactor: 1 });
  for (const s of sheets) {
    const [shape, res] = s.split('-');
    await page.goto(`${base}/index.html?shape=${shape}&res=${res}`);
    try {
      await page.waitForFunction(() => window.__sheetReady === true || window.__sheetError, null, { timeout: 60_000 });
      const err = await page.evaluate(() => window.__sheetError);
      if (err) throw new Error(err);
      await page.locator('#sheet').screenshot({ path: resolve(outDir, `${s}.png`) });
      console.log(`captured ${s}.png`);
    } catch (e) { failed++; console.error(`FAILED ${s}: ${e.message}`); }
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
