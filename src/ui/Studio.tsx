import {exportName} from './exportName';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MeshView, type CameraRequest, type ShadeMode } from '../preview/MeshView';
import { EXAMPLES, loadExample, type ExampleId } from './examples';
import { Icon } from './icons';
import { AxisLegend, CameraButtons, ShadeButtons, Switch } from './viewControls';
import { resultLabel, resultViews } from './resultLabel';
import { PRESETS, type PresetName, type PresetValues } from './presets';
import { createImportQueue } from './state/importQueue';
import { changeUpscale } from './state/upscale';
import { decodeImage, defaultSettings, extractMask, sourcePoint, workingPixels, type Pixels, type MaskSettings } from '../input/image';
import { SMALL_DRAWING_PX } from '../input/limits';
import { buildMask, maskStats } from '../input/pipeline';
import { tightFrame, type Mask } from '../reconstruction/mask';
import type { Frame, ViewName } from '../reconstruction/convention';
import { clampFrame, croppedShare, matchHeight, moveFrame, resizeFrame, setFrameSize, type Handle } from '../alignment/frames';
import { mirrorFrameForTurns } from '../alignment/mirror';
import { gridLines, pairedFraction, type Dimension } from '../alignment/grid';
import { linkedDimensions } from '../alignment/dimensions';
import { meshExtents } from '../reconstruction/bounds';
import { bandsForView, compareViews, PROFILE_LINES, type ViewBands, type ViewInput } from '../alignment/consistency';
import { CompatPanel } from './CompatPanel';
import { Section } from './Section';
import type { BuildInput, BuildOutput } from '../workers/build';
import { objParts, OBJ_MIME } from '../export/obj';
import { ROUNDED_DEFAULT_RESOLUTION } from '../reconstruction/roundField';

