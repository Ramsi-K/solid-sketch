import { expect, it } from 'vitest';
import { build } from './build';
import { steppedMasks } from '../reconstruction/fixtures';
import { objText } from '../export/obj';
it('runs user-mask reconstruction through the same exact baseline and exports Y-up metadata',()=>{
 const masks=steppedMasks();
 const output=build({masks,frames:{},resolution:8,twoView:false,rounded:false,smoothing:0});
 expect(output.count).toBe(218);
 expect(output.views).toEqual(['front','side','top']);
 expect(objText(output.mesh,{height:1})).toContain('# Axes: +X right, +Y up');
});
it('rejects missing top unless two-view mode is explicit',()=>{
 const {front,side}=steppedMasks();
 const input={masks:{front,side},frames:{},resolution:8,twoView:false,rounded:false,smoothing:0};
 expect(()=>build(input)).toThrow();
 expect(build({...input,twoView:true}).count).toBe(248);
 expect(()=>build({...input,resolution:256})).toThrow();
});

it('builds the smooth distance surface on request and leaves the voxel path as it was',()=>{
 const masks=steppedMasks(),input={masks,frames:{},resolution:8,twoView:false,rounded:true,smoothing:3};
 const smooth=build({...input,surface:'smooth'});
 expect(smooth.views).toEqual(['front','side','top']);
 expect(smooth.mesh.triangleCount).toBeGreaterThan(0);
 expect(build({...input,rounded:false,smoothing:0}).count).toBe(218);
 expect(build({...input,rounded:false,smoothing:0,surface:'voxel'}).mesh.positions).toEqual(build({...input,rounded:false,smoothing:0}).mesh.positions);
 expect(()=>build({...input,surface:'smooth',resolution:256})).toThrow();
});
