import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { transparentRectPng, whitePng, withOrientation } from './png';

const build = (page: Page) => page.getByRole('button', { name: 'Build model', exact: true });
const ready = (page: Page) => page.getByText('Model ready. Inspect it and export.');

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

test('head example loads in one step and builds a mesh', async ({ page }) => {
  await expect(build(page)).toBeDisabled();
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByLabel('Reconstructed model')).toBeVisible();
  await expect(page.getByText(/triangles/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download OBJ' })).toBeEnabled();
});

test('smooth distance surface builds, is labelled, and switches off smoothing', async ({ page }) => {
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await page.getByLabel('Surface', { exact: true }).selectOption('smooth');
  await expect(page.getByRole('switch', { name: /Rounded shapes/ })).toBeEnabled();
  await expect(page.getByRole('switch', { name: /Local depth/ })).toBeDisabled();
  await expect(page.getByLabel('Smoothing', { exact: true })).toBeDisabled();
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByTestId('result-label')).toHaveText('Smooth (distance)');
  await expect(page.getByRole('button', { name: 'Download OBJ' })).toBeEnabled();
});

test('transparent PNGs in every slot build a mesh', async ({ page }) => {
  const png = transparentRectPng(64, 64, { x: 12, y: 8, w: 40, h: 48 });
  for (const n of ['Front', 'Side', 'Top']) {
    await page.getByLabel(`${n} image`, { exact: true }).setInputFiles({ name: `${n}.png`, mimeType: 'image/png', buffer: png });
    await expect(page.getByText(`${n}.png`, { exact: true })).toBeVisible();
  }
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByLabel('Reconstructed model')).toBeVisible();
  await expect(page.getByText(/triangles/)).toBeVisible();
});

test('a text file named .png is refused and the old content stays', async ({ page }) => {
  const png = transparentRectPng(64, 64, { x: 12, y: 8, w: 40, h: 48 });
  await page.getByLabel('Front image', { exact: true }).setInputFiles({ name: 'Front.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Front.png', { exact: true })).toBeVisible();
  await page.getByLabel('Front image', { exact: true }).setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('this is plain text, not an image') });
  await expect(page.getByRole('alert')).toContainText('Use a PNG or JPEG file');
  await expect(page.getByRole('alert')).toContainText('Front');
  await expect(page.getByText('Front.png', { exact: true })).toBeVisible();
  await expect(page.getByText('fake.png')).toHaveCount(0);
});

test('a JPEG with orientation tag 6 appears upright', async ({ page }) => {
  // A wide shape (48 x 16) stored in a 64 x 32 JPEG. Tag 6 turns it a quarter turn, so it must read taller than wide.
  const base64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 64, 32);
    ctx.fillStyle = 'black';
    ctx.fillRect(8, 8, 48, 16);
    const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/jpeg', 1));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  });
  const jpeg = Buffer.from(base64, 'base64');
  const upload = async (buffer: Buffer, name: string) => {
    await page.getByLabel('Front image', { exact: true }).setInputFiles({ name, mimeType: 'image/jpeg', buffer });
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    const w = Number(await page.getByLabel('Front frame w').inputValue());
    const h = Number(await page.getByLabel('Front frame h').inputValue());
    return { w, h };
  };
  const plain = await upload(jpeg, 'plain.jpg');
  expect(plain.w).toBeGreaterThan(plain.h);
  const turned = await upload(withOrientation(jpeg, 6), 'turned.jpg');
  expect(turned.h).toBeGreaterThan(turned.w);
});

