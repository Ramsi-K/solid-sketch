import { describe, expect, it } from 'vitest';
import { EXAMPLES, loadExample, runExample, ROUNDED_TIP, TWO_VIEW_TIP } from './examples';
import { reconstructHull } from '../reconstruction/hull';
import { TWO_VIEW_WARNING } from '../reconstruction/hull';
import { validateViews } from '../reconstruction/views';
import { BLENDER_SHAPE_NAMES } from '../reconstruction/blenderData';
import { blenderMasks } from '../reconstruction/blenderFixtures';
import { masksEqual } from '../reconstruction/mask';

describe('built-in examples (R11, R12.1)', () => {
  it('lists the six Blender shapes, the steps and the cube', () => {
    expect(EXAMPLES.map((e) => e.id)).toEqual([...BLENDER_SHAPE_NAMES, 'steps', 'cube']);
    for (const e of EXAMPLES) expect(e.tip).toMatch(/^[A-Z][a-z]+: .+\.$/);
  });

  it('every example loads front, side and top masks and reconstructs with three views', async () => {
    for (const e of EXAMPLES) {
      const masks = await loadExample(e.id);
      expect(masks.front.width).toBeGreaterThan(0);
      expect(masks.top.width).toBeGreaterThan(0);
      const run = runExample(masks, { grid: e.grids[0]!, twoViewMode: false, rounded: false });
      expect(run.result.status).toBe('ok');
      expect(run.result.constraint).toBe('three-view');
      expect(run.result.warnings).not.toContain(TWO_VIEW_WARNING);
      expect(run.mesh.triangleCount).toBeGreaterThan(0);
    }
  }, 60_000);

  it('each Blender button loads its own shape: masks equal that shape\'s data file, and no two shapes share masks', async () => {
    const loaded = [];
    for (const name of BLENDER_SHAPE_NAMES) {
      const m = await loadExample(name);
      const expected = blenderMasks(name);
      expect(masksEqual(m.front, expected.front)).toBe(true);
      expect(masksEqual(m.side, expected.side)).toBe(true);
      expect(masksEqual(m.top, expected.top)).toBe(true);
      loaded.push(m);
    }
    for (let i = 0; i < loaded.length; i++)
      for (let j = i + 1; j < loaded.length; j++) expect(masksEqual(loaded[i]!.front, loaded[j]!.front)).toBe(false);
  }, 60_000);

  it('known voxel counts at the 64 grid with three views, one per shape', async () => {
    const expected = { head: 112022, torso: 118366, bottle: 154044, mug: 133032, crate: 262144, chair: 36416 };
    for (const name of BLENDER_SHAPE_NAMES) {
      const run = runExample(await loadExample(name), { grid: 64, twoViewMode: false, rounded: false });
      expect([name, run.result.count]).toEqual([name, expected[name]]);
    }
  }, 60_000);

  it('known counts: cube 512; steps 218 with three views and 248 in two-view mode', async () => {
    expect(runExample(await loadExample('cube'), { grid: 8, twoViewMode: false, rounded: false }).result.count).toBe(512);
    const steps = await loadExample('steps');
    expect(runExample(steps, { grid: 8, twoViewMode: false, rounded: false }).result.count).toBe(218);
    expect(runExample(steps, { grid: 8, twoViewMode: true, rounded: false }).result.count).toBe(248);
  });
});

describe('two-view mode and the Rounded shapes switch (R3.2, R5.4, R10)', () => {
  it('two-view mode uses front and side only and carries the warning', async () => {
    const run = runExample(await loadExample('head'), { grid: 64, twoViewMode: true, rounded: false });
    expect(run.result.viewsUsed).toEqual(['front', 'side']);
    expect(run.result.warnings[0]).toBe(TWO_VIEW_WARNING);
  });

  it('the switch off gives exactly the strict hull; on gives a labeled subset', async () => {
    const masks = await loadExample('torso');
    const off = runExample(masks, { grid: 64, twoViewMode: false, rounded: false });
    const views = validateViews({ front: masks.front, side: { camera: 'left', mask: masks.side }, top: masks.top });
    const hull = reconstructHull(views, { dims: { nx: 64, ny: 64, nz: 64 } });
    expect(Array.from(off.result.occupancy)).toEqual(Array.from(hull.occupancy));
    const on = runExample(masks, { grid: 64, twoViewMode: false, rounded: true });
    expect('assumption' in on.result && on.result.assumption).toBe('assumed round section');
    for (let i = 0; i < hull.occupancy.length; i++) expect(on.result.occupancy[i]! <= hull.occupancy[i]!).toBe(true);
    expect(on.result.count).toBeLessThan(hull.count);
  }, 30_000);

  it('the tooltips say what the switches do and warn about boxy objects', () => {
    expect(ROUNDED_TIP).toMatch(/^Rounded shapes: /);
    expect(ROUNDED_TIP).toMatch(/boxy/);
    expect(TWO_VIEW_TIP).toMatch(/^Two-view mode: /);
  });
});
