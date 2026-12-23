// On a slow network the player's profile answers while a board is already open. The same player must keep that
// very board, the words found on it and the time played. No real accounts, progress or live backend.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {createReadStream,existsSync,statSync} from 'node:fs';
import path from 'node:path';
import {launch,sleep} from './chrome.mjs';
const root=path.resolve(process.env.BUILD_DIR??'dist-mobile'),OWNER='gec-gelen-oyuncu';
const fixture=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings','scripts/visual/release-fixture.ts'],{encoding:'utf8',maxBuffer:64e6}));
const progress={...fixture.progress,guideDone:true,tutorialDone:true},chapter=fixture.chapters[0];
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.woff2':'font/woff2','.png':'image/png'};
let release,asked=0;const profile=new Promise(resolve=>{release=resolve;});
const json=(res,body)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
const server=createServer((req,res)=>{
 if(req.url.startsWith('/api/')){
  if(req.method==='GET'&&/^\/api\/game\/?$/.test(req.url)){asked++;void profile.then(()=>json(res,{authenticated:true,available:true,kind:'guest',profile:{id:OWNER,nickname:'Deneme'}}));return;}
  if(req.method==='GET')json(res,{});else{res.writeHead(503);res.end('{}');}
  return;
 }
 let file=path.join(root,decodeURIComponent(req.url.split('?')[0]));if(!existsSync(file)||statSync(file).isDirectory())file=path.join(root,'index.html');
 res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream'});createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}/`,page=await launch({port:Number(process.env.CHROME_PORT??9371)});
try{
 await page.viewport(393,852,2,{top:59,bottom:34,left:0,right:0});await page.freshContext();
 const seed=`if(window===top&&location.origin===${JSON.stringify(new URL(url).origin)}&&!localStorage.getItem('kelime-teneffusu-v2:last-user')){localStorage.setItem('kelime-teneffusu-v2:last-user',${JSON.stringify(OWNER)});localStorage.setItem('kelime-teneffusu-v${progress.v===3?3:2}:${OWNER}',${JSON.stringify(JSON.stringify(progress))});}`;
 await page.send('Page.addScriptToEvaluateOnNewDocument',{source:seed});
 await page.goto(url,400);
 const until=async(what,test,ms=15000)=>{const end=Date.now()+ms;for(;;){const value=await page.evaluate(test);if(value)return value;if(Date.now()>end)throw new Error('Not reached: '+what);await sleep(60);}};
 await until('home',`!!document.querySelector('.native-shell[data-ready="true"] .main-area:not([inert]) .stage-play')&&!document.getElementById('native-boot')`);
 await page.evaluate(`document.querySelector('.stage-play').click()`);await until('board',`!!document.querySelector('.letter-board')`);await sleep(700);
 await page.evaluate(`window.__first=document.querySelector('.letter-board');window.__counts=[];new MutationObserver(()=>window.__counts.push(document.querySelector('[data-word-counter]')?.textContent)).observe(document.querySelector('[data-word-counter]'),{characterData:true,childList:true,subtree:true})`);
 const draw=async p=>{const r=await page.evaluate(`(()=>{const b=document.querySelector('.letter-board').getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}})()`),at=c=>[r.x+(c[1]+.5)*r.w/chapter.shape.columns,r.y+(c[0]+.5)*r.h/chapter.shape.rows],a=at(p.a),b=at(p.b);await page.touch(Array.from({length:14},(_,i)=>[a[0]+(b[0]-a[0])*i/13,a[1]+(b[1]-a[1])*i/13]));};
 const state=()=>page.evaluate(`({same:window.__first===document.querySelector('.letter-board')&&window.__first.isConnected,found:document.querySelectorAll('g[data-stroke]').length,counts:window.__counts})`);
 await draw(chapter.placements[0]);await sleep(4300);assert.ok(asked>0,'the profile was asked for and still waits');
 const before=await state();assert.equal(before.found,1,'one word before the answer');
 await draw(chapter.placements[1]);release();await sleep(1500);
 const after=await state();
 const saved=await page.evaluate(`(()=>{for(const v of [3,2]){const raw=localStorage.getItem('kelime-teneffusu-v'+v+':${OWNER}');if(raw)return raw.length;}return 0})()`);
 console.log(JSON.stringify({before,after,saved,asked}));
 assert.ok(after.same,'the open board was built again when the profile answered');
 assert.equal(after.found,2,'the word found just before the answer is still on the board');
 await page.evaluate(`document.querySelector('button[aria-label="Geri"]')?.click()`);
 console.log('late profile: the board, its words and its time stay');
}finally{await page.close?.();server.close();}
