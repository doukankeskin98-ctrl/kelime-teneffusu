// Compare real screen and storage output for the 12 frozen iOS saves on two local builds.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {preview} from 'vite';
import {launch,sleep} from './chrome.mjs';
import {seedProgress} from './seed-progress.mjs';

const [before,after,output]=process.argv.slice(2);
if(!output)throw Error('Usage: node scripts/visual/mobile-revision-compat.mjs BASE_BUILD CANDIDATE_BUILD REPORT.json');
const {fixtures}=JSON.parse(readFileSync('tests/fixtures/journey-legacy-revision-two.json','utf8'));
const veteran=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings','scripts/visual/tahta-fixture.ts','hepsi'],{maxBuffer:8e6}));
const revisionThree=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings','scripts/visual/mobile-revision-fixture.ts'],{maxBuffer:8e6}));
const page=await launch();
async function chapterSnapshot(url,fixture){
 const id=fixture.id,n=veteran.ids.indexOf(id)+1,key='route:'+id;
 const progress={...veteran.progress,saves:{...veteran.progress.saves}};
 if(fixture.progress.saves[key])progress.saves[key]=fixture.progress.saves[key];
 else delete progress.saves[key];
 await seedProgress(page,url,progress);
 await page.viewport(393,852,2);
 async function click(selector){
  for(let attempt=0;attempt<100;attempt++){
   if(await page.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}); if(e&&!e.disabled){e.click();return true}})()`))return;
   await sleep(30);
  }
  throw Error('Unavailable control: '+selector);
 }
 await click('button[aria-label="Yolculuğum: bölümler ve albümler"]');
 await click('.journey-map-all');
 await click('.journey-map-world[aria-label^="Dünya 50:"]');
 await click('.chapter-picker-grid button[aria-label^="Bölüm '+n+':"]');
 for(let attempt=0;attempt<100;attempt++){
  const snapshot=await page.evaluate(`(()=>{
   const frame=document.querySelector('[data-journey-frame]'),cells=frame?.querySelectorAll('[data-cell]');
   if(!cells?.length||!frame.querySelector('.play-chapter-number')?.textContent.includes('${n}'))return null;
   return {authored:frame.hasAttribute('data-authored-board'),grid:Array.from(cells,e=>e.textContent).join(''),cells:cells.length,
    ink:Array.from(frame.querySelectorAll('.board-ink .stroke-outline'),line=>['x1','y1','x2','y2'].map(k=>line.getAttribute(k))),
    saved:JSON.parse(localStorage.getItem(${JSON.stringify(veteran.key)})).saves[${JSON.stringify(key)}]};
  })()`);
  if(snapshot){
   const saved=fixture.progress.saves[key];
   if(saved){
    assert.equal(snapshot.saved.revision,saved.revision);
    assert.equal(snapshot.saved.complete,saved.complete);
    assert.deepEqual(snapshot.saved.strokes,saved.strokes);
   }
   if(fixture.grid){assert(snapshot.authored);assert.equal(snapshot.grid,fixture.grid);}
   return snapshot;
  }
  await sleep(30);
 }
 throw Error('Board did not open: '+id);
}
const results=[],modern=[];
try{
 for(const dir of [before,after]){
  const root=path.resolve(dir),server=await preview({configFile:false,root,build:{outDir:root},preview:{host:'127.0.0.1',port:0},logLevel:'error'});
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
  try{
   const values=[];
   for(const fixture of fixtures)values.push(await chapterSnapshot(url,fixture));
   results.push(values);
   if(dir===after)for(const fixture of revisionThree){
    const sample=await chapterSnapshot(url,fixture);
    modern.push({id:fixture.id,state:fixture.state,revision:3,exactAuthoredGrid:true,cells:sample.cells,savedStrokes:sample.saved?.strokes.length??0});
   }
  }finally{await server.close();}
 }
 const report=fixtures.map((fixture,i)=>{
  assert.deepEqual(results[0][i],results[1][i]);
  return {id:fixture.id,state:fixture.complete?'completed':'in-progress',revision:results[1][i].saved.revision,cells:results[1][i].cells,displayGridAndInkMatch:true,savedStrokes:results[1][i].saved.strokes.length};
 });
 writeFileSync(output,JSON.stringify({legacy:report,revisionThree:modern},null,2)+'\n');console.log(report.length+' matching legacy saves and '+modern.length+' revision-three boards');
}finally{await page.close();}
