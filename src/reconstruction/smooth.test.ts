import { expect, it } from 'vitest';
import { buildMesh } from './mesh';
import { smoothMesh } from './smooth';
it('bounds displacement, preserves indices and never edits the source mesh',()=>{
 const size={W:1,H:2,D:3},raw=buildMesh(new Uint8Array([1]),{nx:1,ny:1,nz:1},size);
 const before=raw.positions.slice(), result=smoothMesh(raw,8,size,64);
 expect(raw.positions).toEqual(before);expect(result.indices).toBe(raw.indices);
 for(let i=0;i<before.length;i++){expect(Number.isFinite(result.positions[i])).toBe(true);expect(Math.abs(result.positions[i]!-before[i]!)).toBeLessThanOrEqual([1,2,3][i%3]!*.4/64+1e-6);}
 expect(smoothMesh(raw,0,size,64)).toBe(raw);
 expect(()=>smoothMesh(raw,99,size,64)).toThrow();
});

