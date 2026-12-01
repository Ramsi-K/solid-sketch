import type { BuildOutput } from '../workers/build';
const NAMES: Record<string, string> = { front: 'Front', side: 'Side', top: 'Top' };
/** Names the combination that was actually built, from the displayed output only. */
export function resultLabel(output: BuildOutput): string {
  if (output.path === 'rounded-field') return 'Rounded field (assumption)' + (output.localDepth ? ', local depth' : '');
  if (output.path === 'smooth') return 'Smooth (distance)';
  const base = output.shape === 'rounded' ? 'Blocks, rounded shapes' : 'Blocks, strict hull';
  return base + (output.smoothing ? `, smoothing ${output.smoothing} passes` : '');
}
export function resultViews(output: BuildOutput): string {
  return 'Views used: ' + output.views.map((v) => NAMES[v] ?? v).join(', ');
}
