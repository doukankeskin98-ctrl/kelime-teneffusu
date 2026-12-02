// Local guest recording: no live API calls. Preserve the original compositor timestamps.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {launch,sleep} from './chrome.mjs';
import {seedProgress} from './seed-progress.mjs';

const url=process.env.QA_URL??'http://127.0.0.1:5391';
assert(['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname));
const out=path.resolve(process.env.EVIDENCE_DIR??'../world-review.nosync/chapter-motion');
const baseline=process.argv.includes('--before');
const fixture=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings','scripts/visual/release-fixture.ts'],{encoding:'utf8'}));

// CDP emits changed compositor frames only. Hold each until its successor, then
// sample the original timestamped timeline at 30 fps (including still periods).
function encodeRecording(dir,frames){
 if(!frames.length)throw new Error('No compositor frames recorded');
 const list=frames.flatMap(({index,timestamp},i)=>[
  `file '${String(index).padStart(4,'0')}.jpg'`,'option framerate 1000',
  'duration '+(frames[i+1]?Math.max(.001,frames[i+1].timestamp-timestamp):1/30)
 ]).join('\n');
 writeFileSync(path.join(dir,'frames.ffconcat'),list+'\n');
 execFileSync('ffmpeg',['-y','-v','error','-f','concat','-safe','0','-i',path.join(dir,'frames.ffconcat'),'-vf','fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2','-pix_fmt','yuv420p','-movflags','+faststart',path.join(dir,'30fps.mp4')]);
}
function sampleAt30(rows){
 const sampled=[];let i=0;
 for(let t=rows[0].t;t<=rows.at(-1).t;t+=1000/30){
  while(i+1<rows.length&&rows[i+1].t<=t)i++;
  sampled.push(rows[i]);
 }
 return sampled;
}
function beginTrace(){
 const rows=window.motionRows=[];
 const val=(node,key)=>node?getComputedStyle(node)[key]:null;
 const box=node=>{if(!node)return null;const {x,y,width,height}=node.getBoundingClientRect();return {x,y,width,height};};
 const start=performance.now();
 function frame(now){
  const el=s=>document.querySelector(s),board=el('.chapter-play'),dialog=el('dialog.berrak-result[open]'),letter=el('.letter-grid>span'),stroke=el('.board-ink [data-last-stroke] .found-stroke');
  const win=el('.kt-board-finish'),result=!!dialog&&val(dialog,'visibility')==='visible';
  rows.push({t:now-start,board:val(board,'visibility'),ink:val(el('.board-ink'),'opacity'),grid:val(letter?.parentElement,'visibility'),letter:val(letter,'opacity'),
   active:el('.active-selection')?.dataset.active,strokes:document.querySelectorAll('.found-stroke').length,lastStroke:val(stroke,'opacity'),
   finishing:board?.hasAttribute('data-finishing'),phase:board?.dataset.resultPhase,overlay:val(win,'opacity'),result,titleOpacity:val(el('dialog[open] h2'),'opacity'),actionOpacity:val(el('dialog[open] .modal-actions'),'opacity'),piece:!!el('.reward-light'),
   tile:!!el('.word-flight-tile'),glyphs:document.querySelectorAll('.word-flight-glyph').length,hud:box(el('.board-stars')),resultHud:box(el('.result-stars-total')),
   tools:box(el('.play-heading>.game-settings-trigger')),home:box(el('dialog.berrak-result[open] .modal-head>.icon-button')),words:el('.target-rack')?.innerText});
  if(now-start<3200)requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
}
function paths(){
 const cells=[...document.querySelectorAll('.letter-grid [data-cell]')],grid=new Map(cells.map(c=>[c.dataset.cell,c]));
 const targets=[...document.querySelectorAll('.target-rack [data-word-label]')].map(e=>e.textContent.replace(/\s/g,''));
 const center=e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};
 return targets.map(word=>{
  for(const node of cells){
   const [r,c]=node.dataset.cell.split(',').map(Number);
   for(const dr of [-1,0,1])for(const dc of [-1,0,1]){
    if(!dr&&!dc)continue;
    const sequence=[...word].map((_,i)=>grid.get([r+dr*i,c+dc*i].join(',')));
    if(sequence.map(e=>e?.textContent).join('')===word)return [center(node),center(sequence.at(-1))];
   }
  }
  throw new Error('No visible word path for '+word);
 });
}
const page=await launch();
try{
 for(const [width,height,top,bottom,reduced] of [[430,775,0,0,false],[393,852,59,34,false],...(baseline?[]:[[393,852,59,34,true]])]){
  const name=width+(reduced?'-reduce':'');
  const dir=path.join(out,name);mkdirSync(dir,{recursive:true});
  await page.viewport(width,height,1,{top,bottom,left:0,right:0});await page.reducedMotion(reduced);
  await seedProgress(page,url,{...fixture.progress,reduceMotion:reduced});
  await page.evaluate("document.querySelector('.stage-play').click()");await sleep(600);
  const targets=await page.evaluate('('+paths.toString()+')()');
  assert(targets.length>=4);
  const draw=async([a,b])=>page.touch(Array.from({length:8},(_,i)=>a.map((n,j)=>n+(b[j]-n)*i/7)));
  for(const target of targets.slice(0,-1)){await draw(target);await sleep(110);}
  await sleep(750);
  await page.startRecording(dir);
  await page.evaluate('('+beginTrace.toString()+')()');await draw(targets.at(-1));
  await sleep(2300);
  const compositorTrace=await page.evaluate('window.motionRows');
  const rows=sampleAt30(compositorTrace);
  const frames=await page.stopRecording();
  encodeRecording(dir,frames);
  writeFileSync(path.join(dir,'trace.json'),JSON.stringify(compositorTrace));
  writeFileSync(path.join(dir,'samples-30fps.json'),JSON.stringify(rows));
  const first=rows.find(r=>r.finishing||r.result),last=rows.find(r=>r.result);
  assert(first&&last);
  const closing=rows.filter(r=>r.t>=first.t&&r.t<last.t);
  const settled=rows.find(r=>r.result&&Number(r.titleOpacity)>.98&&Number(r.actionOpacity)>.98&&!r.piece&&r.t>=last.t+(reduced?0:430));
  assert(settled,'result must settle within the recording');
  const empty=closing.filter(r=>r.grid==='hidden'&&Number(r.ink)<.04&&Number(r.overlay??0)<.04);
  const reset=closing.filter(r=>r.overlay!==null&&r.t-first.t>800&&Number(r.overlay)<.03&&r.grid==='visible'&&Number(r.ink)>.9);
  const hud=rows.find(r=>r.hud&&r.tools);
  const center=r=>[r.x+r.width/2,r.y+r.height/2];
  const delta=(a,b)=>center(a).map((n,i)=>+(n-center(b)[i]).toFixed(2));
  const afterStroke=rows.findIndex(row=>row.active==='true');
  const lockGap=afterStroke<0?[]:rows.slice(afterStroke,rows.indexOf(last)).filter(r=>r.active==='false'&&r.strokes<targets.length);
  const report={viewport:[width,height],simulatedInsets:{top,bottom},reduced,targets:targets.length,frames:frames.length,
   durationToSettledResultMs:Math.round(settled.t-first.t),durationToDialogMs:Math.round(last.t-first.t),blankFrames:empty.length,resetFrames:reset.length,lockGapFrames:lockGap.length,
   tileFrames:closing.filter(r=>r.tile).length,pieceFrames:rows.filter(r=>r.piece).length,hudDelta:delta(hud.hud,last.resultHud),controlDelta:delta(hud.tools,last.home)};
  const openingDir=path.join(dir,'opening');await page.startRecording(openingDir);
  await page.evaluate("document.querySelector('.result-continue').click()");
  const open=await page.evaluate(`new Promise(resolve=>requestAnimationFrame(()=>{const board=document.querySelector('.letter-board'),styles=Array.from(board?.querySelectorAll('[data-cell]')??[]).map(e=>getComputedStyle(e));resolve({board:getComputedStyle(board).animationName,card:getComputedStyle(board.closest('.board-stage'),'::before').animationName,letters:styles.map(s=>s.animationName),delays:styles.map(s=>s.animationDelay),durations:styles.map(s=>s.animationDuration)});}));`);
  await sleep(550);encodeRecording(openingDir,await page.stopRecording());
  report.opening={board:open.board,card:open.card,letterAnimation:open.letters[0],intervalMs:Math.round(Math.max(...open.delays.map(parseFloat))*1000+parseFloat(open.durations[0])*1000)};
  writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
  if(!baseline){
   assert.equal(report.blankFrames+report.resetFrames+report.lockGapFrames,0);
   assert(report.durationToSettledResultMs<=2200);
   assert([...report.hudDelta,...report.controlDelta].every(d=>Math.abs(d)<=2));
   if(!reduced){assert.equal(report.opening.card,'board-card-in');assert(report.tileFrames&&report.pieceFrames);assert(report.opening.intervalMs>=250&&report.opening.intervalMs<=400);}
   else {assert.equal(report.tileFrames+report.pieceFrames,0);assert.equal(report.opening.board,'board-fade-in');}
  }
 }
 assert.deepEqual(page.errors,[]);
}finally{await page.close();}
