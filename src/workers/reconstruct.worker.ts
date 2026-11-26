import { build, type BuildInput } from './build';
self.onmessage = (event: MessageEvent<BuildInput>) => {
  try {
    self.postMessage({ stage: 'Building volume and surface' });
    const output = build(event.data);
    self.postMessage({ output }, { transfer: [output.mesh.positions.buffer, output.mesh.indices.buffer] });
  } catch (e) { self.postMessage({ error: e instanceof Error ? e.message : 'Build failed.' }); }
};

