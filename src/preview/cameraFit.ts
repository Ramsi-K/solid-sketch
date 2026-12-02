/** Camera distance that keeps the whole bounding box in view, with a margin. Pure maths, no Three.js. */
export interface BoxSize { readonly W: number; readonly H: number; readonly D: number }
type Vec = readonly [number, number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
/**
 * Distance from the origin along `dir` (a direction to the camera, Y up) at which all eight corners of the
 * box centred on the origin fit inside a perspective camera of vertical field of view `fovDeg` and `aspect`.
 * `margin` scales the visible extent (1.08 leaves 8% of space around the model).
 */
export function fitBoxDistance(size: BoxSize, dir: Vec, aspect: number, fovDeg = 35, margin = 1.08): number {
  const d = unit(dir), r = unit(cross([0, 1, 0], d)), u = cross(d, r);
  const tanV = Math.tan((fovDeg * Math.PI) / 360), tanH = tanV * Math.max(aspect, 0.01);
  let t = 0;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const c: Vec = [(sx * size.W) / 2, (sy * size.H) / 2, (sz * size.D) / 2];
    t = Math.max(t, dot(c, d) + (Math.abs(dot(c, r)) * margin) / tanH, dot(c, d) + (Math.abs(dot(c, u)) * margin) / tanV);
  }
  return Math.max(t, 1e-6);
}
