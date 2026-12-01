import { expect, test, type Page } from '@playwright/test';
import { transparentRectPng } from './png';
const build = (page: Page) => page.getByRole('button', { name: 'Build model', exact: true });
const ready = (page: Page) => page.getByText('Model ready. Inspect it and export.');
const preset = (page: Page, name: 'Angular' | 'Rounded') => page.getByRole('button', { name, exact: true });
const stale = (page: Page) => page.getByText('Inputs changed. The model below is the previous result. Build again before exporting.');
async function head(page: Page) {
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
}
async function downloadName(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download OBJ' }).click()]);
  return file.suggestedFilename();
}
test.beforeEach(async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  (page as Page & { requests: string[] }).requests = requests;
  await page.goto('/');
});
test.afterEach(async ({ page, baseURL }) => {
  const requests = (page as Page & { requests: string[] }).requests;
  const external = requests.filter((u) => !u.startsWith(baseURL!) && !u.startsWith('blob:') && !u.startsWith('data:'));
  expect(external, 'requests that left the page origin').toEqual([]);
});
test('preset Angular: label, views, settings and file name', async ({ page }) => {
  await head(page);
  await preset(page, 'Angular').click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByTestId('result-label')).toHaveText('Blocks, strict hull');
  await expect(page.getByTestId('result-views')).toHaveText('Views used: Front, Side, Top');
  await expect(page.getByLabel('Resolution', { exact: true })).toHaveValue('64');
  await expect(page.getByLabel('Smoothing', { exact: true })).toHaveValue('0');
  await expect(page.getByRole('switch', { name: /Rounded shapes/ })).toHaveAttribute('aria-checked', 'false');
  expect(await downloadName(page)).toBe('solid-sketch-head-64.obj');
});
test('preset Rounded: label, settings and file name', async ({ page }) => {
  await head(page);
  await preset(page, 'Rounded').click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByTestId('result-label')).toHaveText('Rounded field (assumption)');
  await expect(page.getByLabel('Resolution', { exact: true })).toHaveValue('128');
  await expect(page.getByRole('switch', { name: /Local depth/ })).toHaveText(/Local depth: off/);
  expect(await downloadName(page)).toBe('solid-sketch-head-128.obj');
});
test('after a preset, editing a control makes the result out of date and keeps its label', async ({ page }) => {
  await head(page);
  await preset(page, 'Angular').click();
  await expect(ready(page)).toBeVisible();
  await page.getByLabel('Smoothing', { exact: true }).selectOption('3');
  await expect(stale(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download OBJ' })).toBeDisabled();
  await expect(page.getByTestId('result-label')).toHaveText('Blocks, strict hull');
});
test('preset with no drawings sets the controls, does not build and shows no error', async ({ page }) => {
  await preset(page, 'Rounded').click();
  await expect(page.getByLabel('Resolution', { exact: true })).toHaveValue('128');
  await expect(page.getByLabel('Surface', { exact: true })).toHaveValue('smooth');
  await expect(page.getByRole('switch', { name: /Rounded shapes/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('Preset set. Add the missing drawings, then Build.')).toBeVisible();
  await expect(page.getByTestId('result-label')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(build(page)).toBeDisabled();
});
test('uploaded drawings download as solid-sketch-drawing-64.obj', async ({ page }) => {
  const png = transparentRectPng(64, 64, { x: 12, y: 8, w: 40, h: 48 });
  for (const n of ['Front', 'Side', 'Top']) {
    await page.getByLabel(`${n} image`, { exact: true }).setInputFiles({ name: `${n}.png`, mimeType: 'image/png', buffer: png });
    await expect(page.getByText(`${n}.png`, { exact: true })).toBeVisible();
  }
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  expect(await downloadName(page)).toBe('solid-sketch-drawing-64.obj');
});
test('a slow download shows "Preparing the file…"', async ({ page }) => {
  // Test-only delay: the page's own object-URL call waits 1.5 s and records the status text it can see.
  await page.addInitScript(() => {
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (obj: Blob | MediaSource) => {
      (window as unknown as { seen: boolean }).seen = document.body.innerText.includes('Preparing the file…');
      const end = Date.now() + 1500;
      while (Date.now() < end);
      return original(obj);
    };
  });
  await page.goto('/');
  await head(page);
  await preset(page, 'Angular').click();
  await expect(ready(page)).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download OBJ' }).click()]);
  expect(file.suggestedFilename()).toBe('solid-sketch-head-64.obj');
  expect(await page.evaluate(() => (window as unknown as { seen: boolean }).seen)).toBe(true);
  await expect(page.getByText('OBJ downloaded. In Blender import with Forward -Z, Up Y.')).toBeVisible();
});
test('preset buttons meet the size rules', async ({ page }) => {
  for (const name of ['Angular', 'Rounded'] as const) {
    const size = await preset(page, name).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size, `${name} font size`).toBeGreaterThanOrEqual(17);
  }
});
