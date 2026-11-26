import type { Mesh } from './mesh';
import type { Size } from './convention';
/** Bounded Taubin relaxation. Retains topology; does not promise preservation of every silhouette. */
export function smoothMesh(mesh: Mesh, passes: number, size: Size, resolution: number): Mesh {
  if (!Number.isInteger(passes) || passes < 0 || passes > 8) throw new Error('Invalid smoothing passes.');
  if (!passes) return mesh;
  // Compressed adjacency avoids hundreds of thousands of JS Sets at the mesh cap.
  const offsets = new Uint32Array(mesh.vertexCount + 1);
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = mesh.indices[t]!, b = mesh.indices[t + 1]!, c = mesh.indices[t + 2]!;
    offsets[a + 1] = offsets[a + 1]! + 2; offsets[b + 1] = offsets[b + 1]! + 2; offsets[c + 1] = offsets[c + 1]! + 2;
  }
  for (let i = 1; i < offsets.length; i++) offsets[i] = offsets[i]! + offsets[i - 1]!;
  const neighbors = new Uint32Array(mesh.indices.length * 2), cursor = offsets.slice();
  for (let t = 0; t < mesh.indices.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = mesh.indices[t + k]!;
    const at = cursor[a]!;
    neighbors[at] = mesh.indices[t + (k + 1) % 3]!;
    neighbors[at + 1] = mesh.indices[t + (k + 2) % 3]!;
    cursor[a] = at + 2;
  }
  let current = mesh.positions.slice();
  let next = new Float32Array(current.length);
  const limits = [size.W, size.H, size.D].map(v => 0.4 * v / resolution);
  for (let pass = 0; pass < passes; pass++) for (const factor of [0.5, -0.53]) {
    for (let i = 0; i < mesh.vertexCount; i++) for (let axis = 0; axis < 3; axis++) {
      const at = i * 3 + axis, start = offsets[i]!, end = offsets[i + 1]!;
      let total = 0;
      for (let j = start; j < end; j++) total += current[neighbors[j]! * 3 + axis]!;
      const value = end > start ? current[at]! + factor * (total / (end - start) - current[at]!) : current[at]!;
      const origin = mesh.positions[at]!, limit = limits[axis]!;
      next[at] = Math.max(origin - limit, Math.min(origin + limit, value));
    }
    [current, next] = [next, current];
  }
  return { ...mesh, positions: current };
}

