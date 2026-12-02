import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { fitBoxDistance } from './cameraFit';
const FOV = 35;
function inFrustum(size: { W: number; H: number; D: number }, dir: [number, number, number], aspect: number, t: number) {
  const n = Math.hypot(...dir), d = dir.map((v) => v / n) as [number, number, number];
  const r0 = [d[2], 0, -d[0]], rn = Math.hypot(...r0), r = r0.map((v) => v / rn);
  const u = [d[1] * r[2]! - d[2] * r[1]!, d[2] * r[0]! - d[0] * r[2]!, d[0] * r[1]! - d[1] * r[0]!];
  const tanV = Math.tan((FOV * Math.PI) / 360);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const c = [(sx * size.W) / 2, (sy * size.H) / 2, (sz * size.D) / 2];
    const dp = (a: number[]) => a[0]! * c[0]! + a[1]! * c[1]! + a[2]! * c[2]!;
    const depth = t - dp(d);
    if (depth <= 0) return false;
    if (Math.abs(dp(r)) / depth > tanV * aspect + 1e-9 || Math.abs(dp(u)) / depth > tanV + 1e-9) return false;
  }
  return true;
}
describe('fitBoxDistance', () => {
  it('keeps every box corner in view for any box, direction and aspect', () => {
    const dim = fc.double({ min: 0.05, max: 3, noNaN: true });
    const comp = fc.double({ min: -1, max: 1, noNaN: true });
    fc.assert(fc.property(dim, dim, dim, comp, comp, comp, fc.double({ min: 0.3, max: 3, noNaN: true }), (W, H, D, x, y, z, aspect) => {
      fc.pre(Math.hypot(x, y, z) > 0.1 && Math.hypot(x, z) > 0.01);
      return inFrustum({ W, H, D }, [x, y, z], aspect, fitBoxDistance({ W, H, D }, [x, y, z], aspect));
    }));
  });
  it('is closer than the old bounding-sphere fit for a tall box seen from the front', () => {
    const size = { W: 0.8, H: 1, D: 0.4 };
    const sphere = (Math.max(size.W, size.H, size.D) * 0.5 * Math.sqrt(3) * 1.1) / Math.sin((FOV * Math.PI) / 360);
    expect(fitBoxDistance(size, [0, 0, 1], 1.2)).toBeLessThan(sphere * 0.75);
  });
});
