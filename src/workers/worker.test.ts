import { afterEach, expect, it, vi } from 'vitest';
import { build, type BuildInput } from './build';
import { steppedMasks } from '../reconstruction/fixtures';
import { LimitError } from '../reconstruction/limits';
import type { Mask } from '../reconstruction/mask';
const base = (): BuildInput => ({ masks: steppedMasks(), frames: {}, resolution: 8, twoView: false, rounded: false, smoothing: 0 });
const PATHS: Record<string, Partial<BuildInput>> = {
  'blocks strict': {},
  'blocks rounded + smoothing 3': { rounded: true, smoothing: 3 },
  smooth: { surface: 'smooth' },
  'rounded-field': { rounded: true, surface: 'smooth' },
  'rounded-field + local depth': { rounded: true, surface: 'smooth', localDepth: true },
};
const checker = (n: number, odd = 0): Mask => ({ width: n, height: n, data: Uint8Array.from({ length: n * n }, (_, p) => ((p % n) + Math.floor(p / n)) % 2 === odd ? 1 : 0) });
// Odd-parity checkerboards on all three views keep every voxel whose indices share a parity: 6,291,456 triangles at 128.
const FRONT = 1, SIDE = 1, TOP = 1;
const bytes = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetModules(); });
async function runWorker(input: BuildInput) {
  const posted: any[] = [];
  const self: any = { postMessage: (m: unknown) => { posted.push(structuredClone(m)); } };
  vi.stubGlobal('self', self);
  vi.resetModules();
  await import('./reconstruct.worker');
  self.onmessage({ data: input });
  return posted;
}
it('names the triangle limit and the requested number, says to lower the resolution, and the worker posts it as an error', async () => {
  const input: BuildInput = { masks: { front: checker(128, FRONT), side: checker(128, SIDE), top: checker(128, TOP) }, frames: {}, resolution: 128, twoView: false, rounded: false, smoothing: 0 };
  let err: unknown;
  try { build(input); } catch (e) { err = e; }
  expect(err).toBeInstanceOf(LimitError);
  const e = err as LimitError;
  expect(e.limit).toBe(1_200_000);
  expect(e.requested).toBeGreaterThan(e.limit);
  expect(e.message).toContain('1,200,000');
  expect(e.message).toContain(e.requested.toLocaleString('en-US'));
  expect(e.message).toMatch(/Lower the resolution/);
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  const posted = await runWorker(input);
  expect(posted[0]).toEqual({ stage: 'Building volume and surface' });
  expect(posted[1]).toEqual({ error: e.message });
  expect(spy).toHaveBeenCalledTimes(1);
}, 60000);
for (const [name, extra] of Object.entries(PATHS)) {
  it(`worker output matches build() byte for byte: ${name}`, async () => {
    const input = { ...base(), ...extra }, direct = build(input);
    const posted = await runWorker(input);
    expect(posted).toHaveLength(2);
    const out = posted[1].output as typeof direct;
    expect(bytes(out.mesh.positions).equals(bytes(direct.mesh.positions))).toBe(true);
    expect(bytes(out.mesh.indices).equals(bytes(direct.mesh.indices))).toBe(true);
    expect(out.mesh.triangleCount).toBe(direct.mesh.triangleCount);
    expect(out.count).toBe(direct.count);
    expect(out.path).toBe(direct.path);
    expect(out.views).toEqual(direct.views);
    expect(out.warnings).toEqual(direct.warnings);
    expect(out.notes).toEqual(direct.notes);
  });
  it(`is deterministic across repeated runs and key order: ${name}`, () => {
    const input = { ...base(), ...extra }, a = build(input);
    const b = build({ ...input }), m = input.masks;
    const reordered = build({ ...input, masks: { top: m.top, side: m.side, front: m.front }, frames: {} });
    for (const o of [b, reordered]) {
      expect(bytes(o.mesh.positions).equals(bytes(a.mesh.positions))).toBe(true);
      expect(bytes(o.mesh.indices).equals(bytes(a.mesh.indices))).toBe(true);
      expect(o.count).toBe(a.count);
    }
  });
}
it('frame key order does not change the bytes', () => {
  const m = steppedMasks(), fr = (w: number, h: number) => ({ x: 0, y: 0, w, h });
  const f1 = { front: fr(m.front.width, m.front.height), side: fr(m.side.width, m.side.height), top: fr(m.top.width, m.top.height) };
  const f2 = { top: f1.top, side: f1.side, front: f1.front };
  for (const extra of Object.values(PATHS)) {
    const a = build({ ...base(), ...extra, frames: f1 }), b = build({ ...base(), ...extra, masks: { top: m.top, front: m.front, side: m.side }, frames: f2 });
    expect(bytes(b.mesh.positions).equals(bytes(a.mesh.positions))).toBe(true);
    expect(bytes(b.mesh.indices).equals(bytes(a.mesh.indices))).toBe(true);
  }
});
