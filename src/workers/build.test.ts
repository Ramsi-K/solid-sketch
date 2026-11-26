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

