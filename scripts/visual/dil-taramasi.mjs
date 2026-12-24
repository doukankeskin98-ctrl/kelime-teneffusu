// Deneme dillerinin ekranları, telefon paketi (dist-mobile) üstünde. Önce: vite build --config mobile/vite.config.ts
// node scripts/visual/dil-taramasi.mjs <çıktı klasörü> [en,de,es,fr] [320,393]
// YALNIZ=balon: yalnız o ekran ve bütün bölüm başlıkları (Türkçe için tek anlamlı kullanım: tr dili + YALNIZ=balon).
// DUNYA=74-80: Türkçe dünyaların ana ekranı, ilk ve son bölümü, haritası ve albümü (dil: tr).
// Yazı taşması, ekran dışına çıkan yazı, Türkçe kalmış harf ve orantı bulguları yazılır; varsa çıkış 1.
import {execFileSync} from 'node:child_process';import {mkdirSync,readFileSync} from 'node:fs';import path from 'node:path';import {createServer} from 'node:http';
import {launch,sleep} from './chrome.mjs';import {ratioAudit} from './oran-denetimi.mjs';
const root=process.cwd(),[out,langs='en,de,es,fr',widths='320,393']=process.argv.slice(2);if(!out)throw new Error('Çıktı klasörü yok.');mkdirSync(out,{recursive:true});
const TYPES={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const server=createServer((q,r)=>{const f=path.join(root,'dist-mobile',decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/\/$/,'/index.html'));try{const b=readFileSync(f);r.writeHead(200,{'content-type':TYPES[path.extname(f)]??'application/octet-stream'}).end(b);}catch{r.writeHead(404).end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/`;
const SIZES={320:[320,568,{top:20,bottom:0,left:0,right:0}],393:[393,852,{top:59,bottom:34,left:0,right:0}],430:[430,932,{top:59,bottom:34,left:0,right:0}]};
/** Text that is cut by its own box, leaves the screen, or still has a letter only Turkish uses. */
function textAudit(edge,turkish){
 const found=[],top=[...document.querySelectorAll('dialog[open]')].at(-1),scope=top??document.body,W=innerWidth;
 for(const e of scope.querySelectorAll('*')){
  const own=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!own.length||!e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest('.sr-only,[data-cell],.map-sheet,.letter-board,svg,.world-air,script,style'))continue;
  const text=own.map(n=>n.textContent.trim()).join(' ').slice(0,60),range=document.createRange();range.selectNodeContents(e);const r=range.getBoundingClientRect(),b=e.getBoundingClientRect();if(!r.width||!r.height)continue;
  if(!turkish&&/[ğşıİĞŞ]/.test(text)&&!/^(Türkçe|T)/.test(text))found.push('Türkçe: '+text);
  let clip=null;for(let p=e;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);if(/hidden|clip/.test(c.overflowX)){clip=p;break;}if(/auto|scroll/.test(c.overflowX))break;}
  if(clip&&getComputedStyle(e).textOverflow!=='ellipsis'&&!/^[✱*]+$/.test(text)){const q=clip.getBoundingClientRect();if(r.left<q.left-1||r.right>q.right+1)found.push('kesik: '+text+` (${Math.round(Math.max(q.left-r.left,r.right-q.right))} px)`);}
  let card=null;for(let p=e;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);if(parseFloat(c.borderTopLeftRadius)>=8&&(c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.backgroundImage!=='none')){card=p;break;}}
  if(card){const q=card.getBoundingClientRect();if(r.left<q.left+2||r.right>q.right-2)found.push('kartından taşıyor: '+text+` (${Math.round(Math.max(q.left-r.left,r.right-q.right))} px)`);}
  const band=e.closest('.target-topic');if(band&&e.closest('h1')){const q=band.getBoundingClientRect();if(r.top<q.top-1||r.bottom>q.bottom+1||r.left<q.left-1||r.right>q.right+1)found.push('başlık bandına sığmıyor: '+text);}
  if(b.right>W-edge+.5&&b.left<W&&b.width<W*.9&&!e.closest('[class*=scroll],[role=tablist]'))found.push('kenara dayalı: '+text+` (sağdan ${Math.round(W-b.right)} px)`);
  else if(b.left<edge-.5&&b.right>0&&b.width<W*.9)found.push('kenara dayalı: '+text+` (soldan ${Math.round(b.left)} px)`);
 }
 return [...new Set(found)];
}
let bad=0;
async function run(lang){
 const fx=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings','--import','./scripts/i18n/dil-kancasi.mjs','scripts/visual/tahta-fixture.ts','hepsi'],{encoding:'utf8',maxBuffer:16e6,env:{...process.env,KT_DIL:lang}}));
 const titles=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings','--import','./scripts/i18n/dil-kancasi.mjs','scripts/visual/baslik-fixture.ts'],{encoding:'utf8',maxBuffer:16e6,env:{...process.env,KT_DIL:lang}}));
 // The Turkish journey is written with the game's own writer: 747 chapters in the old long form pass the 256 KB limit.
 const writer=lang==='tr'?await import('../../lib/game/progress-storage.ts'):null;
 const saved=progress=>{if(!writer)return {[`dil-${lang}:`+fx.key]:JSON.stringify(progress)};const rows=new Map();writer.writeStoredProgress({getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)},'',progress);return Object.fromEntries(rows);};
 const upto=n=>({...fx.progress,saves:Object.fromEntries(fx.ids.slice(0,n).map(id=>['route:'+id,fx.progress.saves['route:'+id]]))});
 const page=await launch({port:0});
 const open=async(progress,extra={})=>{await page.freshContext();const items={'kt-language-v1':lang,...(progress?saved(progress):{}),...extra};
  const {identifier}=await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`if(window===top&&!sessionStorage.getItem('dolu')){sessionStorage.setItem('dolu','1');for(const [k,v] of Object.entries(${JSON.stringify(items)}))localStorage.setItem(k,v);}`});
  await page.goto(url,300);for(let i=0;i<120;i++){if(await page.evaluate(`!!document.querySelector('.berrak-orbit')&&!document.getElementById('native-boot')`))break;await sleep(50);if(i===119)throw new Error(lang+': ana ekran açılmadı');}
  await page.send('Page.removeScriptToEvaluateOnNewDocument',{identifier});};
 const click=async(sel,text='')=>{const ok=await page.evaluate(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(x=>x.checkVisibility()&&(x.textContent+' '+(x.getAttribute('aria-label')??'')).includes(${JSON.stringify(text)})).at(0);e?.click();return !!e;})()`);if(!ok)throw new Error(`${lang}: bulunamadı ${sel} ${text}`);await sleep(420);};
 try{for(const width of widths.split(',')){
  const [w,h,insets]=SIZES[width];await page.viewport(w,h,2,insets);
  const shot=async(name,edge=w<340?4:6)=>{await sleep(260);await page.screenshot(`${out}/${lang}-${width}-${name}.png`);
   const rows=[...await page.evaluate(`(${textAudit})(${edge},${lang==='tr'})`),...(await page.evaluate(`(${ratioAudit})(${JSON.stringify(insets)})`)).map(x=>x.kind+': '+x.text+' '+(x.detail??''))];
   for(const row of rows){bad++;console.log(`${lang} ${width} ${name} · ${row}`);}};
  const step=async(name,work)=>{if(process.env['YALNIZ']&&!name.includes(process.env['YALNIZ']))return;try{await work();await shot(name);}catch(error){bad++;console.log(`${lang} ${width} ${name} · HATA ${String(error.message??error).slice(0,160)}`);}};
  if(process.env['DUNYA']){
   const [from,to]=process.env['DUNYA'].split('-').map(Number),first=w=>w<53?null:312+(w-53)*20;
   for(let w=from;w<=(to??from);w++){const before=first(w);if(before===null)throw new Error('53. dünyadan önce kullanılmaz.');
    await step(`d${w}-ana`,()=>open(upto(before+4)));await step(`d${w}-ilk`,async()=>{await open(upto(before));await click('.stage-play');});
    await step(`d${w}-orta`,async()=>{await open(upto(before+15));await click('.stage-play');});await step(`d${w}-son`,async()=>{await open(upto(before+19));await click('.stage-play');});}
   const all=first(to??from)+20;await step('harita',async()=>{await open(upto(all-3));await click('.berrak-orbit');});await step('album',async()=>{await open(upto(all-3));await click('.berrak-shortcut:nth-of-type(3)');});
   continue;
  }
  await step('01-ilk',()=>open(null));
  await step('02-ana',()=>open(upto(17)));
  await step('03-ayarlar',()=>click('.settings-trigger'));
  await step('04-harita',async()=>{await open(upto(57));await click('.berrak-orbit');});
  await step('05-bolumler',()=>click('.map-actions .kt-secondary'));
  await step('06-sandik',async()=>{await open(upto(57));await click('.berrak-shortcut:nth-of-type(2)');});
  await step('07-album',async()=>{await open(upto(57));await click('.berrak-shortcut:nth-of-type(3)');});
  await step('08-pasaport',async()=>{await open(upto(57));await click('.berrak-shortcut:nth-of-type(4)');});
  await step('09-madalya',()=>click('[role=tab]:nth-of-type(2)'));
  await step('10-ana-fener',()=>open(upto(57)));
  await step('11-fener',()=>click('.stage-play'));
  await step('12-bilmece',async()=>{await open(upto(13));await click('.stage-play');});
  await step('13-buz',async()=>{await open(upto(150));await click('.stage-play');});
  await step('14-balon',async()=>{await open(upto(lang==='tr'?316:158));await click('.stage-play');});
  // Every chapter title in the real band: one line, inside its own space (the board above has a word counter and a special badge).
  const long=await page.evaluate(`(()=>{const h=document.querySelector('.target-topic.has-word-counter h1');if(!h)return ['band yok'];const out=[];for(const {number,title,em,style,clues} of ${JSON.stringify(titles)}){if(clues)continue;h.removeAttribute('style');for(const [k,v] of Object.entries(style))h.style.setProperty(k,v);h.textContent=title;const r=document.createRange();r.selectNodeContents(h);const c=getComputedStyle(h),b=h.getBoundingClientRect(),q=r.getBoundingClientRect(),lines=new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size;if(lines>1||q.right>b.right-parseFloat(c.paddingRight)+1||q.left<b.left+parseFloat(c.paddingLeft)-1)out.push(number+' '+title+' · '+em+' em · '+lines+' satır · '+c.fontSize);}return out;})()`);
  for(const row of long){bad++;console.log(`${lang} ${width} başlık · ${row}`);}
 }}finally{await page.close();}
}
const queue=langs.split(',');await Promise.all([0,1].map(async()=>{for(let l;(l=queue.shift());)await run(l);}));
server.close();console.log(`ÖZET ${bad} bulgu`);process.exit(bad?1:0);
