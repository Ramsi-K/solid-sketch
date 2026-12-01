/** File name for a downloaded OBJ: solid-sketch-<source>-<resolution>.obj. */
export function exportName(source: string | null, resolution: number): string {
  const id = (source ?? 'drawing').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'drawing';
  const res = Math.max(0, Math.trunc(Number.isFinite(resolution) ? resolution : 0));
  return `solid-sketch-${id}-${res}.obj`;
}
