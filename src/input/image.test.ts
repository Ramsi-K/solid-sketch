import { describe, expect, it } from 'vitest';
import { defaultSettings, extractMask, imageSize, type Pixels } from './image';
const pixels = (rows: number[][]): Pixels => ({ width: rows.length, height: 1, data: new Uint8ClampedArray(rows.flat()) });
describe('drawing extraction',()=>{
 it('fills closed outlines but leaves border-connected background outside',()=>{
  const data=new Uint8ClampedArray(5*5*4);
  for(let y=0;y<5;y++)for(let x=0;x<5;x++)data.set([0,0,0,x>=1&&x<=3&&y>=1&&y<=3&&(x===1||x===3||y===1||y===3)?255:0],(y*5+x)*4);
  const p={width:5,height:5,data},s={mode:'alpha' as const,threshold:128,invert:false,mirror:false,fill:true};
  expect(extractMask(p,s).data[12]).toBe(1);expect(extractMask(p,s).data[0]).toBe(0);
  data[7*4+3]=0;expect(extractMask(p,s).data[12]).toBe(0);
 });
 it('uses meaningful transparency, not faint corner alpha',()=>{
  expect(defaultSettings(pixels([[255,255,255,254],[0,0,0,255]])).mode).toBe('background');
  expect(defaultSettings(pixels([[0,0,0,0],[0,0,0,255]])).mode).toBe('alpha');
 });
 it('keeps alpha silhouettes independent of RGB and mirrors them',()=>{
  const p=pixels([[255,255,255,255],[0,0,0,0],[0,0,0,128]]);
  expect([...extractMask(p,{mode:'alpha',threshold:128,invert:false,mirror:true}).data]).toEqual([1,0,1]);
 });
 it('extracts dark art against white corners and reverses foreground',()=>{
  const p=pixels([[255,255,255,255],[0,0,0,255],[255,255,255,255]]);
  const s={mode:'background' as const,threshold:128,invert:false,mirror:false};
  expect([...extractMask(p,s).data]).toEqual([0,1,0]);
  expect([...extractMask(p,{...s,invert:true}).data]).toEqual([1,0,1]);
 });
 it('rejects malformed and over-budget pixel data',()=>{
  expect(()=>extractMask({width:2049,height:2049,data:new Uint8ClampedArray()}, {mode:'alpha',threshold:128,invert:false,mirror:false})).toThrow();
 });
 it('sniffs PNG and JPEG dimensions, refuses truncated or unrelated data',()=>{
  const p=new Uint8Array(24);p.set([137,80,78,71,13,10,26,10]);p.set([73,72,68,82],12);
  const view=new DataView(p.buffer);view.setUint32(16,640);view.setUint32(20,480);
  expect(imageSize(p)).toEqual([640,480]);
  expect(imageSize(new Uint8Array([255,216,255,192,0,8,8,1,224,2,128,1]))).toEqual([640,480]);
  expect(()=>imageSize(new Uint8Array([255,216,255,192,0,8]))).toThrow();
  expect(()=>imageSize(new Uint8Array([71,73,70]))).toThrow();
 });
});

