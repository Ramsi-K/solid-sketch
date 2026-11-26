/**
 * Minimal OBJ reader for tests and checks: `v x y z` and triangle `f a b c` lines (plain or with
 * `/vt/vn` suffixes, 1-based or negative indices). Written independently of the writer.
 */
export interface ParsedObj {
  readonly positions: number[];
  readonly faces: Array<[number, number, number]>;
  readonly comments: string[];
  readonly bounds: { min: [number, number, number]; max: [number, number, number] } | null;
}

export function parseObj(text: string): ParsedObj {
  const positions: number[] = [];
  const faces: Array<[number, number, number]> = [];
  const comments: string[] = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      comments.push(line);
      continue;
    }
    const [kind, ...rest] = line.split(/\s+/);
    if (kind === 'v') {
      const xyz = rest.slice(0, 3).map(Number);
      if (xyz.length !== 3 || xyz.some((n) => !Number.isFinite(n))) throw new Error(`bad vertex line: ${line}`);
      positions.push(...xyz);
      for (let c = 0; c < 3; c++) {
        min[c] = Math.min(min[c]!, xyz[c]!);
        max[c] = Math.max(max[c]!, xyz[c]!);
      }
    } else if (kind === 'f') {
      if (rest.length !== 3) throw new Error(`not a triangle: ${line}`);
      const n = positions.length / 3;
      const ids = rest.map((tok) => {
        const i = parseInt(tok.split('/')[0]!, 10);
        if (!Number.isInteger(i) || i === 0) throw new Error(`bad face index: ${line}`);
        return i > 0 ? i - 1 : n + i;
      });
      faces.push(ids as [number, number, number]);
    }
  }
  return { positions, faces, comments, bounds: positions.length ? { min, max } : null };
}
