import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const out = 'docs/kiro-workflows/reconstruction-quality/task-Q7/';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const run = async (name, setup, depthOn) => {
  const page = await b.newPage({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true });
  await page.goto('http://127.0.0.1:4190/');
  await setup(page);
  await page.getByLabel('Surface', { exact: true }).selectOption('smooth');
  await page.getByRole('switch', { name: /Rounded shapes/ }).click();
  if (depthOn) await page.getByRole('switch', { name: /Local depth/ }).click();
  const res = await page.getByLabel('Resolution', { exact: true }).inputValue();
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Build model', exact: true }).click();
  await page.getByText('Model ready. Inspect it and export.').waitFor({ timeout: 90000 });
  const ms = Date.now() - t0;
  const line = await page.getByText(/ vertices · .* triangles · Width/).innerText();
  await page.getByLabel('Reconstructed model').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}${name}.png` });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download OBJ' }).click()]);
  const p = `${out}${name}.obj`; await dl.saveAs(p);
  const { readFileSync } = await import('node:fs');
  const t = readFileSync(p, 'utf8'); let mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
  for (const l of t.split('\n')) if (l.startsWith('v ')) { const v=l.split(' ').slice(1).map(Number); v.forEach((x,i)=>{mn[i]=Math.min(mn[i],x);mx[i]=Math.max(mx[i],x);}); }
  console.log(JSON.stringify({ name, res, ms, line, objSize: mx.map((x,i)=>+(x-mn[i]).toFixed(4)), bytes: t.length, header: t.split('\n').slice(0,4) }));
  await page.close();
};
await run('torso-128', async (p) => { await p.getByLabel('Example', { exact: true }).selectOption('torso'); await p.getByText('Example ready. Build model to preview.').waitFor(); });
await run('torso-128-localdepth', async (p) => { await p.getByLabel('Example', { exact: true }).selectOption('torso'); await p.getByText('Example ready. Build model to preview.').waitFor(); }, true);
await run('drawn-128', async (p) => {
  for (const [l, f] of [['Front','front-1.png'],['Side','side-1.png'],['Top','top-1.png']]) { await p.getByLabel(`${l} image`, { exact: true }).setInputFiles(`scratch/topfrontsideviewexampels/${f}`); await p.getByText(f, { exact: true }).waitFor(); }
  for (let i=0;i<3;i++) await p.getByLabel('Fill enclosed outlines').nth(i).check();
});
await b.close();
