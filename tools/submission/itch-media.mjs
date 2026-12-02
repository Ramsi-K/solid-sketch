// Captures itch.io page media from the running dev server (development aid, not shipped).
// Usage: start `npm run dev -- --port 5173`, then `node tools/submission/itch-media.mjs`.
// Writes stills to docs/images/itch/ and GIF frames to scratch/itch/frames/<name>/
// (tools/submission/make-gifs.py turns the frames into GIFs).
import { chromium } from '@playwright/test';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const url = process.env.APP_URL ?? 'http://localhost:5173/';
const stills = join('docs', 'images', 'itch');
const frames = join('scratch', 'itch', 'frames');
mkdirSync(stills, { recursive: true });
rmSync(frames, { recursive: true, force: true });

const browser = await chromium.launch({ channel: 'chrome' }); // same browser as playwright.config.ts
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url);

const ready = () => page.getByText('Model ready. Inspect it and export.').waitFor({ timeout: 60000 });
const viewport = () => page.locator('section.viewport canvas').first();
async function load(example) {
  await page.getByLabel('Example', { exact: true }).selectOption(example);
  await page.getByText('Example ready. Build model to preview.').waitFor();
}
async function preset(name) {
  await page.getByRole('button', { name, exact: true }).click();
  await ready();
  await page.waitForTimeout(600); // let the viewer draw the new mesh
}

// Stills: full app and viewport close-ups.
for (const [example, look] of [['torso', 'Rounded'], ['torso', 'Angular'], ['head', 'Rounded'], ['head', 'Angular'], ['bottle', 'Rounded']]) {
  await load(example);
  await preset(look);
  const tag = `${example}-${look.toLowerCase()}`;
  await page.screenshot({ path: join(stills, `app-${tag}.png`) });
  await viewport().screenshot({ path: join(stills, `model-${tag}.png`) });
}

// GIF 1: torso turntable on the Rounded look.
await load('torso');
await preset('Rounded');
{
  const dir = join(frames, 'turntable-torso');
  mkdirSync(dir, { recursive: true });
  const box = await viewport().boundingBox();
  const steps = 48;
  const dx = box.height / steps; // OrbitControls: one canvas height of drag is one full turn
  const y = box.y + box.height / 2;
  for (let i = 0; i < steps; i++) {
    await viewport().screenshot({ path: join(dir, `${String(i).padStart(3, '0')}.png`) });
    const x0 = box.x + box.width / 2 - 100;
    await page.mouse.move(x0, y);
    await page.mouse.down();
    await page.mouse.move(x0 + dx, y, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(80);
  }
}

// GIF 2: the same drawings, Angular then Rounded (whole app, so the presets are visible).
{
  const dir = join(frames, 'angular-rounded');
  mkdirSync(dir, { recursive: true });
  await load('head');
  await preset('Angular');
  await page.screenshot({ path: join(dir, '000.png') });
  await preset('Rounded');
  await page.screenshot({ path: join(dir, '001.png') });
}

await browser.close();
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Stills in', stills, 'and GIF frames in', frames);
