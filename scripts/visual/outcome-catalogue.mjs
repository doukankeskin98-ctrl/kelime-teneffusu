// Capture otherwise transient screens with actual game components and local synthetic data.
// node scripts/visual/outcome-catalogue.mjs <source-checkout> <evidence-directory>
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {build,preview} from 'vite';
import react from '@vitejs/plugin-react';
import {launch,sleep} from './chrome.mjs';
import {paintAudit} from './paint-audit.mjs';
import {ratioAudit} from './oran-denetimi.mjs';
const [source,output]=process.argv.slice(2);
if(!source||!output)throw Error('Expected a source checkout and evidence directory');
const root=path.resolve(source),out=path.resolve(output),assets=mkdtempSync(path.join(tmpdir(),'kt-outcomes-'));
const stages=[
 ['arena-countdown','.countdown-overlay b'],...['arena-result','arena-result-yenilgi','arena-result-berabere','arena-result-grup','arena-result-grup-ilk','arena-result-kalabalik'].map(id=>[id,'dialog[open] .arena-outcome']),
 ['world-welcome','.world-welcome-dock'],['medal-record','.victory-record'],['story-finish','.story-result']
];
const views=[['320',320,568,20,0],['393-uygulama',393,852,59,34],['430-safari',430,775,0,0]].filter(([name])=>!process.env.VIEWS||process.env.VIEWS.split(',').includes(name));
if(!views.length)throw Error('No matching viewport');
let server,page;const violations=[];
try{
 await build({configFile:false,root:path.resolve('scripts/visual/outcome-fixture'),publicDir:path.join(root,'public'),
  resolve:{alias:{'@':root}},define:{__KT_LOCAL_JOURNEY_PILOT__:'false',__KT_RELEASED_WEB_JOURNEY__:'true'},plugins:[react()],logLevel:'error',
  build:{outDir:assets,emptyOutDir:true}});
 server=await preview({configFile:false,root:assets,build:{outDir:assets},preview:{host:'127.0.0.1',port:0},logLevel:'error'});
 const url='http://127.0.0.1:'+server.httpServer.address().port;
 page=await launch();
 for(const [view,width,height,top,bottom] of views){
  const dir=path.join(out,view);mkdirSync(dir,{recursive:true});
  const rows=[];
  for(const [id,selector] of stages){
   await page.freshContext();await page.viewport(width,height,2,{top,bottom,left:0,right:0});await page.reducedMotion(true);
   await page.goto(url+'/#'+id,100);
   const until=Date.now()+6000;
   const visible='(()=>{const e=document.querySelector('+JSON.stringify(selector)+');return !!e&&e.getBoundingClientRect().width>0})()';
   while(!await page.evaluate(visible)&&Date.now()<until)await sleep(40);
   assert(await page.evaluate(visible),id+': screen missing');
   await page.evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].filter(i=>i.getBoundingClientRect().width>0).map(i=>i.decode().catch(()=>{}))))');
   const file=id+'.png';await page.screenshot(path.join(dir,file));rows.push({view,ad:id,file});
   // Every outcome screen is audited, not only captured: exit 1 on any paint or proportion violation.
   await sleep(700);
   for(const v of [...await page.evaluate('('+paintAudit.toString()+')()'),...await page.evaluate(`(${ratioAudit})(${JSON.stringify({top,bottom})})`)])violations.push(`${view} ${id} · ${v.kind} · ${v.text} · ${v.detail}`);
  }
  writeFileSync(path.join(dir,'outcomes.json'),JSON.stringify(rows,null,2));
 }
 for(const v of violations)console.log(v);
 console.log(`Arena sonuç denetimi · ihlal ${violations.length}`);
 if(violations.length)process.exitCode=1;
}finally{try{await page?.close();}finally{await server?.close();rmSync(assets,{recursive:true,force:true});}}
