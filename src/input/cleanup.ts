/** Largest speck size the control accepts (design section 5). */
export const MAX_SPECK_SIZE = 2000;
/**
 * Remove every four-connected inside region smaller than `size` pixels, in place.
 * If that would remove everything, the largest region stays (ties: first in scan order). `size <= 0` does nothing.
 */
export function removeSpecks(data: Uint8Array, width: number, height: number, size: number): void {
  if (!(size > 0)) return;
  const seen = new Uint8Array(data.length), stack = new Uint32Array(data.length);
  const regions: { start: number; area: number }[] = [];
  const members = new Uint32Array(data.length);
  let kept = 0, bestIndex = -1, offset = 0;
  const offsets: number[] = [];
  for (let s = 0; s < data.length; s++) {
    if (!data[s] || seen[s]) continue;
    let top = 0, area = 0;
    stack[top++] = s; seen[s] = 1;
    offsets.push(offset);
    while (top > 0) {
      const i = stack[--top]!, x = i % width;
      members[offset++] = i; area++;
      const go = (j: number) => { if (data[j] && !seen[j]) { seen[j] = 1; stack[top++] = j; } };
      if (x > 0) go(i - 1); if (x + 1 < width) go(i + 1);
      if (i >= width) go(i - width); if (i + width < data.length) go(i + width);
    }
    regions.push({ start: s, area });
    if (area >= size) kept++;
    if (bestIndex < 0 || area > regions[bestIndex]!.area) bestIndex = regions.length - 1;
  }
  offsets.push(offset);
  for (let r = 0; r < regions.length; r++) {
    if (regions[r]!.area >= size || (kept === 0 && r === bestIndex)) continue;
    for (let k = offsets[r]!; k < offsets[r + 1]!; k++) data[members[k]!] = 0;
  }
  void height;
}
