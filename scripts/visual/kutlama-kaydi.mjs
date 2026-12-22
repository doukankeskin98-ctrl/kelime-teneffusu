// Records a whole chapter being played, at the real compositor timestamps, and measures how
// smoothly the celebrations run. Local only: the page is served from this machine and /api is dead.
// node scripts/visual/kutlama-kaydi.mjs <out> [chapter] [width] [height] [gapMs] [--slow=4] [--reduce]
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {launch,sleep} from './chrome.mjs';
import {seedProgress} from './seed-progress.mjs';

const flags=process.argv.slice(2).filter(a=>a.startsWith('--')),[out='kutlama',chapter='40',width='393',height='852',gap='650']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const url=process.env.QA_URL??'http://localhost:5176/';
assert(['127.0.0.1','localhost'].includes(new URL(url).hostname),'Yalnız yerel sunucu');
const slow=Number(flags.find(f=>f.startsWith('--slow='))?.slice(7)??1),reduce=flags.includes('--reduce');
const dir=path.resolve(out);rmSync(path.join(dir,'kare'),{recursive:true,force:true});mkdirSync(path.join(dir,'kare'),{recursive:true});
const {progress}=JSON.parse(execFileSync(process.execPath,['--no-warnings','--experimental-strip-types','--experimental-transform-types','scripts/visual/kutlama-save.ts',chapter],{encoding:'utf8',maxBuffer:1<<26}));

/** Every hidden or open word is found by reading the board the player sees; React holds the targets. */
function words(){
 const root=document.querySelector('.letter-board'),key=Object.keys(root).find(k=>k.startsWith('__reactFiber'));
 let fiber=root[key];while(fiber&&!fiber.memoizedProps?.earlyTargets)fiber=fiber.return;
 const targets=fiber.memoizedProps.earlyTargets.map(t=>t.text),cells=[...document.querySelectorAll('.letter-grid [data-cell]')];
 const grid=new Map(cells.map(c=>[c.dataset.cell,c])),centre=e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};
 return targets.map(word=>{for(const node of cells){const [r,c]=node.dataset.cell.split(',').map(Number);
  for(const dr of [-1,0,1])for(const dc of [-1,0,1]){if(!dr&&!dc)continue;const line=[...word].map((_,i)=>grid.get([r+dr*i,c+dc*i].join(',')));
   if(line.map(e=>e?.textContent).join('')===word)return {word,path:[centre(node),centre(line.at(-1))]};}}
  throw new Error('Tahtada bulunamadı: '+word);});
}
const page=await launch();
try{
 await page.viewport(Number(width),Number(height),2,Number(height)>=800?{top:59,bottom:34,left:0,right:0}:{top:0,bottom:0,left:0,right:0});
 await page.reducedMotion(reduce);
 await seedProgress(page,url,{...progress,...(reduce?{reduceMotion:true}:{})});
 await page.evaluate("document.querySelector('.stage-play').click()");
 for(let i=0;i<80&&!await page.evaluate("!!document.querySelector('.letter-grid [data-cell]')");i++)await sleep(100);
 await sleep(1200);
 const list=await page.evaluate('('+words+')()');
 if(slow>1)await page.send('Emulation.setCPUThrottlingRate',{rate:slow});
 await page.evaluate("window.ktFrames=[];(function f(t){window.ktFrames.push(t);requestAnimationFrame(f)})(performance.now())");
 if(!flags.includes('--no-video'))await page.startRecording(path.join(dir,'kare'));
 const marks=[];
 for(const [i,{word,path:[a,b]}] of list.entries()){
  marks.push({word,at:await page.evaluate('performance.now()')});
  const steps=Math.max(5,[...word].length*2);
  await page.touch(Array.from({length:steps},(_,k)=>a.map((n,j)=>n+(b[j]-n)*k/(steps-1))));
  if(i<list.length-1)await sleep(Number(gap));
 }
 await sleep(3200);
 const frames=flags.includes('--no-video')?[]:await page.stopRecording(),times=await page.evaluate('window.ktFrames');
 // Where the long frames are: ms after the word whose celebration was playing.
 const long=times.slice(1).map((t,i)=>({at:t,gap:t-times[i]})).filter(f=>f.gap>34).map(({at,gap})=>{const mark=[...marks].reverse().find(m=>m.at<=at)??marks[0];return `${mark.word}+${Math.round(at-mark.at)}: ${Math.round(gap)} ms`;});
 const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((x,y)=>x-y),pick=q=>+gaps[Math.floor((gaps.length-1)*q)].toFixed(1);
 const report={chapter:+chapter,width:+width,height:+height,slow,words:list.map(w=>w.word),frames:gaps.length,p50:pick(.5),p95:pick(.95),p99:pick(.99),max:pick(1),over34:long.length,long,errors:page.errors,
  finished:await page.evaluate("!!document.querySelector('dialog.berrak-result[open]')")};
 if(frames.length){
  writeFileSync(path.join(dir,'kare.ffconcat'),frames.flatMap(({index,timestamp},i)=>[`file 'kare/${String(index).padStart(4,'0')}.jpg'`,'option framerate 1000','duration '+(frames[i+1]?Math.max(.001,frames[i+1].timestamp-timestamp):1/30)]).join('\n')+'\n');
  execFileSync('ffmpeg',['-y','-v','error','-f','concat','-safe','0','-i',path.join(dir,'kare.ffconcat'),'-vf','fps=60,pad=ceil(iw/2)*2:ceil(ih/2)*2','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',path.join(dir,'kayit.mp4')]);
  report.start=frames[0].timestamp;
 }
 writeFileSync(path.join(dir,'rapor.json'),JSON.stringify({...report,marks},null,1));
 console.log(JSON.stringify(report));
 assert.equal(page.errors.length,0,'Sayfa hatası var');assert(report.finished,'Bölüm sonuç ekranına ulaşmadı');
}finally{await Promise.race([page.close(),sleep(4000)]);}
process.exit();
