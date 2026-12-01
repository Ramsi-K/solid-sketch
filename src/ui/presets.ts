export type PresetName = 'blocky' | 'rounded';
export interface PresetValues { surface: 'voxel' | 'smooth'; rounded: boolean; smoothing: number; resolution: number; localDepth: boolean; }
export const PRESETS: Record<PresetName, PresetValues> = {
  blocky: { surface: 'voxel', rounded: false, smoothing: 0, resolution: 64, localDepth: false },
  rounded: { surface: 'smooth', rounded: true, smoothing: 0, resolution: 128, localDepth: false },
};
