import { expect, it } from 'vitest';
import { build, validateBuildInput } from './build';
import fc from 'fast-check';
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
it('runs the rounded field path only for smooth surface with rounded on, labelled, with local depth off by default',()=>{
 const masks=steppedMasks(),input={masks,frames:{},resolution:8,twoView:false,rounded:true,smoothing:3,surface:'smooth' as const};
 const field=build(input);
 expect(field.path).toBe('rounded-field');
 expect(field.notes.join(' ')).toContain('Assumed round section');
 expect(field.notes.join(' ')).not.toContain('Local depth');
 expect(field.mesh.triangleCount).toBeGreaterThan(0);
 expect(build({...input,localDepth:false}).mesh.positions).toEqual(field.mesh.positions);
 expect(build({...input,localDepth:true}).notes.join(' ')).toContain('Local depth (assumption)');
 expect(build({...input,rounded:false}).path).toBe('smooth');
 expect(build({...input,rounded:false,surface:'voxel'}).path).toBe('blocks');
 expect(build({...input,smoothing:0}).mesh.positions).toEqual(field.mesh.positions); // smoothing levels do not apply to the field path
});
const BAD = 'The build request was not valid.';
it('validates build requests: valid input passes through unchanged and malformed input throws a named error',()=>{
 const masks=steppedMasks(),input={masks,frames:{},resolution:8,twoView:false,rounded:false,smoothing:0};
 expect(validateBuildInput(input)).toBe(input);
 expect(build(validateBuildInput(input)).count).toBe(218);
 expect(build(validateBuildInput({...input,limits:{max:1}})).mesh.positions).toEqual(build(input).mesh.positions);
 const bad: unknown[] = [null,'x',undefined,[],{...input,masks:undefined},{...input,frames:null},{...input,masks:{front:{width:2,height:2,data:new Uint8Array(3)}}},{...input,masks:{front:null}},
  {...input,resolution:64.5},{...input,resolution:'64'},{...input,smoothing:1.5},{...input,rounded:'yes'},{...input,twoView:1},{...input,depth:-1},{...input,depth:0},{...input,depth:NaN},{...input,depth:'1'},{...input,surface:'x'}];
 for (const b of bad) expect(()=>validateBuildInput(b)).toThrow(BAD);
 expect(validateBuildInput({...input,depth:0.5,surface:'smooth'})).toBeTruthy();
});
it('property: random JSON either throws the named error or is a valid request',()=>{
 fc.assert(fc.property(fc.jsonValue(),(v)=>{
  try { const r=validateBuildInput(v); return typeof r.resolution==='number'&&typeof r.rounded==='boolean'; } catch(e){ return (e as Error).message===BAD; }
 }),{numRuns:300});
});
