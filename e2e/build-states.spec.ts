import { expect, test, type Page } from '@playwright/test';
import { stripesPng, transparentRectPng } from './png';
const build = (page: Page) => page.getByRole('button', { name: 'Build model', exact: true });
const ready = (page: Page) => page.getByText('Model ready. Inspect it and export.');
const download = (page: Page) => page.getByRole('button', { name: 'Download OBJ' });
const STALE = 'Inputs changed. The model below is the previous result. Build again before exporting.';
test.beforeEach(async ({ page }) => {
  await page.goto('/');
});
async function firstResult(page: Page) {
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  await expect(download(page)).toBeEnabled();
}
test('cancel: a delayed 128 rounded build is cancelled, the previous result stays and Build is enabled', async ({ page }) => {
  // Test-only delay so the build is still running when Cancel is clicked. App code is unchanged.
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
      const delay = (window as unknown as { __delay?: number }).__delay ?? 0;
      if (!delay) return (post as (...a: unknown[]) => void).apply(this, args);
      setTimeout(() => (post as (...a: unknown[]) => void).apply(this, args), delay);
    } as typeof Worker.prototype.postMessage;
  });
  await page.goto('/');
  await firstResult(page);
  await page.evaluate(() => ((window as unknown as { __delay: number }).__delay = 20000));
  await page.getByLabel('Surface', { exact: true }).selectOption('smooth');
  await page.getByRole('switch', { name: /Rounded shapes/ }).click();
  await expect(page.getByLabel('Resolution', { exact: true })).toHaveValue('128');
  await build(page).click();
  await expect(build(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel build' }).click();
  await expect(page.getByText('Build cancelled. Previous result retained.')).toBeVisible();
  await expect(page.getByLabel('Reconstructed model')).toBeVisible();
  await expect(build(page)).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Cancel build' })).toHaveCount(0);
});
test('out of date: a changed control blocks Download OBJ until the model is rebuilt', async ({ page }) => {
  await firstResult(page);
  await expect(page.getByText(STALE)).toHaveCount(0);
  await page.getByLabel('Resolution', { exact: true }).selectOption('96');
  await expect(page.getByText(STALE)).toBeVisible();
  await expect(download(page)).toBeDisabled();
  await expect(page.getByLabel('Reconstructed model')).toBeVisible();
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByText(STALE)).toHaveCount(0);
  await expect(download(page)).toBeEnabled();
});
test('empty result: drawings with no shared volume disable Download OBJ and show the empty message', async ({ page }) => {
  const load = (label: string, rect: { x: number; y: number; w: number; h: number }) =>
    page.getByLabel(label, { exact: true }).setInputFiles({ name: label + '.png', mimeType: 'image/png', buffer: transparentRectPng(64, 64, rect) });
  await load('Front image', { x: 0, y: 8, w: 16, h: 48 });
  await load('Side image', { x: 20, y: 8, w: 24, h: 48 });
  await load('Top image', { x: 48, y: 20, w: 16, h: 24 });
  for (const v of ['Front', 'Side', 'Top']) {
    await page.getByRole('region', { name: v + ' drawing' }).getByRole('heading').click();
    await page.getByRole('button', { name: 'Use full image' }).click();
  }
  await build(page).click();
  await expect(page.getByText('The silhouettes have no shared volume. Adjust their frames.')).toBeVisible();
  await expect(download(page)).toBeDisabled();
  await expect(page.getByRole('region', { name: 'Compatibility' }).getByText(/the model is empty/)).toBeVisible();
});
test('size cap: a drawing set over the triangle cap at 128 shows the limit, keeps the old result out of date, and Build stays enabled', async ({ page }) => {
  await firstResult(page);
  // Front: 1-pixel stripes in x. Side: 1-pixel stripes in z. Top: full. The hull is a field of thin pillars.
  const stripes = stripesPng(128, 128, 2, 1);
  const full = transparentRectPng(128, 128, { x: 1, y: 1, w: 126, h: 126 });
  const load = (label: string, buffer: Buffer) =>
    page.getByLabel(label, { exact: true }).setInputFiles({ name: label + '.png', mimeType: 'image/png', buffer });
  await load('Front image', stripes);
  await load('Side image', stripes);
  await load('Top image', full);
  for (const v of ['Front', 'Side', 'Top']) {
    await page.getByRole('region', { name: v + ' drawing' }).getByRole('heading').click();
    await page.getByRole('button', { name: 'Use full image' }).click();
  }
  await page.getByLabel('Resolution', { exact: true }).selectOption('128');
  await build(page).click();
  const message = page.getByRole('status').filter({ hasText: /triangles\. The limit is 1,200,000\./ });
  await expect(message).toBeVisible();
  const text = await message.innerText();
  const requested = Number(/needs? ([\d,]+) triangles/.exec(text)?.[1].replace(/,/g, ''));
  expect(requested).toBeGreaterThan(1_200_000);
  expect(text).toContain('Lower the resolution');
  await expect(page.getByText(STALE)).toBeVisible();
  await expect(download(page)).toBeDisabled();
  await expect(build(page)).toBeEnabled();
});
