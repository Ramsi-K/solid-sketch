import { chromium, expect } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
const base=process.env.STUDIO_URL || 'http://127.0.0.1:4174';
await mkdir('scratch/studio-check',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1100}});
 const errors=[], requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>requests.push(r.url()));
 await page.goto(base);
 await expect(page.getByRole('button',{name:'Build model',exact:true})).toBeDisabled();
 await page.getByLabel('Example',{exact:true}).selectOption('head');
 await expect(page.getByText('Example ready. Build model to preview.')).toBeVisible();
 await page.getByRole('button',{name:'Build model',exact:true}).click();
 await expect(page.getByText('Model ready. Inspect it and export.')).toBeVisible({timeout:30000});
 await expect(page.getByRole('button',{name:'Download OBJ'})).toBeEnabled();
 const artifact=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download OBJ'}).click();
 const download=await artifact;await download.saveAs('scratch/studio-check/head.obj');
 const obj=await readFile('scratch/studio-check/head.obj','utf8');
 if(!obj.includes('v ')||!obj.includes('f '))throw Error('Export has no geometry');
 await page.getByLabel('Depth',{exact:true}).fill('1.5');
 await expect(page.getByRole('button',{name:'Download OBJ'})).toBeDisabled();
 await page.getByRole('button',{name:'Build model',exact:true}).click();
 await expect(page.getByText('Model ready. Inspect it and export.')).toBeVisible({timeout:30000});
 await expect(page.getByText(/depth 1.500/)).toBeVisible();
 await page.getByLabel('Smoothing',{exact:true}).selectOption('3');
 await page.getByRole('button',{name:'Build model',exact:true}).click();
 await expect(page.getByText('Model ready. Inspect it and export.')).toBeVisible({timeout:30000});
 // Real file inputs, not example-only coverage.
 await page.route('**/assets/reconstruct.worker-*.js',async route=>{await new Promise(r=>setTimeout(r,600));await route.continue().catch(()=>{});});
 await page.getByLabel('Resolution',{exact:true}).selectOption('128');
 await page.getByRole('button',{name:'Build model',exact:true}).click();
 await page.getByRole('button',{name:'Cancel build',exact:true}).click();
 await expect(page.getByText('Build cancelled. Previous result retained.')).toBeVisible();
 await page.waitForTimeout(800);
 await expect(page.getByText('Build cancelled. Previous result retained.')).toBeVisible();
 await page.unroute('**/assets/reconstruct.worker-*.js');
 const png=await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');
  ctx.clearRect(0,0,64,64);ctx.fillStyle='black';ctx.fillRect(12,8,40,48);return c.toDataURL('image/png').split(',')[1];
 });
 for(const n of ['Front','Side','Top']){
  await page.getByLabel(n+' image',{exact:true}).setInputFiles({name:n+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await expect(page.getByText(n+'.png',{exact:true})).toBeVisible();
 }
 await page.getByLabel('Depth',{exact:true}).fill('');
 await page.getByLabel('Smoothing',{exact:true}).selectOption('0');
 await page.getByRole('button',{name:'Build model',exact:true}).click();
 await expect(page.getByText('Model ready. Inspect it and export.')).toBeVisible({timeout:30000});
 await page.getByLabel('Front image',{exact:true}).setInputFiles({name:'fake.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
 await expect(page.getByRole('alert')).toContainText('valid PNG or JPEG');
 await expect(page.getByRole('button',{name:'Build model',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Download OBJ'})).toBeDisabled();
 await page.getByLabel('Front image',{exact:true}).setInputFiles({name:'Front.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await expect(page.getByRole('alert')).toHaveCount(0);
 await page.getByRole('button',{name:'Build model',exact:true}).click();
 await expect(page.getByText('Model ready. Inspect it and export.')).toBeVisible({timeout:30000});
 await page.screenshot({path:'scratch/studio-check/editor.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
 await page.screenshot({path:'scratch/studio-check/mobile.png',fullPage:true});
 if(errors.length)throw Error(errors.join('\n'));
 const external=requests.filter(url=>!url.startsWith(base)&&!url.startsWith('blob:')&&!url.startsWith('data:'));
 if(external.length)throw Error('External network requests: '+external.join(','));
 console.log('PASS: example, OBJ download, stale export, depth, smoothing, cancellation/late result, three PNG uploads, invalid file/recovery, mobile width, no page errors or external requests.');
} finally {await browser.close();}