interface Slot { name: string; mask: Mask; frame: Frame; pixels?: Pixels; source?: Pixels; settings?: MaskSettings }
const NAMES: ViewName[] = ['front', 'side', 'top'];
const LABELS = { front: 'Front', side: 'Side', top: 'Top' };
const DIRECTIONS = { front: 'Facing you.', side: 'Seen from the character\u2019s left, face on the image left. Choose Right if the face points right.', top: 'Back at the top; front at the bottom.' };
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
// Measured in source-image pixels, so enlarging the image does not hide a coarse drawing.
function hasInside(mask:Mask){return mask.data.some(v=>v===1);}
function tightSmall(mask:Mask,source?:Pixels){let n=0;for(const v of mask.data)n+=v;if(!n)return 0;const t=tightFrame(mask),m=Math.round(Math.max(t.w,t.h)*(source?source.width/mask.width:1));return m<SMALL_DRAWING_PX?m:0;}
// Paired guide colours: the same colour marks the same physical position in both views that share a dimension.
const GUIDE: Record<Dimension, string[]> = { height: ['#dc2626','#ea580c','#ca8a04'], width: ['#16a34a','#0d9488','#0891b2'], depth: ['#7c3aed','#c026d3','#db2777'] };
const GRID_DIVISIONS = 4;
const guide = (dimension: Dimension, view: ViewName, index: number) => GUIDE[dimension][(dimension === 'depth' && view === 'top' ? Math.round(pairedFraction(dimension, view, index, GRID_DIVISIONS) * GRID_DIVISIONS) : index) - 1]!;
const HANDLE_AT: Record<Handle, readonly [number, number]> = { nw: [0, 0], ne: [1, 0], sw: [0, 1], se: [1, 1], n: [0.5, 0], s: [0.5, 1], w: [0, 0.5], e: [1, 0.5] };
const HANDLE_CURSOR: Record<Handle | 'move', string> = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize', move: 'move' };
interface Geo { ox: number; oy: number; scale: number }
interface Drag { handle: Handle | 'move'; startX: number; startY: number; start: Frame; geo: Geo; id: number }
function MaskCanvas({ slot, view, grid, bands, onPick, lockAspect, onFrame }: { slot: Slot; view: ViewName; grid: boolean; bands?: ViewBands[]; onPick?: (x: number, y: number) => void; lockAspect?: boolean; onFrame?: (f: Frame) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), geo = useRef<Geo>({ ox: 0, oy: 0, scale: 1 }), drag = useRef<Drag | null>(null), stop = useRef<() => void>(() => {});
  const [tick, setTick] = useState(0);
  useEffect(() => () => stop.current(), []);
  const picking = !!onPick, [cursor, setCursor] = useState({ x: Math.floor(slot.mask.width / 2), y: Math.floor(slot.mask.height / 2) });
  useEffect(() => { if (picking) ref.current!.focus(); }, [picking]);
  useEffect(() => {
    const canvas = ref.current!, ctx = canvas.getContext('2d')!;
    const { mask, frame } = slot;
    canvas.width = 280; canvas.height = 220;
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0,0,280,220);
    const left = Math.min(0,frame.x), top = Math.min(0,frame.y);
    const w = Math.max(mask.width,frame.x+frame.w)-left, h = Math.max(mask.height,frame.y+frame.h)-top;
    const fs = Math.min(260/w,200/h), { scale, ox, oy } = drag.current?.geo ?? { scale: fs, ox: 10-left*fs, oy: 10-top*fs };
    geo.current = { ox, oy, scale };
    const source = document.createElement('canvas'); source.width=mask.width;source.height=mask.height;
    const sc = source.getContext('2d')!, image = sc.createImageData(mask.width,mask.height);
    for(let i=0;i<mask.data.length;i++){ const v=mask.data[i]?30:255; image.data.set([v,v,v,255],i*4); }
    sc.putImageData(image,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(source,ox,oy,mask.width*scale,mask.height*scale);
    ctx.strokeStyle='#2563eb';ctx.lineWidth=2;ctx.strokeRect(ox+frame.x*scale,oy+frame.y*scale,frame.w*scale,frame.h*scale);
    if(grid){
      const g=gridLines(frame,GRID_DIVISIONS),colDim:Dimension=view==='side'?'depth':'width',rowDim:Dimension=view==='top'?'depth':'height';
      ctx.lineWidth=2;
      for(const c of g.cols){const x=ox+c.at*scale;ctx.strokeStyle=guide(colDim,view,c.index);
        ctx.beginPath();ctx.moveTo(x,oy+frame.y*scale);ctx.lineTo(x,oy+(frame.y+frame.h)*scale);ctx.stroke();}
      for(const r of g.rows){const y=oy+r.at*scale;ctx.strokeStyle=guide(rowDim,view,r.index);
        ctx.beginPath();ctx.moveTo(ox+frame.x*scale,y);ctx.lineTo(ox+(frame.x+frame.w)*scale,y);ctx.stroke();}
    }
    if(bands?.length){
      // Hatched strips along the frame edge at the lines where the views disagree (R10.3), each with a text label.
      const STRIP=16;
      bands.forEach((b,k)=>{
        const colour=GUIDE[b.dimension][0]!, n=PROFILE_LINES;
        ctx.save();ctx.beginPath();
        for(const a of b.lines){
          if(b.axis==='rows'){const lo=Math.floor(a*frame.h/n),hi=Math.max(Math.ceil((a+1)*frame.h/n),lo+1);ctx.rect(ox+frame.x*scale,oy+(frame.y+lo)*scale,STRIP,(hi-lo)*scale);}
          else{const lo=Math.floor(a*frame.w/n),hi=Math.max(Math.ceil((a+1)*frame.w/n),lo+1);ctx.rect(ox+(frame.x+lo)*scale,oy+frame.y*scale,(hi-lo)*scale,STRIP);}
        }
        ctx.fillStyle='rgba(255,255,255,0.7)';ctx.fill();ctx.clip();
        ctx.strokeStyle=colour;ctx.lineWidth=2;ctx.beginPath();
        const x0=ox+frame.x*scale,y0=oy+frame.y*scale,x1=x0+frame.w*scale,y1=y0+frame.h*scale;
        for(let d=-(y1-y0);d<x1-x0;d+=7){ctx.moveTo(x0+d,y1);ctx.lineTo(x0+d+(y1-y0),y0);}
        ctx.stroke();ctx.restore();
        ctx.font='bold 17px sans-serif';ctx.textBaseline='top';
        const ty=4+k*24,tw=ctx.measureText(b.label).width;
        ctx.fillStyle='#fff';ctx.fillRect(4,ty-2,tw+8,22);ctx.strokeStyle=colour;ctx.lineWidth=2;ctx.strokeRect(4,ty-2,tw+8,22);
        ctx.fillStyle='#111827';ctx.fillText(b.label,8,ty);
      });
    }
    if(!picking&&onFrame){ctx.fillStyle='#fff';ctx.strokeStyle='#2563eb';ctx.lineWidth=2;
      for(const [fx,fy] of Object.values(HANDLE_AT)){const x=ox+(frame.x+fx*frame.w)*scale,y=oy+(frame.y+fy*frame.h)*scale;ctx.fillRect(x-6,y-6,12,12);ctx.strokeRect(x-6,y-6,12,12);}}
    if(picking){const x=ox+(cursor.x+0.5)*scale,y=oy+(cursor.y+0.5)*scale;ctx.lineWidth=2;ctx.strokeStyle='#dc2626';ctx.beginPath();ctx.moveTo(x-14,y);ctx.lineTo(x+14,y);ctx.moveTo(x,y-14);ctx.lineTo(x,y+14);ctx.stroke();ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke();}
  },[slot,view,grid,bands,picking,cursor,tick,!!onFrame]);
  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = ref.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) * 280 / r.width, y: (e.clientY - r.top) * 220 / r.height }; };
  const hit = (cx: number, cy: number): Handle | 'move' | null => {
    const { ox, oy, scale } = geo.current, f = slot.frame;
    for (const [h, [fx, fy]] of Object.entries(HANDLE_AT) as [Handle, readonly [number, number]][]) if (Math.abs(cx - (ox + (f.x + fx * f.w) * scale)) <= 10 && Math.abs(cy - (oy + (f.y + fy * f.h) * scale)) <= 10) return h;
    const ix = (cx - ox) / scale, iy = (cy - oy) / scale;
    return ix >= f.x && ix < f.x + f.w && iy >= f.y && iy < f.y + f.h ? 'move' : null;
  };
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {}), keyListener = useRef((e: KeyboardEvent) => keyRef.current(e)).current;
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && drag.current) { e.preventDefault(); const start = drag.current.start; endDrag(); onFrame?.(start); } };
  function endDrag() { const d = drag.current; drag.current = null; stop.current = () => {}; document.removeEventListener('keydown', keyListener, true); setTick(t => t + 1); if (d && ref.current?.hasPointerCapture(d.id)) ref.current.releasePointerCapture(d.id); }
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onFrame || e.button !== 0 || drag.current) return;
    const p = toCanvas(e), handle = hit(p.x, p.y); if (!handle) return;
    e.preventDefault(); ref.current!.setPointerCapture(e.pointerId);
    drag.current = { handle, startX: p.x, startY: p.y, start: slot.frame, geo: { ...geo.current }, id: e.pointerId };
    stop.current = endDrag; keyRef.current = onKey; document.addEventListener('keydown', keyListener, true);
  };
  const moveDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toCanvas(e), d = drag.current;
    if (!d) { const h = hit(p.x, p.y); ref.current!.style.cursor = h ? HANDLE_CURSOR[h] : ''; return; }
    const dx = Math.round((p.x - d.startX) / d.geo.scale), dy = Math.round((p.y - d.startY) / d.geo.scale);
    onFrame!(d.handle === 'move' ? moveFrame(d.start, dx, dy, slot.mask) : resizeFrame(d.start, d.handle, dx, dy, !!lockAspect, slot.mask));
  };
  const cancel = () => { const d = drag.current; if (d) { endDrag(); onFrame?.(d.start); } };
  const pick = (e: React.MouseEvent<HTMLCanvasElement> | React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!onPick) return;
    const r = ref.current!.getBoundingClientRect(), g = geo.current;
    if ('clientX' in e) onPick(Math.floor(((e.clientX - r.left) * 280 / r.width - g.ox) / g.scale), Math.floor(((e.clientY - r.top) * 220 / r.height - g.oy) / g.scale));
    else if (e.key === 'Enter') onPick(cursor.x, cursor.y);
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      const d = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
      setCursor({ x: Math.max(0, Math.min(slot.mask.width - 1, cursor.x + dx)), y: Math.max(0, Math.min(slot.mask.height - 1, cursor.y + dy)) });
    }
  };
  return <canvas ref={ref} className={'mask-editor' + (onPick ? ' picking' : '')} aria-label={slot.name + ' mask and blue alignment frame'} {...(onPick ? { tabIndex: 0, title: 'Pick background: click, or use the arrow keys (Shift for 10) and Enter.', onClick: pick, onKeyDown: pick } : onFrame ? { title: 'Frame: drag the blue frame to move it, or a square handle to resize. Escape cancels.', style: { touchAction: 'none' }, onPointerDown: down, onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: cancel } : {})} />;
}
const hasAlpha = (p: Pixels) => { for (let i = 3; i < p.data.length; i += 4) if (p.data[i]! < 255) return true; return false; };
function NumberField({ label, value, onValid }: { label: string; value: number; onValid: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? String(value), ok = /^\d{1,3}$/.test(shown) && Number(shown) <= 255;
  return <label>Threshold number (0 to 255)<input aria-label={label} inputMode="numeric" title="Threshold number: type a value from 0 to 255." value={shown} aria-invalid={!ok} onBlur={()=>setText(null)}
    onChange={e=>{const t=e.target.value;setText(t);if(/^\d{1,3}$/.test(t)&&Number(t)<=255)onValid(Number(t));}}/>
    {!ok&&<span className="warn" role="alert"> Not valid. Use a whole number from 0 to 255. Kept {value}.</span>}</label>;
}
export function Studio() {
  const [slots,setSlots]=useState<Partial<Record<ViewName,Slot>>>({});
  const [errors,setErrors]=useState<Partial<Record<ViewName,string>>>({});
  const [pending,setPending]=useState<Partial<Record<ViewName,'waiting'|'loading'>>>({});
  const [dragOver,setDragOver]=useState<ViewName|null>(null), [notes,setNotes]=useState<Partial<Record<ViewName,string>>>({});
  const queue=useRef(createImportQueue<ViewName,File,Pixels>(decodeImage));
  const [exampleBusy,setExampleBusy]=useState(false), [picking,setPicking]=useState<ViewName|null>(null);
  const [resolution,setResolution]=useState(64), [twoView,setTwoView]=useState(false), [rounded,setRounded]=useState(false);
  const [surface,setSurface]=useState<'voxel'|'smooth'>('voxel'),[smoothing,setSmoothing]=useState(0),[depth,setDepth]=useState(''),[overlayGrid,setOverlayGrid]=useState(true);
  const [localDepth,setLocalDepth]=useState(false), [selected,setSelected]=useState<ViewName>('front'), [reveal,setReveal]=useState(0);
  const current={resolution,rounded,smoothing,surface,localDepth};
  const [revision,setRevision]=useState(0), [upscale,setUpscale]=useState(false), upscaleRef=useRef(false);
  const rev=useRef(0), tickets=useRef({front:0,side:0,top:0,example:0});
  const worker=useRef<Worker|null>(null);
  const [busy,setBusy]=useState(false), [note,setNote]=useState({text:'Load an example or add your drawings.',rev:0});
  const message=note.text, setMessage=(text:string)=>setNote({text,rev:rev.current});
  const [result,setResult]=useState<{output:BuildOutput;revision:number;description:string;source:string|null;resolution:number}|null>(null);
  const [exporting,setExporting]=useState(false), sourceId=useRef<string|null>(null);
  const [mode,setMode]=useState<ShadeMode>('solid');
  const [camera,setCamera]=useState<CameraRequest>({preset:'reset',nonce:0});
  const roundedField=surface==='smooth'&&rounded, fieldResolution=(current:number)=>current===8?8:ROUNDED_DEFAULT_RESOLUTION;
  const stale=!!result && result.revision!==revision;
  // One source of truth: while the shown model is older than the inputs, the status bar says so instead of a stale result message.
  const statusText=stale&&!busy&&note.rev<revision?'Model out of date. Build model to update it.':message;
  function invalidate() {
    rev.current++;setRevision(rev.current);
    if(worker.current){worker.current.terminate();worker.current=null;setBusy(false);setMessage('Inputs changed. Build to update the model.');}
  }
  useEffect(()=>()=>worker.current?.terminate(),[]);
  async function example(id:ExampleId) {
    const ticket=++tickets.current.example;
    for(const n of NAMES){tickets.current[n]++;queue.current.cancel(n);}
    invalidate();setExampleBusy(true);setErrors({});setPending({});
    try{
      const masks=await loadExample(id);
      if(ticket!==tickets.current.example)return;
      const next:Partial<Record<ViewName,Slot>>={};
      for(const n of NAMES)next[n]={name:id+' '+n,mask:masks[n],frame:tightFrame(masks[n])};
      sourceId.current=id;setSlots(next);setResolution(id==='cube'||id==='steps'?8:roundedField?ROUNDED_DEFAULT_RESOLUTION:64);setMessage('Example ready. Build model to preview.');
    }catch(e){if(ticket===tickets.current.example)setMessage(e instanceof Error?e.message:'Could not load example.');}
    finally{if(ticket===tickets.current.example)setExampleBusy(false);}
  }
  function upload(n:ViewName,file:File,note?:string) {
    tickets.current.example++;setExampleBusy(false);sourceId.current=null;
    const ticket=++tickets.current[n], same=()=>ticket===tickets.current[n];invalidate();setResolution(roundedField?ROUNDED_DEFAULT_RESOLUTION:64);
    setPending(p=>({...p,[n]:'waiting'}));setErrors(p=>({...p,[n]:undefined}));setNotes(p=>({...p,[n]:note}));
    queue.current.enqueue(n,file,{
      onStart:()=>{if(same())setPending(p=>({...p,[n]:'loading'}));},
      onDone:(_,source)=>{
        if(!same())return;
        const pixels=workingPixels(source,upscaleRef.current), settings=defaultSettings(pixels), mask=extractMask(pixels,settings), isEmpty=!hasInside(mask);
        // An empty mask has no tight frame; use the whole image so the mask controls stay usable.
        const frame=isEmpty?{x:0,y:0,w:mask.width,h:mask.height}:tightFrame(mask);
        setSlots(p=>({...p,[n]:{name:file.name,pixels,source,settings,mask,frame}}));setPending(p=>({...p,[n]:undefined}));
        if(isEmpty){setErrors(p=>({...p,[n]:'Empty silhouette in the '+LABELS[n].toLowerCase()+' view. Change the threshold or press Invert.'}));setMessage('Empty silhouette. Change the threshold or press Invert.');}
        else setMessage('Drawing loaded. Check its black silhouette and frame before building.');
      },
      onFail:(_,e)=>{if(!same())return;setPending(p=>({...p,[n]:undefined}));setErrors(p=>({...p,[n]:LABELS[n]+' view: '+(e instanceof Error?e.message:'Could not read image.')}));},
    });
  }
  function drop(n:ViewName,e:React.DragEvent){
    e.preventDefault();setDragOver(null);
    const files=e.dataTransfer.files;if(!files.length)return;
    upload(n,files[0]!,files.length>1?'Used the first file only.':undefined);
  }
  function settings(n:ViewName,patch:Partial<MaskSettings>) {
    const slot=slots[n];if(!slot?.pixels||!slot.settings)return;
    invalidate();
    const updated={...slot.settings,...patch},mask=extractMask(slot.pixels,updated);
    const reshaped=updated.flip!==slot.settings.flip||updated.turns!==slot.settings.turns;
    let alignedFrame:Frame;
    if(reshaped){try{alignedFrame=tightFrame(mask);}catch{alignedFrame={x:0,y:0,w:mask.width,h:mask.height};}}
    else alignedFrame=clampFrame(updated.mirror !== slot.settings.mirror ? mirrorFrameForTurns(slot.frame,mask.width,mask.height,updated.turns??0) : slot.frame,mask);
    setSlots(p=>({...p,[n]:{...slot,settings:updated,mask,frame:alignedFrame}}));
    setErrors(p=>({...p,[n]:buildMask(slot.pixels!,updated).status==='empty'?'Empty silhouette in the '+LABELS[n].toLowerCase()+' view. Change the threshold or press Invert.':undefined}));
  }
  function pickBackground(n:ViewName,x:number,y:number) {
    const slot=slots[n];if(!slot?.pixels||!slot.settings)return;
    const px=slot.pixels,m=slot.mask;
    setPicking(null);if(x<0||x>=m.width||y<0||y>=m.height)return;
    const [sx,sy]=sourcePoint(px.width,px.height,slot.settings,x,y);
    const i=(sy*px.width+sx)*4,a=px.data[i+3]!/255,c=[0,1,2].map(k=>px.data[i+k]!*a+255*(1-a)) as [number,number,number];
    settings(n,{background:c});
  }
  function select(n:ViewName,click=false){if(n!==selected||click)setReveal(r=>r+1);if(n===selected)return;setSelected(n);if(picking&&picking!==n)setPicking(null);}
  function clearSlot(n:ViewName){
    tickets.current[n]++;queue.current.cancel(n);invalidate();
    if(picking===n)setPicking(null);
    setSlots(p=>{const q={...p};delete q[n];return q;});
    setPending(p=>({...p,[n]:undefined}));setErrors(p=>({...p,[n]:undefined}));setNotes(p=>({...p,[n]:undefined}));
    setMessage(LABELS[n]+' view cleared.');
  }
  function swapViews(){
    if(pending.front||pending.side)return;
    tickets.current.front++;tickets.current.side++;invalidate();setPicking(null);
    setSlots(p=>{const q={...p};if(p.side)q.front=p.side;else delete q.front;if(p.front)q.side=p.front;else delete q.side;return q;});
    setErrors(p=>({...p,front:p.side?.replace('Side view','Front view'),side:p.front?.replace('Front view','Side view')}));
    setNotes(p=>({...p,front:p.side,side:p.front}));
    setMessage('Front and side drawings swapped.');
  }
  function toggleUpscale(value:boolean){
    const next=changeUpscale(upscaleRef.current,value,rev.current);
    if(next.revision===rev.current)return;
    invalidate();upscaleRef.current=next.upscale;setUpscale(next.upscale);
    setSlots(p=>{const q={...p};for(const n of NAMES){
      const slot=p[n];if(!slot?.source||!slot.settings)continue;
      const pixels=workingPixels(slot.source,next.upscale),k=pixels.width/slot.pixels!.width,mask=extractMask(pixels,slot.settings);
      const f=slot.frame,scaled={x:Math.round(f.x*k),y:Math.round(f.y*k),w:Math.max(1,Math.round(f.w*k)),h:Math.max(1,Math.round(f.h*k))};
      q[n]={...slot,pixels,mask,frame:clampFrame(scaled,mask)};
    }return q;});
    setMessage(next.upscale?'Upscale on: masks rebuilt from enlarged images. Build to update the model.':'Upscale off: masks rebuilt at the original image size. Build to update the model.');
  }
  const [lockAspect,setLockAspect]=useState<Partial<Record<ViewName,boolean>>>({});
  function frame(n:ViewName,patch:Partial<Frame>) {
    const slot=slots[n];if(!slot)return;
    invalidate();setSlots(p=>({...p,[n]:{...slot,frame:clampFrame({...slot.frame,...patch},slot.mask)}}));
  }
  const bandsByView=useMemo(()=>{
    const { front, side, top }=slots;
    const empty:Partial<Record<ViewName,ViewBands[]>>={};
    if(!front||!side||[front,side,top].some(v=>v&&!hasInside(v.mask)))return empty;
    const views:ViewInput[]=[{view:'front',mask:front.mask,frame:front.frame},{view:'side',mask:side.mask,frame:side.frame}];
    if(top&&!twoView)views.push({view:'top',mask:top.mask,frame:top.frame});
    const report=compareViews(views);
    return {front:bandsForView(report,'front'),side:bandsForView(report,'side'),top:bandsForView(report,'top')};
  },[slots,twoView]);
  const depthValid=depth==='' || (/^(\d+\.?\d*|\.\d+)$/.test(depth)&&Number(depth)>0&&Number(depth)<=100);
  const dims=slots.front&&slots.side?linkedDimensions({front:slots.front.frame,side:slots.side.frame,...(slots.top&&!twoView?{top:slots.top.frame}:{})},1,depth!==''&&depthValid?Number(depth):undefined):null;
  const required=twoView?NAMES.slice(0,2):NAMES;
  const loading=exampleBusy||required.some(n=>pending[n]);
  const missing=required.filter(n=>!slots[n]);
  const ready=!loading&&!missing.length&&!required.some(n=>errors[n])&&depthValid;
  function start(o?:PresetValues) {
    if(!ready)return;
    worker.current?.terminate();
    const {resolution,rounded,smoothing,surface,localDepth}=o??current, roundedField=surface==='smooth'&&rounded;
    const version=rev.current;
    setBusy(true);setMessage('Starting build…');
    const input:BuildInput={masks:{},frames:{},resolution,twoView,rounded,smoothing,surface,localDepth:roundedField&&localDepth,...(depth!==''?{depth:Number(depth)}:{})};
    for(const n of required){input.masks[n]=slots[n]!.mask;input.frames[n]=slots[n]!.frame;}
    const source=sourceId.current, builtResolution=resolution;
    const description=(roundedField?'assumed rounded field surface (marching cubes, smoothing radius 0.016, local depth '+(localDepth?'on':'off')+')':surface==='smooth'?'smooth distance surface (approximation)':(rounded?'assumed round section':'strict hull')+', smoothing '+smoothing+' passes')+', '+required.join(' + ');
    let w:Worker;
    try{w=new Worker(new URL('../workers/reconstruct.worker.ts',import.meta.url),{type:'module'});}
    catch{setBusy(false);setMessage('Cannot start the background worker. Reload and try again.');return;}
    worker.current=w;
    const fail=(text:string)=>{if(worker.current!==w)return;w.terminate();worker.current=null;setBusy(false);setMessage(text);};
    w.onerror=(e)=>{console.error(e);fail('Build failed. Try a lower resolution.');};
    w.onmessage=(event:MessageEvent<{stage?:string;error?:string;output?:BuildOutput}>)=>{
      if(worker.current!==w||version!==rev.current)return;
      if(event.data.error){fail(event.data.error);return;}
      if(event.data.stage)setMessage(event.data.stage);
      if(event.data.output){setResult({output:event.data.output,revision:version,description,source,resolution:builtResolution});setCamera(c=>({preset:'reset',nonce:c.nonce+1}));fail(event.data.output.count?'Model ready. Inspect it and export.':'The silhouettes have no shared volume. Adjust their frames.');}
    };
    w.postMessage(input);
  }
  function applyPreset(name:PresetName) {
    const p=PRESETS[name];
    invalidate();
    setSurface(p.surface);setRounded(p.rounded);setSmoothing(p.smoothing);setResolution(p.resolution);setLocalDepth(p.localDepth);
    if(ready)start(p);else setMessage('Preset set. Add the missing drawings, then Build.');
  }
  async function exportObj() {
    if(!result||stale||busy||exporting||!result.output.mesh.triangleCount)return;
    const shown=result;
    setExporting(true);setMessage('Preparing the file…');
    await new Promise<void>(r=>setTimeout(r,0));
    try{const parts=objParts(shown.output.mesh,{height:shown.output.size.H,source:shown.description});download(new Blob(parts,{type:OBJ_MIME}),exportName(shown.source,shown.resolution));setMessage('OBJ downloaded. In Blender import with Forward -Z, Up Y.');}
    catch(e){console.error(e);setMessage('Export failed. '+(e instanceof Error?e.message:String(e)));}
    finally{setExporting(false);}
  }
  const selectedView=(n:ViewName)=>{
    const slot=slots[n];
    return <>
      {!slot?<p className="note">{pending[n]?'Reading the '+LABELS[n].toLowerCase()+' drawing…':'Add the '+LABELS[n].toLowerCase()+' drawing to use its mask and frame controls.'}</p>:<>
        {slots[n]!.settings&&<div className="mask-controls">
          <p className="note">For best results, remove the background first.</p>
          <label>Mask from <select aria-label={LABELS[n]+' mask mode'} value={slots[n]!.settings!.mode} onChange={e=>settings(n,{mode:e.target.value as MaskSettings['mode']})}><option value="alpha" disabled={!hasAlpha(slots[n]!.pixels!)}>Transparency</option><option value="background">Difference from corner background</option></select></label>
          {!hasAlpha(slots[n]!.pixels!)&&<p className="note">This image has no transparency, so Transparency is off.</p>}
          <label>Threshold <input aria-label={LABELS[n]+' threshold'} type="range" min="0" max="255" title="Threshold: how different a pixel must be to count as the drawing." value={slots[n]!.settings!.threshold} onChange={e=>settings(n,{threshold:Number(e.target.value)})}/></label>
          <NumberField label={LABELS[n]+' threshold value'} value={slots[n]!.settings!.threshold} onValid={v=>settings(n,{threshold:v})}/>
          {slots[n]!.settings!.mode==='background'&&<div className="row"><button className={'btn'+(picking===n?' on':'')} title="Pick background: click the drawing to choose the background colour." aria-pressed={picking===n} onClick={()=>setPicking(picking===n?null:n)}>Pick background</button>
            <button className="btn" title="Auto background: use the colour from the image corners." disabled={!slots[n]!.settings!.background} onClick={()=>settings(n,{background:undefined})}>Auto background</button></div>}
          {picking===n&&<p className="note" role="status">Click the background colour in the picture above, or use the arrow keys (Shift moves 10 pixels) and press Enter. The picture has focus.</p>}
          <label><input type="checkbox" title="Invert: swap inside and outside." checked={slots[n]!.settings!.invert} onChange={e=>settings(n,{invert:e.target.checked})}/> Invert</label>
          {n==='side'?<fieldset><legend>Side camera</legend><label><input type="radio" name="side-camera" title="Left: the face points to the left of the image." checked={!slots[n]!.settings!.mirror} onChange={()=>settings(n,{mirror:false})}/> Left (face points left)</label>
            <label><input type="radio" name="side-camera" title="Right: the face points to the right of the image; the picture is mirrored." checked={slots[n]!.settings!.mirror} onChange={()=>settings(n,{mirror:true})}/> Right (face points right)</label></fieldset>
          :<label><input type="checkbox" checked={slots[n]!.settings!.mirror} onChange={e=>settings(n,{mirror:e.target.checked})}/> Mirror horizontally</label>}
          <div className="row"><button className="btn" title="Flip vertically: turn this drawing upside down. The frame resets." aria-pressed={!!slots[n]!.settings!.flip} onClick={()=>settings(n,{flip:!slots[n]!.settings!.flip})}>Flip vertically</button>
            <button className="btn" title="Rotate 90°: turn this drawing a quarter turn clockwise. The frame resets." onClick={()=>settings(n,{turns:((slots[n]!.settings!.turns??0)+1)%4})}>Rotate 90°</button></div>
          <label><input type="checkbox" checked={!!slots[n]!.settings!.fill} onChange={e=>settings(n,{fill:e.target.checked})}/> Fill enclosed outlines</label>
          <label>Speck removal: {slots[n]!.settings!.speckSize??0} px <input aria-label={LABELS[n]+' speck size'} type="range" min="0" max="2000" title="Speck removal: delete drawn regions smaller than this many pixels." value={slots[n]!.settings!.speckSize??0} onChange={e=>settings(n,{speckSize:Number(e.target.value)})}/></label>
          <button className="btn" title="Reset mask: restore this view's mask settings to the defaults." onClick={()=>{setPicking(null);settings(n,{...defaultSettings(slots[n]!.pixels!),background:undefined,fill:undefined,speckSize:undefined,flip:undefined,turns:undefined});}}>Reset mask</button>
          {(()=>{const st=maskStats(slots[n]!.mask);return <><p className="note" data-testid={'inside-'+n}>Inside: {st.inside.toLocaleString('en-US')} of {st.total.toLocaleString('en-US')} pixels ({(st.share*100).toFixed(1)}% of the image).</p>{st.almostFull&&<p className="warn" role="status">Almost the whole image is inside the silhouette. Try Invert or a different threshold.</p>}</>;})()}
          {tightSmall(slots[n]!.mask,slots[n]!.source)>0&&<p className="warn" role="status">Small drawing: the silhouette is {tightSmall(slots[n]!.mask,slots[n]!.source)} pixels at its longest, so the result will be coarse.</p>}
          {slots[n]!.settings!.fill&&<p className="note">Fills enclosed areas, including intentional holes. Close open outlines in your drawing first.</p>}
        </div>}
        <fieldset><legend>Alignment frame (pixels)</legend><div className="frame-fields">{(['x','y','w','h'] as const).map(key=><label key={key}>{({x:'Left',y:'Top',w:'Width',h:'Height'})[key]}<input aria-label={LABELS[n]+' frame '+key} type="number" min={key==='w'||key==='h'?1:-8192} max="8192" value={slots[n]!.frame[key]} onChange={e=>{const value=Number(e.target.value);if(Number.isInteger(value)&&Math.abs(value)<=8192&&(!(key==='w'||key==='h')||value>=1))frame(n,key==='w'||key==='h'?setFrameSize(slots[n]!.frame,key,value,!!lockAspect[n]):{[key]:value});}}/></label>)}</div>
        <label><input type="checkbox" title="Lock aspect: keep the frame's shape when you resize it." checked={!!lockAspect[n]} onChange={e=>setLockAspect(p=>({...p,[n]:e.target.checked}))}/> Lock aspect ratio</label>
        {n==='side'&&<button className="btn" title="Match height: set the side frame so the drawing's top and bottom sit where the front's do." disabled={!slots.front} onClick={()=>frame('side',matchHeight(slots.front!.mask,slots.front!.frame,slots.side!.mask,slots.side!.frame))}>Match height to front</button>}
        <button className="btn" onClick={()=>{try{frame(n,tightFrame(slots[n]!.mask));}catch{setMessage('Cannot fit an empty mask.');}}}>Fit silhouette</button>
        <button className="btn" onClick={()=>frame(n,{x:0,y:0,w:slots[n]!.mask.width,h:slots[n]!.mask.height})}>Use full image</button></fieldset>
      </>}
    </>;
  };
  return <main className="studio">
    <header className="topbar"><h1>Solid Sketch</h1>
    <section className="topbar-tools" aria-label="Examples"><label><Icon name="example"/>Start with an example <select aria-label="Example" defaultValue="" disabled={exampleBusy} onChange={e=>{if(e.target.value)void example(e.target.value as ExampleId);e.target.value='';}}>
      <option value="">Choose an example…</option>{EXAMPLES.map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></label>
      <span className="row"><button type="button" className="btn" title="Angular: set Blocks, strict hull, no smoothing, 64³ and build." onClick={()=>applyPreset('blocky')}><Icon name="angular"/>Angular</button> <button type="button" className="btn" title="Rounded: set Smooth with Rounded shapes, no local depth, 128³ and build." onClick={()=>applyPreset('rounded')}><Icon name="rounded"/>Rounded</button></span></section>
    <section className="topbar-actions" aria-label="Build and export"><button className="btn primary" disabled={!ready||busy} onClick={()=>start()}><Icon name="build"/>Build model</button>
      {busy&&<button className="btn" onClick={()=>{worker.current?.terminate();worker.current=null;setBusy(false);setMessage('Build cancelled. Previous result retained.');}}><Icon name="cancel"/>Cancel build</button>}
      <button className="btn" disabled={!result||stale||busy||exporting||!result.output.mesh.triangleCount} onClick={exportObj}><Icon name="download"/>Download OBJ</button></section></header>
    <div className="toolrow" role="group" aria-label="Drawing tools"><p className="tagline" title="Your drawings, shaped into a 3D base you can finish in Blender. Everything is processed in your browser. No account or AI conversion.">Runs in your browser. No account or AI.</p><button className="btn" title="Swap views: exchange the front and side drawings." disabled={!!(pending.front||pending.side)||(!slots.front&&!slots.side)} onClick={swapViews}><Icon name="swap"/>Swap front and side</button><Switch label="Overlay grid" tip="Overlay grid: show matching guide lines on each frame." on={overlayGrid} onChange={setOverlayGrid}/><Switch label="Upscale" tip="Upscale: enlarge small images before masking so slanted edges are not stepped. Turn off for pixel art." on={upscale} onChange={toggleUpscale}/>{import.meta.env.MODE!=='itch'&&<a className="btn link-btn" href="compare.html"><Icon name="compare"/>Open the reconstruction comparison</a>}</div>
    <div className="stale-strip">{stale&&<p className="warn">Inputs changed. The model below is the previous result. Build again before exporting.</p>}</div>
    <div className="workspace">
    <section className="drawings" aria-label="Drawings">
    <h2>Add and align your views</h2>
    <div className="input-grid">{NAMES.map(n=><section className={'side input-slot'+(selected===n?' selected':'')} key={n} aria-label={LABELS[n]+' drawing'} onClick={()=>select(n,true)} onFocus={()=>select(n)} onDragOver={e=>{e.preventDefault();setDragOver(n);}} onDragLeave={()=>setDragOver(d=>d===n?null:d)} onDrop={e=>drop(n,e)} style={dragOver===n?{outline:'4px dashed #1f5fbf'}:undefined}>
      <header className="slot-head"><h3 title={DIRECTIONS[n]}>{LABELS[n]}{n==='top'&&twoView?' (not used)':''}</h3>{selected===n&&<span className="sel-tag">Selected</span>}
        <label className="btn file-btn icon-only" title="Choose PNG or JPEG: pick a drawing file."><Icon name="open"/><input aria-label={LABELS[n]+' image'} type="file" accept="image/png,image/jpeg" onChange={e=>{const f=e.target.files?.[0];if(f)upload(n,f);e.target.value='';}}/></label>
        {slots[n]&&<button className="btn icon-only" aria-label={'Clear '+LABELS[n].toLowerCase()} title={'Clear '+LABELS[n].toLowerCase()+': remove this drawing.'} onClick={()=>clearSlot(n)}><Icon name="clear"/></button>}</header>
      <div className={'slot-body'+(slots[n]?' has-mask':'')}>
      {slots[n]&&<><p className="filename" title={slots[n]!.name}>{slots[n]!.name}</p>{n==='side'&&slots[n]!.settings?.mirror&&<p className="note">Shown mirrored so the face points left.</p>}<MaskCanvas slot={slots[n]!} view={n} grid={overlayGrid} bands={bandsByView[n]} onPick={picking===n?(x,y)=>pickBackground(n,x,y):undefined} lockAspect={lockAspect[n]} onFrame={f=>frame(n,f)}/></>}
      {!slots[n]&&<p>{DIRECTIONS[n]}</p>}
      {n==='top'&&twoView&&<p className="note">Not used in two-view mode. Kept if you add one.</p>}
      {!slots[n]&&!pending[n]&&required.includes(n)&&<p className="warn" role="status">{LABELS[n]} view missing.{n==='top'?' Add it, or turn on two-view mode.':''}</p>}
      {(!slots[n]||dragOver===n)&&<p className="drop-hint">{dragOver===n?'Drop to use as the '+LABELS[n].toLowerCase()+' view':'Or drop a PNG or JPEG here.'}</p>}
      {notes[n]&&<p role="status">{notes[n]}</p>}
      {pending[n]&&<p role="status">{pending[n]==='waiting'?'Waiting for an earlier image…':'Reading the image…'}</p>}
      {errors[n]&&<p className="warn" role="alert">{errors[n]}</p>}
      {slots[n]&&<>
        {(()=>{const share=croppedShare(slots[n]!.mask,slots[n]!.frame);return share>=1?<p className="warn" role="status">Frame contains nothing: this view adds no volume and the build will be empty.</p>:share>0?<p className="warn" role="status">Part of the silhouette is outside the frame ({Math.round(share*100)}%).</p>:null;})()}
      </>}</div>
    </section>)}</div>
    {!NAMES.some(n=>slots[n])&&<p>Use the same pose and physical height. Black pixels form the object. The blue frame maps each drawing to the reconstruction volume.</p>}
    </section>
    <section className="viewport" aria-label="Viewport">
    <h2>Inspect and finish in Blender</h2>
    {result?<><div className="viewport-tools"><CameraButtons iconOnly request={camera} onRequest={setCamera}/><ShadeButtons mode={mode} onMode={setMode}/></div><div className="viewport-stage"><MeshView mesh={result.output.mesh} size={result.output.size} mode={mode} request={camera} resetKey={String(result.revision)} label="Reconstructed model"/>
</div><AxisLegend/></>
    :<div className="voxel-host placeholder">Your model will appear here after building.</div>}
    </section>
    <aside className="properties" aria-label="Properties">
    <h2>Build your model</h2>
    <Section id="sec-build" title="Build" label="Build settings"><div className="row">
      <Switch label="Two-view mode" tip="Two-view mode: use front and side without a top drawing." on={twoView} onChange={v=>{invalidate();setTwoView(v);}}/>
      <Switch label="Rounded shapes" tip="Rounded shapes: assume oval sections; can remove boxy details." on={rounded} onChange={v=>{invalidate();setRounded(v);if(v&&surface==='smooth')setResolution(fieldResolution);}}/>
      <Switch label="Local depth" tip="Local depth: limit the depth of separated parts to their width." disabled={!roundedField} on={roundedField&&localDepth} onChange={v=>{invalidate();setLocalDepth(v);}}/>
      <label>Resolution <select aria-label="Resolution" value={resolution} onChange={e=>{invalidate();setResolution(Number(e.target.value));}}>{[8,64,96,128].map(n=><option key={n} value={n}>{n}³</option>)}</select></label>
      <label>Surface <select aria-label="Surface" title="Surface: blocks keep the grid, smooth follows edges." value={surface} onChange={e=>{invalidate();const v=e.target.value as 'voxel'|'smooth';setSurface(v);if(v==='smooth'&&rounded)setResolution(fieldResolution);}}><option value="voxel">Blocks (voxel faces)</option><option value="smooth">Smooth (distance)</option></select></label>
      <label>Smoothing <select aria-label="Smoothing" disabled={surface==='smooth'} value={surface==='smooth'?0:smoothing} title="Smoothing: blocks only. The rounded field has its own fixed smoothing." onChange={e=>{invalidate();setSmoothing(Number(e.target.value));}}><option value="0">Off</option><option value="3">Light</option><option value="8">Medium</option></select></label>
      <label>Depth (blank = from side)<input aria-label="Depth" type="text" inputMode="decimal" value={depth} onChange={e=>{invalidate();setDepth(e.target.value);}}/></label>
    </div>{!depthValid&&<p className="warn">Depth must be a positive number up to 100.</p>}
      {twoView&&<p className="warn">Without a top view, narrow features may extend through the object's depth.</p>}
      {surface==='smooth'&&!rounded&&<p className="note" role="status">Smooth (distance) surface: an approximation that follows the silhouette edges, so slanted edges stay flat. It cannot recover hidden concavities. Smoothing does not apply to it and is switched off. Turn on Rounded shapes to use the rounded field.</p>}
      {roundedField&&<p className="note" role="status">Rounded field surface (assumption): every slice is rounded to an oval chosen by this switch, then lightly smoothed (radius 0.016 of the height) and extracted with marching cubes. The drawings do not show this shape. Resolution 128 is the default here; lower resolutions build faster previews. Smoothing is fixed. Turn off Rounded shapes for the strict outline.</p>}
      {roundedField&&localDepth&&<p className="warn" role="status">Local depth (assumption): parts separated from the body in the front view, such as arms or legs, get a depth no larger than their width. The main body keeps the depth from the side view. Thin parts can come out slightly thinner than drawn.</p>}
      {surface==='voxel'&&localDepth&&<p className="note">Local depth is kept for the rounded field and only applies there.</p>}
      {surface==='voxel'&&smoothing>0&&<p className="note">Smoothing moves the surface slightly; inspect thin features and silhouette edges.</p>}
      
      {!!missing.length&&<p>Add {missing.map(n=>LABELS[n]).join(' and ')} to build.</p>}
    </Section>
    <Section id="sec-selected" title={LABELS[selected]} label={LABELS[selected]+' controls'} reveal={reveal}>{selectedView(selected)}</Section>
    {slots.front&&slots.side&&!NAMES.some(n=>slots[n]&&!hasInside(slots[n]!.mask))&&<Section id="sec-views" title="Views" label="Views">
      <CompatPanel slots={slots} twoView={twoView} dims={dims} depthTyped={depth!==''&&depthValid} emptyResult={!!result&&!stale&&result.output.count===0}/></Section>}
    <Section id="sec-result" title="Result" label="Result">
    {result&&<>
      <p data-testid="result-label">{resultLabel(result.output)}</p>
      <p data-testid="result-views">{resultViews(result.output)}</p>
      {result.output.path==='rounded-field'&&result.output.notes.map(t=><p key={t} className="note">{t}</p>)}
      <p>Occupied voxels: {result.output.count.toLocaleString()}</p>
      {result.output.warnings.filter(w=>!(dims&&w===dims.warning)).map(w=><p key={w} className="warn">{w}</p>)}
    </>}
    {!result&&<p className="note">No model yet. Build model to see the result here.</p>}
    <p className="note">This creates an exterior base from silhouettes. Hidden cavities and internal details need additional modeling. Import the OBJ in Blender with Forward −Z and Up Y.</p>
    </Section>
    </aside>
    </div>
    <footer className="statusbar"><p role="status" aria-live="polite">{statusText}</p>
      {result&&<p className="stats"><span>Resolution {result.resolution}³</span><span>{result.output.mesh.vertexCount.toLocaleString()} vertices · {result.output.mesh.triangleCount.toLocaleString()} triangles · {(()=>{const b=meshExtents(result.output.mesh)??result.output.size;return <>Width {b.W.toFixed(3)}, height {b.H.toFixed(3)}, depth {b.D.toFixed(3)}</>;})()}</span></p>}</footer>
  </main>;
}

