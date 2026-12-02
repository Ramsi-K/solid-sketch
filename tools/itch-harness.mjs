// Rehearses the itch.io embed locally. Serves scratch/itch/site under /html/12345/ and
// loads it in an iframe from a second origin with itch-like sandbox attributes.
// Run `npm run itch:build` first, then `node tools/itch-harness.mjs`.
// Writes scratch/itch/harness-report.json and screenshots in scratch/itch/.
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const root = join('scratch', 'itch', 'site');
const out = join('scratch', 'itch');
const PREFIX = '/html/12345/';
const SANDBOX = 'allow-scripts allow-same-origin allow-downloads allow-forms allow-popups';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain' };
if (!existsSync(join(root, 'index.html'))) { console.error('Run `npm run itch:build` first.'); process.exit(1); }

const listen = (server) => new Promise((res) => server.listen(0, '127.0.0.1', () => res(server.address().port)));
const site = createServer(async (req, res) => {
  const log = (code) => { res.statusCode = code; res.end(); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return log(405);
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return log(400); }
  if (!path.startsWith(PREFIX)) return log(404);
  path = path.slice(PREFIX.length) || 'index.html';
  if (path.endsWith('/')) path += 'index.html';
  if (path.includes('..') || path.includes('\\')) return log(400);
  const type = TYPES[extname(path)];
  if (!type) return log(415);
  try {
    const data = await readFile(join(root, normalize(path)));
    res.setHeader('Content-Type', type); res.setHeader('Cache-Control', 'no-store'); res.end(data);
  } catch { log(404); }
});
const sitePort = await listen(site);
let embedSize = { w: 1280, h: 800 };
const embed = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.end(`<!doctype html><body style="margin:0"><iframe id="game" src="http://127.0.0.1:${sitePort}${PREFIX}" sandbox="${SANDBOX}" width="${embedSize.w}" height="${embedSize.h}" style="border:0"></iframe>`);
});
const embedPort = await listen(embed);

const report = { sandbox: SANDBOX, steps: [], requests: [], errors: [], layouts: [] };
const step = (name, ok, detail) => { report.steps.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' ' + detail : ''}`); };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const note = (r) => report.requests.push(r.url());
  page.on('request', note);
  page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => report.errors.push('requestfailed: ' + r.url()));
  page.on('worker', (w) => report.requests.push(w.url()));
  const open = async () => {
    await page.goto(`http://127.0.0.1:${embedPort}/embed.html`);
    const frame = page.frameLocator('#game');
    await frame.getByRole('button', { name: 'Build model', exact: true }).waitFor();
    return frame;
  };
  const frame = await open();
  const built = (f) => f.getByText('Model ready. Inspect it and export.');
  const build = async (f) => { await f.getByRole('button', { name: 'Build model', exact: true }).click(); await built(f).waitFor({ timeout: 60000 }); };
  const attrs = await page.evaluate(() => document.getElementById('game').getAttribute('sandbox'));
  step('frame sandbox attribute', attrs === SANDBOX, attrs);

  // All five examples load and build (default settings).
  for (const id of ['head', 'torso', 'bottle', 'crate', 'chair']) {
    const f = await open();
    await f.getByLabel('Example', { exact: true }).selectOption(id);
    await f.getByText('Example ready. Build model to preview.').waitFor({ timeout: 30000 });
    await build(f);
    step(`example ${id} loads and builds (worker ran)`, true);
  }

  // Rounded path at 64 and 128, then OBJ download.
  const f = await open();
  await f.getByLabel('Example', { exact: true }).selectOption('head');
  await f.getByText('Example ready. Build model to preview.').waitFor({ timeout: 30000 });
  await f.getByRole('button', { name: 'Rounded', exact: true }).click();
  await built(f).waitFor({ timeout: 60000 });
  for (const n of [64, 128]) {
    const t0 = Date.now();
    await f.getByLabel('Resolution', { exact: true }).selectOption(String(n));
    await build(f);
    const ms = Date.now() - t0;
    const [dl] = await Promise.all([page.waitForEvent('download'), f.getByRole('button', { name: 'Download OBJ' }).click()]);
    const file = join(out, `harness-head-${n}.obj`);
    await dl.saveAs(file);
    const txt = await readFile(file, 'utf8');
    const lines = txt.split('\n');
    const v = lines.filter((l) => l.startsWith('v ')).length;
    const tri = lines.filter((l) => l.startsWith('f ')).length;
    const label = await f.getByTestId('result-label').textContent();
    step(`rounded build ${n} and OBJ download`, dl.suggestedFilename() === `solid-sketch-head-${n}.obj` && v > 0 && tri > 0 && label === 'Rounded field (assumption)',
      `${dl.suggestedFilename()}, ${v} vertices, ${tri} faces, label "${label}", ${ms} ms incl. click to ready`);
  }
  await page.screenshot({ path: join(out, 'harness-built-1280x800.png') });

  // Layout: measure inside the frame at several embed sizes.
  const sizes = [[1280, 800], [640, 480], [960, 600], [1024, 768], [1280, 720], [1440, 900]];
  for (const [w, h] of sizes) {
    embedSize = { w, h };
    const lf = await open();
    await lf.getByLabel('Example', { exact: true }).selectOption('head');
    await lf.getByText('Example ready. Build model to preview.').waitFor({ timeout: 30000 });
    await build(lf);
    const m = await page.frame({ url: new RegExp(PREFIX) }).evaluate(() => {
      const d = document.documentElement;
      const c = document.querySelector('canvas:not([data-mask])') ;
      const canvases = [...document.querySelectorAll('canvas')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      const build = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Build model');
      const br = build.getBoundingClientRect();
      return { innerW: innerWidth, innerH: innerHeight, scrollW: d.scrollWidth, scrollH: d.scrollHeight, canvases, buildButtonTop: Math.round(br.top), buildButtonInView: br.top >= 0 && br.bottom <= innerHeight && br.left >= 0 && br.right <= innerWidth, hasCanvas: !!c };
    });
    const rec = { w, h, ...m, hScroll: m.scrollW > m.innerW, vScroll: m.scrollH > m.innerH };
    report.layouts.push(rec);
    await page.screenshot({ path: join(out, `harness-layout-${w}x${h}.png`) });
    console.log('LAYOUT', JSON.stringify(rec));
  }
  step('layout measured', report.layouts.length === sizes.length, `${sizes.length} sizes`);

  const origins = [`http://127.0.0.1:${sitePort}`, `http://127.0.0.1:${embedPort}`];
  const external = report.requests.filter((u) => !origins.some((o) => u.startsWith(o)) && !u.startsWith('blob:') && !u.startsWith('data:'));
  step('zero external requests', external.length === 0, `${report.requests.length} requests, ${external.length} external${external.length ? ': ' + external.join(', ') : ''}`);
  const outside = report.requests.filter((u) => u.startsWith(origins[0]) && !u.startsWith(origins[0] + PREFIX));
  step('every game request under the prefix', outside.length === 0, outside.join(', '));
  step('no console error, page error or failed request', report.errors.length === 0, report.errors.slice(0, 5).join(' | '));
} catch (e) {
  step('harness run', false, String(e && e.message || e).split('\n')[0]);
} finally {
  await browser.close(); site.close(); embed.close();
  await mkdir(out, { recursive: true });
  await writeFile(join(out, 'harness-report.json'), JSON.stringify(report, null, 1));
  const failed = report.steps.filter((s) => !s.ok).length;
  console.log(failed ? `${failed} step(s) failed` : 'All harness steps passed');
  process.exit(failed ? 1 : 0);
}
