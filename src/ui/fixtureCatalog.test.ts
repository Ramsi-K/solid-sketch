import { describe, expect, it } from 'vitest';
import { FIXTURES, loadFixture } from './fixtureCatalog';

describe('fixture catalog for the voxel page', () => {
  it('every fixture loads, reconstructs and reports its views', () => {
    for (const f of FIXTURES) {
      const loaded = loadFixture(f.id);
      expect(loaded.result.status).toBe('ok');
      expect(loaded.result.count).toBeGreaterThan(0);
      expect(loaded.masks.front.width).toBeGreaterThan(0);
    }
  });

  it('known counts: cube 512, steps 248 (two views) and 218 (three views)', () => {
    expect(loadFixture('cube').result.count).toBe(512);
    expect(loadFixture('stepped-2').result.count).toBe(248);
    expect(loadFixture('stepped-3').result.count).toBe(218);
  });

  it('the head keeps its wide-nose limitation visible; the other examples do not need one', () => {
    expect(loadFixture('head').limitation).toMatch(/nose is as wide as the head/);
    expect(loadFixture('cube').limitation).toBeUndefined();
  });

  it('the head uses front and side only, and is two-view with the ambiguity note', () => {
    const head = loadFixture('head');
    expect(head.result.viewsUsed).toEqual(['front', 'side']);
    expect(head.masks.top).toBeUndefined();
    expect(head.result.notes.length).toBe(1);
  });
});
