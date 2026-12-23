// Cuts the real board and word list out of the running game, without the scene behind it, for the store posters.
// node scripts/store/cek.mjs <out.png> <chapter> <WxH> <steps…>   steps: find:WORD | findall:n | wait:ms | cut:name | mid:WORD/share/name (cut while the finger is down)
//   rest (every word but the last) | burst:300,700 (last word, cut after so many ms) | click:Label   HOME_SCREEN=1 stays on the home screen; PARTS, HIDE, BOX choose what is cut
// The game must be running (QA_URL, default http://localhost:5176/). Nothing is drawn here: every letter comes from the game.
import {execFileSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {launch,sleep} from '../visual/chrome.mjs';
import {cutter} from './kesit.mjs';
import {AUTHORED_WORLD_LEVELS} from '../../lib/game/authored-worlds-data.ts';
const temp=mkdtempSync(path.join(tmpdir(),'kt-cek-'));
const [out,chapter,size,...steps]=process.argv.slice(2),[w,h]=size.split('x').map(Number),url=process.env.QA_URL??'http://localhost:5176/',scale=Number(process.env.SCALE??4);
const FLAGS=['--no-warnings','--experimental-strip-types','--experimental-transform-types'];
const {progress}=JSON.parse(execFileSync(process.execPath,[...FLAGS,'scripts/visual/kutlama-save.ts',chapter],{encoding:'utf8',maxBuffer:5e7}));
const words=Object.values(AUTHORED_WORLD_LEVELS)[+chapter-313].placements.map(p=>p[0]);
const p=await launch({port:Number(process.env.CP??0)});let next=0;
const view=()=>p.viewport(w,h,scale,{top:h>800?59:20,bottom:h>800?34:0,left:0,right:0});await view();await p.freshContext();await view();
await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`if(window===top&&!sessionStorage.getItem('cek')){sessionStorage.setItem('cek','1');localStorage.setItem('kelime-teneffusu-v2',${JSON.stringify(JSON.stringify(progress))});}`});
await p.goto(url,500);
for(let i=0;i<160&&!await p.evaluate(`!!document.querySelector('.native-shell[data-ready="true"]')&&!document.getElementById('native-boot')`);i++)await sleep(50);
if(!process.env.HOME_SCREEN){await p.evaluate(`document.querySelector('.stage-play').click()`);await sleep(1600);}
const cut=cutter(p,{out,scale,temp});
const read=()=>p.evaluate(`[...document.querySelectorAll('.letter-board [data-cell]')].map(e=>{const r=e.getBoundingClientRect(),[y,x]=e.dataset.cell.split(',').map(Number);return {y,x,t:e.textContent,px:r.x+r.width/2,py:r.y+r.height/2}})`);
const locate=async word=>{const cells=await read(),at=new Map(cells.map(c=>[c.y+','+c.x,c]));for(const c of cells)for(const [dy,dx] of [[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,-1],[-1,1]]){const line=[...word].map((_,i)=>at.get((c.y+dy*i)+','+(c.x+dx*i)));if(line.every((q,i)=>q&&q.t===word[i]))return line;}throw new Error('tahtada yok: '+word);};
const draw=async(word,share,name)=>{const line=await locate(word),a=line[0],b=line.at(-1),n=(line.length-1)*4,stop=Math.round(n*share);await p.touch(Array.from({length:n+1},(_,j)=>[a.px+(b.px-a.px)*j/n,a.py+(b.py-a.py)*j/n]),name===undefined?undefined:async j=>{if(j===stop){await sleep(120);await cut(name);}});};
for(const step of steps){
 const i=step.indexOf(':'),op=i<0?step:step.slice(0,i),arg=i<0?'':step.slice(i+1);
 if(op==='wait')await sleep(+arg);
 else if(op==='cut')await cut(arg);
 else if(op==='click'){const ok=await p.evaluate(`(()=>{const r=[...document.querySelectorAll('dialog[open]')].at(-1)??document,b=[...r.querySelectorAll('button,a,[role=tab]')].find(b=>(b.textContent+' '+(b.getAttribute('aria-label')??'')).includes(${JSON.stringify(arg)}));b?.click();return !!b})()`);if(!ok)throw new Error('düğme yok: '+arg);await sleep(900);}
 else if(op==='burst'){const word=words.at(-1);await draw(word,1);const start=Date.now();for(const at of arg.split(',')){await sleep(Math.max(0,+at-(Date.now()-start)));await cut('burst'+at);}}
 else if(op==='rest'){while(next<words.length-1){await draw(words[next++],1);await sleep(1100);}}
 else if(op==='find'){await draw(arg,1);await sleep(900);}
 else if(op==='findall'){for(let k=0;k<+arg&&next<words.length;k++){await draw(words[next++],1);await sleep(1150);}}
 else if(op==='mid'){const [word,share,name]=arg.split('/');await draw(word,+share,name??'');await sleep(600);}
 else throw new Error('bilinmeyen adım: '+step);
}
await p.close();process.exit(0);
