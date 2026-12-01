import {register} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const root='C:/Users/ramsi/OneDrive/Documents/Github Projects/solid-sketch';
const out=path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
register('data:text/javascript,'+encodeURIComponent(`
import {readFile} from 'node:fs/promises';import {stripTypeScriptTypes} from 'node:module';
export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!/\\.[a-z]+(?:\\?.*)?$/i.test(s))return n(s+'.ts',c);throw e;}}
export async function load(u,c,n){const url=new URL(u);if(url.pathname.endsWith('.ts')){let src=await readFile(url,'utf8');if(url.search==='?adaptive'){
src=src.replace('const b = (sr[1] - sr[0] + 1) / 2;','const baseB = (sr[1] - sr[0] + 1) / 2;').replace('const w = Math.abs((k - cz) / b) ** n;','');
src=src.replace('const frontRuns = runsOf(frontFlags);','const frontRuns = runsOf(frontFlags); const splitRow = frontRuns.filter((r,i)=>r && r[0]===i).length>1;');
src=src.replace('const a = (fr[1] - fr[0] + 1) / 2;','const a = (fr[1] - fr[0] + 1) / 2; const b = splitRow ? Math.min(baseB, a * (hull.size.W / nx) / (hull.size.D / nz)) : baseB; const w = Math.abs((k - cz) / b) ** n;');}
return {format:'module',source:stripTypeScriptTypes(src,{mode:'transform'}),shortCircuit:true};}return n(u,c);}`),import.meta.url);
const base='file:///'+root+'/';
const {masksFromData,insideFromData}=await import(base+'src/reconstruction/blenderData.ts');
const {validateViews}=await import(base+'src/reconstruction/views.ts');
const {tightFrame}=await import(base+'src/reconstruction/mask.ts');
const {reconstructHull}=await import(base+'src/reconstruction/hull.ts');
const {reconstructSection}=await import(base+'src/reconstruction/section.ts');
const {reconstructSection:adaptive}=await import(base+'src/reconstruction/section.ts?adaptive');
const {reconstructSmooth}=await import(base+'src/reconstruction/distance.ts');
const {buildMesh}=await import(base+'src/reconstruction/mesh.ts');
const {smoothMesh}=await import(base+'src/reconstruction/smooth.ts');
const N=64,dims={nx:N,ny:N,nz:N};
for(const name of ['torso','head','bottle','mug','crate','chair']){
 const data=JSON.parse(fs.readFileSync(path.join(root,'src/reconstruction/fixtures-data/blender-'+name+'.json')));
 const truthData=JSON.parse(fs.readFileSync(path.join(root,'src/reconstruction/fixtures-data/blender-'+name+'-truth.json')));
 const masks=masksFromData(data),views=validateViews({front:masks.front,side:{camera:'left',mask:masks.side},top:masks.top});
 const hull=reconstructHull(views,{dims}),rounded=reconstructSection(views,{dims,exponent:2}),local=adaptive(views,{dims,exponent:2}),distance=reconstructSmooth(views,{dims});
 for(const [label,occ] of [['hull',hull.occupancy],['rounded',rounded.occupancy],['adaptive',local.occupancy]]) fs.writeFileSync(path.join(out,name+'-'+label+'.bin'),occ);
 const ff=tightFrame(masks.front),sf=tightFrame(masks.side),px=2*data.window.half/masks.front.width;
 const x0=data.window.cx-data.window.half+ff.x*px,xw=ff.w*px,zTop=data.window.zCenter+data.window.half-ff.y*px,zh=ff.h*px,y0=data.window.cy-data.window.half+sf.x*px,yw=sf.w*px;
 const truth=new Uint8Array(N**3);
 for(let j=0;j<N;j++)for(let k=0;k<N;k++)for(let i=0;i<N;i++)truth[(j*N+k)*N+i]=Number(insideFromData(truthData,x0+(i+.5)*xw/N,y0+(N-1-k+.5)*yw/N,zTop-(N-1-j+.5)*zh/N));
 fs.writeFileSync(path.join(out,name+'-truth.bin'),truth);
 const distanceOcc=new Uint8Array(N**3),s=N+2;for(let j=0;j<N;j++)for(let k=0;k<N;k++)for(let i=0;i<N;i++)distanceOcc[(j*N+k)*N+i]=Number(distance.field[((k+1)*s+j+1)*s+i+1]<0);
 fs.writeFileSync(path.join(out,name+'-distance.bin'),distanceOcc);
 fs.writeFileSync(path.join(out,name+'-meta.json'),JSON.stringify({N,size:hull.size}));
 if(['torso','head'].includes(name)){
  const block=smoothMesh(buildMesh(rounded.occupancy,dims,rounded.size),8,rounded.size,N);
  for(const [label,m] of [['current-medium',block],['current-distance',distance.mesh]])fs.writeFileSync(path.join(out,name+'-'+label+'.json'),JSON.stringify({vertices:Array.from(m.positions),faces:Array.from(m.indices)}));
 }
 console.log(name+' exported');
}
