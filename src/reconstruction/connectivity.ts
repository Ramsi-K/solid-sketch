/** Connected pieces of a boolean grid, using face-adjacent neighbours (4 in 2D, 6 in 3D). */

/** Sizes of the connected pieces, in the order their first cell appears. Index is (j * nz + k) * nx + i. */
export function componentSizes(data: ArrayLike<number>, nx: number, ny: number, nz: number): number[] {
  const seen = new Uint8Array(data.length);
  const sizes: number[] = [];
  for (let start = 0; start < data.length; start++) {
    if (!data[start] || seen[start]) continue;
    let n = 0;
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      n++;
      const i = c % nx;
      const k = Math.floor(c / nx) % nz;
      const j = Math.floor(c / (nx * nz));
      const visit = (ni: number, nj: number, nk: number) => {
        if (ni < 0 || nj < 0 || nk < 0 || ni >= nx || nj >= ny || nk >= nz) return;
        const t = (nj * nz + nk) * nx + ni;
        if (data[t] && !seen[t]) {
          seen[t] = 1;
          stack.push(t);
        }
      };
      visit(i + 1, j, k); visit(i - 1, j, k);
      visit(i, j + 1, k); visit(i, j - 1, k);
      visit(i, j, k + 1); visit(i, j, k - 1);
    }
    sizes.push(n);
  }
  return sizes;
}