test('text and controls meet the size rules', async ({ page }) => {
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  const report = await page.evaluate(() => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    };
    const small: string[] = [];
    document.querySelectorAll('button, input, label, select').forEach((el) => {
      if (!visible(el)) return;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 17) small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${size}px`);
    });
    const smallSvg: string[] = [];
    document.querySelectorAll('button svg, label svg, [role="button"] svg').forEach((el) => {
      if (!visible(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 34 || r.height < 34) smallSvg.push(`${Math.round(r.width)}x${Math.round(r.height)}`);
    });
    return { small, smallSvg };
  });
  expect(report.small).toEqual([]);
  expect(report.smallSvg).toEqual([]);
});
test('mask controls: threshold, invert, reset, empty state, keyboard', async ({ page }) => {
  const base64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'black'; ctx.fillRect(8, 8, 20, 20);
    ctx.fillStyle = 'rgb(170,170,170)'; ctx.fillRect(36, 8, 20, 20);
    const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/jpeg', 1));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  });
  await page.getByLabel('Front image', { exact: true }).setInputFiles({ name: 'shape.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') });
  await expect(page.getByText('shape.jpg', { exact: true })).toBeVisible();
  const fit = page.getByRole('button', { name: 'Fit silhouette' }).first();
  const width = async () => { await fit.click(); return Number(await page.getByLabel('Front frame w').inputValue()); };
  // No transparency: the Transparency option is off and a note says why.
  await expect(page.getByLabel('Front mask mode').locator('option[value="alpha"]')).toBeDisabled();
  await expect(page.getByText('This image has no transparency')).toBeVisible();
  const dark = await width();
  expect(dark).toBeLessThan(30);
  // Lower the threshold through the number field: the grey block joins the shape.
  const field = page.getByLabel('Front threshold value');
  await field.fill('40');
  await expect(page.getByLabel('Front threshold', { exact: true })).toHaveValue('40');
  expect(await width()).toBeGreaterThan(40);
  // A bad value is marked, and the last valid one is kept.
  await field.fill('300');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toContainText('0 to 255');
  await expect(page.getByLabel('Front threshold', { exact: true })).toHaveValue('40');
  await field.fill('abc');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await field.fill('40');
  await expect(field).toHaveAttribute('aria-invalid', 'false');
  // Invert swaps inside and outside: the silhouette now spans the paper.
  await page.getByLabel('Invert').first().check();
  expect(await width()).toBeGreaterThan(55);
  await page.getByLabel('Mirror horizontally').first().check();
  await page.getByLabel('Fill enclosed outlines').first().check();
  // Reset mask restores the defaults, including Mirror and Fill.
  await page.getByRole('button', { name: 'Reset mask' }).first().click();
  await expect(page.getByLabel('Front threshold', { exact: true })).toHaveValue('128');
  await expect(page.getByLabel('Invert').first()).not.toBeChecked();
  await expect(page.getByLabel('Mirror horizontally').first()).not.toBeChecked();
  await expect(page.getByLabel('Fill enclosed outlines').first()).not.toBeChecked();
  expect(await width()).toBeLessThan(30);
  // Pick background on the black block: the paper becomes the drawing, Auto background returns.
  await page.getByRole('button', { name: 'Pick background' }).first().click();
  await page.getByLabel(/shape.jpg mask/).click({ position: { x: 40, y: 40 } });
  await expect(page.getByRole('button', { name: 'Auto background' }).first()).toBeEnabled();
  await page.getByRole('button', { name: 'Auto background' }).first().click();
  await expect(page.getByRole('button', { name: 'Auto background' }).first()).toBeDisabled();
  // Keyboard pick: Pick button, the canvas takes focus, Shift+arrows move the crosshair onto the black block, Enter picks.
  await page.getByRole('button', { name: 'Pick background' }).first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel(/shape.jpg mask/)).toBeFocused();
  for (const k of ['Shift+ArrowLeft', 'Shift+ArrowLeft', 'Shift+ArrowUp', 'Shift+ArrowUp']) await page.keyboard.press(k);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Auto background' }).first()).toBeEnabled();
  expect(await width()).toBeGreaterThan(55);
  await page.getByRole('button', { name: 'Auto background' }).first().click();
  // Empty silhouette: named slot, Build stays off.
  await page.getByLabel('Front threshold value').fill('255');
  await expect(page.getByRole('alert').filter({ hasText: 'Empty silhouette in the front view' })).toBeVisible();
  await expect(build(page)).toBeDisabled();
  // Keyboard only: focus the number field, type, tab to the slider, tab on to Invert and press Space.
  await page.getByLabel('Front threshold value').focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('128');
  await expect(page.getByLabel('Front threshold', { exact: true })).toHaveValue('128');
  await page.getByLabel('Front mask mode').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Front threshold', { exact: true })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByLabel('Front threshold', { exact: true })).toHaveValue('129');
  await page.getByLabel('Invert').first().focus();
  await page.keyboard.press('Space');
  await expect(page.getByLabel('Invert').first()).toBeChecked();
  await page.getByRole('button', { name: 'Reset mask' }).first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Invert').first()).not.toBeChecked();
  await page.screenshot({ path: 'docs/kiro-workflows/image-input/task-8/mask-controls.png' });
});
test('views: side camera, swap, clear, two-view mode', async ({ page }) => {
  const load = (label: string, name: string, rect: { x: number; y: number; w: number; h: number }) =>
    page.getByLabel(label, { exact: true }).setInputFiles({ name, mimeType: 'image/png', buffer: transparentRectPng(64, 64, rect) });
  const voxels = async () => {
    await build(page).click();
    await expect(ready(page)).toBeVisible();
    return (await page.getByText(/^Occupied voxels:/).innerText()).replace(/\D/g, '');
  };
  await load('Front image', 'front.png', { x: 12, y: 8, w: 40, h: 48 });
  await load('Top image', 'top.png', { x: 12, y: 20, w: 40, h: 24 });
  // Side is missing: Build is off and the card names it.
  await expect(build(page)).toBeDisabled();
  await expect(page.getByText('Side view missing.')).toBeVisible();
  // A right-facing drawing marked Right builds the same as its mirror marked Left.
  await load('Side image', 'right.png', { x: 4, y: 8, w: 20, h: 48 });
  await expect(page.getByText('right.png', { exact: true })).toBeVisible();
  await page.getByRole('region', { name: 'Side drawing' }).getByRole('heading').click();
  await page.getByLabel('Right (face points right)').check();
  await expect(page.getByText('Shown mirrored so the face points left.')).toBeVisible();
  const marked = await voxels();
  await load('Side image', 'left.png', { x: 40, y: 8, w: 20, h: 48 });
  await expect(page.getByText('left.png', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Left (face points left)')).toBeChecked();
  expect(await voxels()).toBe(marked);
  // Swap exchanges the drawings; swapping back restores them.
  await page.getByRole('button', { name: 'Swap front and side' }).click();
  await expect(page.getByLabel('Front drawing').getByText('left.png')).toBeVisible();
  await expect(page.getByLabel('Side drawing').getByText('front.png')).toBeVisible();
  await page.getByRole('button', { name: 'Swap front and side' }).click();
  await expect(page.getByLabel('Front drawing').getByText('front.png')).toBeVisible();
  // Clear the top: Build is off and two-view mode is offered; the top slot is marked not used.
  await page.getByRole('button', { name: 'Clear top' }).click();
  await expect(build(page)).toBeDisabled();
  await expect(page.getByText('Top view missing. Add it, or turn on two-view mode.')).toBeVisible();
  await page.getByRole('switch', { name: 'Two-view mode' }).click();
  await expect(build(page)).toBeEnabled();
  await expect(page.getByText('Not used in two-view mode.')).toBeVisible();
  await expect(page.getByText('Without a top view, narrow features may extend through the object\'s depth.')).toBeVisible();
  await build(page).click();
  await expect(ready(page)).toBeVisible();
});
test('Upscale off shows a stepped mask, on a smooth one', async ({ page }) => {
  const dir = 'docs/kiro-workflows/shape-options/task-9b';
  await page.getByLabel('Front image').setInputFiles('scratch/topfrontsideviewexampels/front-1.png');
  const canvas = page.getByRole('region', { name: 'Front drawing' }).locator('canvas').first();
  await expect(page.getByText('Drawing loaded.')).toBeVisible();
  const upscale = page.getByRole('switch', { name: 'Upscale' });
  await expect(upscale).toHaveAttribute('aria-checked', 'false');
  const frameW = () => page.getByLabel('Front frame w').inputValue();
  const off = Number(await frameW());
  expect(off).toBeLessThan(200);
  await canvas.screenshot({ path: `${dir}/upscale-off.png` });
  await upscale.click();
  await expect(upscale).toHaveAttribute('aria-checked', 'true');
  expect(Number(await frameW())).toBeGreaterThan(off * 5);
  await canvas.screenshot({ path: `${dir}/upscale-on.png` });
});
test('compatibility panel: examples agree, a shifted side frame warns, no shared volume is explained', async ({ page }) => {
  const dir = 'docs/kiro-workflows/image-input/task-11';
  for (const id of ['head', 'torso', 'bottle', 'mug', 'crate', 'chair', 'steps', 'cube']) {
    await page.getByLabel('Example', { exact: true }).selectOption(id);
    await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
    await expect(page.getByText('Views agree.', { exact: true }), id).toBeVisible();
  }
  await page.getByLabel('Example', { exact: true }).selectOption('crate');
  await expect(page.getByText('Views agree.', { exact: true })).toBeVisible();
  await page.getByRole('region', { name: 'Compatibility' }).screenshot({ path: `${dir}/views-agree.png` });
  // Shift the side frame down by half its height: the height pair warns, with the line list; Build stays on.
  await page.getByRole('region', { name: 'Side drawing' }).getByRole('heading').click();
  const h = Number(await page.getByLabel('Side frame h').inputValue());
  await page.getByLabel('Side frame y').fill(String(Math.round(h / 2)));
  const panel = page.getByRole('region', { name: 'Compatibility' });
  await expect(panel.getByTestId('compat-height')).toContainText('Warning');
  await expect(panel.getByText(/^Lines that differ \(row, counted from the top/)).toBeVisible();
  await expect(panel.getByText('Views agree.', { exact: true })).toHaveCount(0);
  await expect(build(page)).toBeEnabled();
  await panel.screenshot({ path: `${dir}/height-warning.png` });
});
test('compatibility panel: no shared volume builds empty and points to the warnings; top aspect shown once', async ({ page }) => {
  const dir = 'docs/kiro-workflows/image-input/task-11';
  const load = (label: string, rect: { x: number; y: number; w: number; h: number }) =>
    page.getByLabel(label, { exact: true }).setInputFiles({ name: label + '.png', mimeType: 'image/png', buffer: transparentRectPng(64, 64, rect) });
  await load('Front image', { x: 0, y: 8, w: 16, h: 48 });
  await load('Side image', { x: 20, y: 8, w: 24, h: 48 });
  await load('Top image', { x: 48, y: 20, w: 16, h: 24 });
  for (const v of ['Front', 'Side', 'Top']) {
    await page.getByRole('region', { name: v + ' drawing' }).getByRole('heading').click();
    await page.getByRole('button', { name: 'Use full image' }).click();
  }
  const panel = page.getByRole('region', { name: 'Compatibility' });
  await expect(panel.getByTestId('compat-width')).toContainText('Warning');
  await expect(build(page)).toBeEnabled();
  await build(page).click();
  await expect(page.getByText('The silhouettes have no shared volume. Adjust their frames.')).toBeVisible();
  await expect(panel.getByText(/^The drawings share no volume, so the model is empty\. See the warnings above\./)).toBeVisible();
  await panel.screenshot({ path: `${dir}/no-shared-volume.png` });
  // A top frame far from W : D gives the top-aspect warning once on the page.
  await page.getByRole('region', { name: 'Top drawing' }).getByRole('heading').click();
  await page.getByLabel('Top frame w').fill('20');
  await expect(page.getByText(/by \d+%\./)).toHaveCount(1);
  await expect(page.getByText(/The top view is stretched to fit\./)).toHaveCount(1);
});
test('frame drag moves the frame and Escape cancels it', async ({ page }) => {
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  const left = page.getByLabel('Front frame x', { exact: true }), top = page.getByLabel('Front frame y', { exact: true });
  const x0 = Number(await left.inputValue());
  const canvas = page.locator('canvas.mask-editor').first();
  const box = (await canvas.boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 40, cy + 30, { steps: 5 });
  expect(Number(await left.inputValue())).toBeGreaterThan(x0);
  await page.keyboard.press('Escape'); await page.mouse.up();
  expect(Number(await left.inputValue())).toBe(x0);
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 40, cy + 30, { steps: 5 }); await page.mouse.up();
  expect(Number(await left.inputValue())).toBeGreaterThan(x0);
  expect(Number(await top.inputValue())).toBeGreaterThanOrEqual(0);
});
test('Escape after an earlier drag does not revert later mask changes', async ({ page }) => {
  const base64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'black'; ctx.fillRect(4, 4, 56, 56);
    const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  });
  await page.getByLabel('Front image', { exact: true }).setInputFiles({ name: 'shape.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') });
  await expect(page.getByText('shape.png', { exact: true })).toBeVisible();
  const canvas = page.locator('canvas.mask-editor').first();
  const box = (await canvas.boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 6, cy + 4, { steps: 3 }); await page.mouse.up();
  await page.getByLabel('Invert').first().check();
  await canvas.scrollIntoViewIfNeeded();
  const fx = page.getByLabel('Front frame x', { exact: true }), x1 = await fx.inputValue();
  const box2 = (await canvas.boundingBox())!, cx2 = box2.x + box2.width / 2, cy2 = box2.y + box2.height / 2;
  await page.mouse.move(cx2, cy2); await page.mouse.down(); await page.mouse.move(cx2 + 6, cy2 + 4, { steps: 3 });
  await page.keyboard.press('Escape'); await page.mouse.up();
  await expect(page.getByLabel('Invert').first()).toBeChecked();
  await expect(fx).toHaveValue(x1);
});
test('inside count and share, almost-full warning, hatched band screenshots', async ({ page }) => {
  const dir = 'docs/kiro-workflows/image-input/task-16';
  await page.getByLabel('Front image', { exact: true }).setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: transparentRectPng(64, 64, { x: 0, y: 0, w: 63, h: 63 }) });
  await expect(page.getByText('big.png', { exact: true })).toBeVisible();
  await expect(page.getByTestId('inside-front')).toContainText(/^Inside: [\d,]+ of [\d,]+ pixels \(9\d\.\d% of the image\)\.$/);
  await expect(page.getByText('Almost the whole image is inside the silhouette. Try Invert or a different threshold.')).toBeVisible();
  await page.getByRole('region', { name: 'Front drawing' }).screenshot({ path: `${dir}/almost-full.png` });
  // Bands: a shifted side frame draws labelled hatched strips on the front and side canvases.
  await page.getByLabel('Example', { exact: true }).selectOption('crate');
  await expect(page.getByText('Views agree.', { exact: true })).toBeVisible();
  await page.getByRole('region', { name: 'Side drawing' }).getByRole('heading').click();
  const h = Number(await page.getByLabel('Side frame h').inputValue());
  await page.getByLabel('Side frame y').fill(String(Math.round(h / 2)));
  await expect(page.getByRole('region', { name: 'Compatibility' }).getByTestId('compat-height')).toContainText('Warning');
  await page.getByLabel('Front mask and blue alignment frame').screenshot({ path: `${dir}/bands-front.png` });
  await page.getByLabel('Side mask and blue alignment frame').screenshot({ path: `${dir}/bands-side.png` });
});
const jpegRect = (page: Page, rect: { x: number; y: number; w: number; h: number }) => page.evaluate(async (r) => {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'black'; ctx.fillRect(r.x, r.y, r.w, r.h);
  const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/jpeg', 1));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}, rect);
test('JPEGs in every slot build a mesh; upload, build and download send nothing', async ({ page, baseURL }) => {
  const after: { url: string; method: string; body: string | null }[] = [];
  page.on('request', (r) => after.push({ url: r.url(), method: r.method(), body: r.postData() }));
  const rects = { Front: { x: 12, y: 8, w: 40, h: 48 }, Side: { x: 20, y: 8, w: 24, h: 48 }, Top: { x: 12, y: 20, w: 40, h: 24 } };
  for (const [n, rect] of Object.entries(rects)) {
    const buffer = Buffer.from(await jpegRect(page, rect), 'base64');
    await page.getByLabel(`${n} image`, { exact: true }).setInputFiles({ name: `${n}.jpg`, mimeType: 'image/jpeg', buffer });
    await expect(page.getByText(`${n}.jpg`, { exact: true })).toBeVisible();
  }
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByText(/triangles/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download OBJ' }).click();
  expect((await download).suggestedFilename()).toMatch(/^solid-sketch-[a-z0-9-]+-\d+\.obj$/);
  // Only same-origin GETs for the app's own files (the worker script) and local blob URLs; no request carries a body.
  const sent = after.filter((r) => r.method !== 'GET' || r.body !== null || !(r.url.startsWith(baseURL!) || r.url.startsWith('blob:')));
  expect(sent).toEqual([]);
});
test('keyboard only: frame fields, Build and Download', async ({ page }) => {
  const voxels = async () => (await page.getByText(/^Occupied voxels:/).innerText()).replace(/\D/g, '');
  await page.getByLabel('Example', { exact: true }).focus();
  await page.getByLabel('Example', { exact: true }).selectOption('crate');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await build(page).focus();
  await page.keyboard.press('Enter');
  await expect(ready(page)).toBeVisible();
  const before = await voxels();
  // Type a new side frame top and height through the number fields, moving between them with Tab.
  await page.getByLabel('Side image', { exact: true }).focus(); // focus selects the Side view
  const y = page.getByLabel('Side frame y', { exact: true });
  const h0 = Number(await page.getByLabel('Side frame h', { exact: true }).inputValue());
  await y.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type(String(Math.round(h0 / 2)));
  await page.keyboard.press('Tab'); // to Side frame w
  await page.keyboard.press('Tab'); // to Side frame h
  await expect(page.getByLabel('Side frame h', { exact: true })).toBeFocused();
  await expect(y).toHaveValue(String(Math.round(h0 / 2)));
  await expect(page.getByRole('region', { name: 'Compatibility' }).getByTestId('compat-height')).toContainText('Warning');
  await build(page).focus();
  await page.keyboard.press('Enter');
  await expect(ready(page)).toBeVisible();
  expect(await voxels()).not.toBe(before);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download OBJ' }).focus();
  await page.keyboard.press('Enter');
  expect((await download).suggestedFilename()).toMatch(/^solid-sketch-[a-z0-9-]+-\d+\.obj$/);
});
test('an all-white image in Front keeps the editor visible and shows the empty silhouette message', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await page.getByLabel('Front image', { exact: true }).setInputFiles({ name: 'white.png', mimeType: 'image/png', buffer: whitePng(96, 96) });
  await expect(page.getByText('Empty silhouette in the front view. Change the threshold or press Invert.')).toBeVisible();
  await expect(build(page)).toBeVisible();
  await expect(page.getByLabel('Front image', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test('Smooth surface turns Smoothing off and keeps Rounded shapes; Blocks restores the earlier values (task 11, Q6)', async ({ page }) => {
  const rounded = page.getByRole('switch', { name: /Rounded shapes/ });
  const smoothing = page.getByLabel('Smoothing', { exact: true });
  await rounded.click();
  await smoothing.selectOption('8');
  await expect(rounded).toHaveText(/Rounded shapes: on/);
  await page.getByLabel('Surface', { exact: true }).selectOption('smooth');
  await expect(rounded).toBeEnabled();
  await expect(rounded).toHaveText(/Rounded shapes: on/);
  await expect(smoothing).toBeDisabled();
  await expect(smoothing).toHaveValue('0');
  await page.getByLabel('Surface', { exact: true }).selectOption('voxel');
  await expect(rounded).toHaveText(/Rounded shapes: on/);
  await expect(smoothing).toHaveValue('8');
});
for (const surface of ['smooth', 'voxel']) {
  test(`displayed dimensions match the downloaded OBJ bounds, ${surface} surface (task 12)`, async ({ page }) => {
    await page.getByLabel('Example', { exact: true }).selectOption('torso');
    await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
    await page.getByLabel('Surface', { exact: true }).selectOption(surface);
    await build(page).click();
    await expect(ready(page)).toBeVisible();
    const line = await page.getByText(/ vertices · .* triangles · Width/).innerText();
    const shown = [...line.matchAll(/(?:Width|height|depth) (\d+\.\d+)/g)].map((m) => Number(m[1]));
    expect(shown).toHaveLength(3);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download OBJ' }).click();
    const text = readFileSync((await (await download).path())!, 'utf8');
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const l of text.split('\n')) {
      if (!l.startsWith('v ')) continue;
      l.split(' ').slice(1).forEach((s, i) => { lo[i] = Math.min(lo[i]!, Number(s)); hi[i] = Math.max(hi[i]!, Number(s)); });
    }
    // Shown with 3 decimals (half-step 0.0005); the OBJ prints 6 decimals.
    expect(Math.abs(shown[0]! - (hi[0]! - lo[0]!))).toBeLessThanOrEqual(0.0006);
    expect(Math.abs(shown[1]! - (hi[1]! - lo[1]!))).toBeLessThanOrEqual(0.0006);
    expect(Math.abs(shown[2]! - (hi[2]! - lo[2]!))).toBeLessThanOrEqual(0.0006);
  });
}

async function objBounds(page: Page) {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download OBJ' }).click();
  const text = readFileSync((await (await download).path())!, 'utf8');
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const l of text.split('\n')) {
    if (!l.startsWith('v ')) continue;
    l.split(' ').slice(1).forEach((s, i) => { lo[i] = Math.min(lo[i]!, Number(s)); hi[i] = Math.max(hi[i]!, Number(s)); });
  }
  return { text, size: hi.map((h, i) => h - lo[i]!) };
}
const shownSize = async (page: Page) => {
  const line = await page.getByText(/ vertices · .* triangles · Width/).innerText();
  return [...line.matchAll(/(?:Width|height|depth) (\d+\.\d+)/g)].map((m) => Number(m[1]));
};
for (const example of ['torso', 'head', 'bottle']) {
  test(`rounded field path (Q6): ${example} defaults to 128, is labelled, local depth is an assumption, OBJ bounds match the preview`, async ({ page }) => {
    await page.getByLabel('Example', { exact: true }).selectOption(example);
    await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
    await page.getByLabel('Surface', { exact: true }).selectOption('smooth');
    await page.getByRole('switch', { name: /Rounded shapes/ }).click();
    await expect(page.getByLabel('Resolution', { exact: true })).toHaveValue('128');
    await expect(page.getByText(/Rounded field surface \(assumption\)/)).toBeVisible();
    const depth = page.getByRole('switch', { name: /Local depth/ });
    await expect(depth).toBeEnabled();
    await expect(depth).toHaveText(/Local depth: off/);
    await build(page).click();
    await expect(ready(page)).toBeVisible();
    await expect(page.getByTestId('result-label')).toHaveText('Rounded field (assumption)');
    await expect(page.getByText(/Assumed round section/)).toBeVisible();
    await expect(page.getByText(/Local depth \(assumption\)/)).toHaveCount(0);
    const shown = await shownSize(page);
    expect(shown).toHaveLength(3);
    const { text, size } = await objBounds(page);
    expect(text).toContain('rounded field');
    shown.forEach((v, i) => expect(Math.abs(v - size[i]!)).toBeLessThanOrEqual(0.0006));
    if (example === 'torso') {
      await depth.click();
      await expect(page.getByText('Inputs changed. The model below is the previous result. Build again before exporting.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Download OBJ' })).toBeDisabled();
      await expect(page.getByText(/Local depth \(assumption\): parts separated/)).toBeVisible();
      await build(page).click();
      await expect(ready(page)).toBeVisible();
      await expect(page.getByText(/Local depth \(assumption\): where parts/)).toBeVisible();
      const withDepth = await objBounds(page);
      expect(withDepth.text).toContain('local depth on');
      (await shownSize(page)).forEach((v, i) => expect(Math.abs(v - withDepth.size[i]!)).toBeLessThanOrEqual(0.0006));
    }
  });
}
test('rounded field path (Q6): the drawn front, side and top set builds with Fill enclosed outlines', async ({ page }) => {
  for (const [label, file] of [['Front', 'front-1.png'], ['Side', 'side-1.png'], ['Top', 'top-1.png']] as const) {
    await page.getByLabel(`${label} image`, { exact: true }).setInputFiles(`scratch/topfrontsideviewexampels/${file}`);
    await expect(page.getByText(file, { exact: true })).toBeVisible();
  }
  for (const label of ['Front', 'Side', 'Top']) {
    await page.getByRole('region', { name: `${label} drawing` }).getByRole('heading').click();
    await page.getByLabel('Fill enclosed outlines').check();
  }
  await page.getByLabel('Surface', { exact: true }).selectOption('smooth');
  await page.getByRole('switch', { name: /Rounded shapes/ }).click();
  await page.getByLabel('Resolution', { exact: true }).selectOption('96');
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  await expect(page.getByTestId('result-label')).toHaveText('Rounded field (assumption)');
  await page.getByLabel('Reconstructed model').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/kiro-workflows/reconstruction-quality/task-Q6/drawn-set-rounded-field.png' });
  const shown = await shownSize(page);
  const { size } = await objBounds(page);
  shown.forEach((v, i) => expect(Math.abs(v - size[i]!)).toBeLessThanOrEqual(0.0006));
});

const controls = (page: Page, view: string) => page.getByRole('region', { name: view + ' controls' });
test('Tab focus selects a drawing and the properties section follows (no click)', async ({ page }) => {
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await expect(controls(page, 'Front').getByRole('heading', { name: 'Front' })).toBeVisible();
  await page.getByLabel('Front image', { exact: true }).focus();
  for (let i = 0; i < 40 && !(await page.getByLabel('Side image', { exact: true }).evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(page.getByLabel('Side image', { exact: true })).toBeFocused();
  await expect(controls(page, 'Side').getByRole('heading', { name: 'Side' })).toBeVisible();
  await expect(controls(page, 'Front')).toHaveCount(0);
});
test('selecting a drawing keeps a built model current and shows only that view\'s controls', async ({ page }) => {
  const png = transparentRectPng(64, 64, { x: 12, y: 8, w: 40, h: 48 });
  for (const n of ['Front', 'Side', 'Top']) {
    await page.getByLabel(`${n} image`, { exact: true }).setInputFiles({ name: `${n}.png`, mimeType: 'image/png', buffer: png });
    await expect(page.getByText(`${n}.png`, { exact: true })).toBeVisible();
  }
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  const own = async (view: 'Front' | 'Side' | 'Top') => {
    await page.getByRole('region', { name: view + ' drawing' }).getByRole('heading').click();
    await expect(controls(page, view)).toHaveCount(1);
    for (const other of ['Front', 'Side', 'Top']) if (other !== view) await expect(controls(page, other)).toHaveCount(0);
    const c = controls(page, view);
    await expect(c.getByRole('group', { name: 'Side camera' })).toHaveCount(view === 'Side' ? 1 : 0);
    await expect(c.getByLabel('Mirror horizontally')).toHaveCount(view === 'Side' ? 0 : 1);
    await expect(c.getByRole('button', { name: 'Match height to front' })).toHaveCount(view === 'Side' ? 1 : 0);
    await expect(page.getByText(/Inputs changed/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Download OBJ' })).toBeEnabled();
  };
  await own('Side');
  await own('Top');
  await own('Front');
});
test('properties sections collapse with the keyboard, keep settings and show a warning count when closed', async ({ page }) => {
  await page.getByRole('switch', { name: /Two-view mode/ }).click();
  await expect(page.getByText(/Without a top view/)).toBeVisible();
  const toggle = page.locator('button.sec-toggle', { hasText: 'Build' });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText(/Without a top view/)).toBeHidden();
  await expect(toggle).toContainText('1 warning');
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('switch', { name: /Two-view mode: on/ })).toBeVisible();
});
test('at 1440 x 900 the page does not scroll and the viewport takes at least 40% of the width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await build(page).click();
  await expect(ready(page)).toBeVisible();
  const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollHeight, inner: innerHeight, view: document.querySelector('.viewport')!.getBoundingClientRect().width / innerWidth }));
  expect(m.scroll).toBeLessThanOrEqual(m.inner);
  expect(m.view).toBeGreaterThanOrEqual(0.4);
  for (const name of ['Build model', 'Download OBJ']) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport();
});
test('after a frame edit the status bar says the model is out of date, not ready', async ({ page }) => {
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  await build(page).click();
  const bar = page.locator('footer.statusbar');
  await expect(bar).toContainText('Model ready. Inspect it and export.');
  await page.getByLabel('Front frame x', { exact: true }).fill('3');
  await expect(page.getByRole('button', { name: 'Download OBJ' })).toBeDisabled();
  await expect(page.getByText('Inputs changed. The model below is the previous result. Build again before exporting.')).toBeVisible();
  await expect(bar).toContainText('Model out of date');
  await expect(bar).not.toContainText('Model ready');
  await build(page).click();
  await expect(bar).toContainText('Model ready. Inspect it and export.');
});
test('selecting a drawing opens its section and brings it into view in the properties panel', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel('Example', { exact: true }).selectOption('head');
  await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
  const toggle = page.locator('button.sec-toggle', { hasText: /^Side/ });
  await page.getByRole('region', { name: 'Side drawing' }).getByRole('heading').click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toBeInViewport();
});
