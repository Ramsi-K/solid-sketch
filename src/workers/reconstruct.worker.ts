import { build, validateBuildInput } from './build';
self.onmessage = (event: MessageEvent<unknown>) => {
  try {
    self.postMessage({ stage: 'Building volume and surface' });
    const output = build(validateBuildInput(event.data));
    self.postMessage({ output }, { transfer: [output.mesh.positions.buffer, output.mesh.indices.buffer] });
  } catch (e) { console.error(e); self.postMessage({ error: e instanceof Error ? e.message : 'Build failed.' }); }
};
