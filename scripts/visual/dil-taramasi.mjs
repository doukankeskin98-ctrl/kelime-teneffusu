// Deneme dillerinin ekranları, telefon paketi (dist-mobile) üstünde. Önce: vite build --config mobile/vite.config.ts
// node scripts/visual/dil-taramasi.mjs <çıktı klasörü> [en,de,es,fr] [320,393]
// YALNIZ=balon: yalnız adı bu kalıba uyan ekranlar ve bütün bölüm başlıkları (Türkçe için tek anlamlı kullanım: tr dili + YALNIZ=balon).
// DUNYA=74-80: Türkçe dünyaların ana ekranı, ilk ve son bölümü, haritası ve albümü (dil: tr).
// SUNUCU=http://127.0.0.1:5173: Arena, arkadaşlar, meydan okuma ve Hızlı tur da gezilir; iki oyuncuyla gerçek bir maç oynanır. Yalnız bu bilgisayardaki sunucu.
// Yazı taşması, ekran dışına çıkan yazı, Türkçe kalmış harf ve orantı bulguları yazılır; varsa çıkış 1.
import {execFileSync} from 'node:child_process';import {mkdirSync,readFileSync} from 'node:fs';import path from 'node:path';import {createServer} from 'node:http';
import {launch,sleep} from './chrome.mjs';import {ratioAudit} from './oran-denetimi.mjs';
const root=process.cwd(),[out,langs='en,de,es,fr',widths='320,393']=process.argv.slice(2);if(!out)throw new Error('Çıktı klasörü yok.');mkdirSync(out,{recursive:true});
const TYPES={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const api=process.env['SUNUCU']&&new URL(process.env['SUNUCU']).origin;
if(api&&!['127.0.0.1','localhost'].includes(new URL(api).hostname))throw new Error('Arena taraması yalnız bu bilgisayardaki sunucuyla çalışır.');
/** The phone build asks its own address; the scan passes those questions on to the local server. */
async function forward(q,r){
 const parts=[];for await(const part of q)parts.push(part);const gone=new AbortController();r.on('close',()=>gone.abort());
 try{const a=await fetch(api+q.url,{method:q.method,headers:{origin:api,...(q.headers.cookie?{cookie:q.headers.cookie}:{}),...(q.headers['content-type']?{'content-type':q.headers['content-type']}:{})},...(parts.length?{body:Buffer.concat(parts)}:{}),signal:gone.signal});
  r.writeHead(a.status,{'content-type':a.headers.get('content-type')??'application/json','cache-control':'no-store',...(a.headers.getSetCookie().length?{'set-cookie':a.headers.getSetCookie()}:{})});
  if(a.body)for await(const chunk of a.body)r.write(chunk);r.end();
 }catch{if(!r.headersSent)r.writeHead(502);r.end();}
}
const server=createServer((q,r)=>{if(api&&q.url.startsWith('/api/')){void forward(q,r);return;}const f=path.join(root,'dist-mobile',decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/\/$/,'/index.html'));try{const b=readFileSync(f);r.writeHead(200,{'content-type':TYPES[path.extname(f)]??'application/octet-stream'}).end(b);}catch{r.writeHead(404).end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/`;
const SIZES={1180:[1180,820,{top:24,bottom:20,left:0,right:0}],820:[820,1180,{top:24,bottom:20,left:0,right:0}],320:[320,568,{top:20,bottom:0,left:0,right:0}],393:[393,852,{top:59,bottom:34,left:0,right:0}],430:[430,932,{top:59,bottom:34,left:0,right:0}]};
/** Text that is cut by its own box, leaves the screen, or still has a letter only Turkish uses. */
function textAudit(edge,turkish){
 const found=[],top=[...document.querySelectorAll('dialog[open]')].at(-1),scope=top??document.body,W=innerWidth;
 /** A shelf the finger slides sideways may show the start of its next card. */
 const sideways=e=>{for(let p=e;p&&p!==document.body;p=p.parentElement)if(/auto|scroll/.test(getComputedStyle(p).overflowX)&&p.scrollWidth>p.clientWidth+1)return true;return false;};
 for(const i of scope.querySelectorAll('img'))if(i.complete&&!i.naturalWidth)found.push('resim yok: '+i.getAttribute('src'));
 for(const e of scope.querySelectorAll('*')){
  const own=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!own.length||!e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest('.sr-only,[data-cell],.map-sheet,.letter-board,svg,.world-air,script,style'))continue;
  const text=own.map(n=>n.textContent.trim()).join(' ').slice(0,60),range=document.createRange();range.selectNodeContents(e);const r=range.getBoundingClientRect(),b=e.getBoundingClientRect();if(!r.width||!r.height)continue;
  // A word that starts on one line and ends on the next: "Amsterd / am".
  for(const n of own)for(const m of n.textContent.matchAll(/[\p{L}\p{N}’']{3,}/gu)){const w=document.createRange();w.setStart(n,m.index);w.setEnd(n,m.index+m[0].length);const tops=[...w.getClientRects()].map(q=>q.top);if(tops.length>1&&Math.max(...tops)-Math.min(...tops)>4)found.push('bölünmüş kelime: '+m[0]);}
  if(!turkish&&/[ğşıİĞŞ]/.test(text)&&!/^(Türkçe|T)/.test(text))found.push('Türkçe: '+text);
  if([...text].length<2)continue;// A letter, a plus or a number inside a round badge is measured by the ratio check.
  if([...(function*(){for(let p=e;p&&p!==document.body;p=p.parentElement)yield p;})()].some(p=>p.offsetWidth<=1&&p.offsetHeight<=1))continue;// Said to VoiceOver only.
  if(getComputedStyle(e).textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1&&!/^(Kaptan|Kuzey) /.test(text))found.push('üç noktayla kesik: '+text);
  let clip=null;for(let p=e;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);if(/hidden|clip/.test(c.overflowX)){clip=p;break;}if(/auto|scroll/.test(c.overflowX))break;}
  if(clip&&getComputedStyle(e).textOverflow!=='ellipsis'&&!/^[✱*]+$/.test(text)){const q=clip.getBoundingClientRect();if(r.left<q.left-1||r.right>q.right+1)found.push('kesik: '+text+` (${Math.round(Math.max(q.left-r.left,r.right-q.right))} px)`);}
  let card=null;for(let p=e;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);if(parseFloat(c.borderTopLeftRadius)>=8&&(c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.backgroundImage!=='none')){card=p;break;}}
  if(card){const q=card.getBoundingClientRect();if(r.left<q.left+2||r.right>q.right-2)found.push('kartından taşıyor: '+text+` (${Math.round(Math.max(q.left-r.left,r.right-q.right))} px)`);}
  const band=e.closest('.target-topic');if(band&&e.closest('h1')){const q=band.getBoundingClientRect();if(r.top<q.top-1||r.bottom>q.bottom+1||r.left<q.left-1||r.right>q.right+1)found.push('başlık bandına sığmıyor: '+text);}
  if(b.right>W-edge+.5&&b.left<W&&b.width<W*.9&&!e.closest('[class*=scroll],[role=tablist]')&&!sideways(e))found.push('kenara dayalı: '+text+` (sağdan ${Math.round(W-b.right)} px)`);
  else if(b.left<edge-.5&&b.right>0&&b.width<W*.9)found.push('kenara dayalı: '+text+` (soldan ${Math.round(b.left)} px)`);
 }
 return [...new Set(found)];
}
let bad=0;
const table=JSON.parse(readFileSync(path.join(root,'lib/i18n/catalogue.json'),'utf8')),ORDER=['en','de','es','fr'];
/** Another player, without a screen. */
async function player(name){
 const r=await fetch(api+'/api/session',{method:'POST',headers:{origin:api,'content-type':'application/json'},body:JSON.stringify({name})});if(!r.ok)throw new Error('oyuncu açılamadı '+r.status);
 const cookie=r.headers.getSetCookie()[0].split(';')[0],call=async(where,body)=>{const a=await fetch(api+'/api/'+where,{method:body?'POST':'GET',headers:{origin:api,cookie,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),v=await a.json();if(!a.ok)throw new Error(where+' '+a.status+' '+v.error);return v;};
 return {cookie,call};
}
/** Where a word stands on a board the way a player reads it: a straight line in any of eight directions. */
function lookup({grid,targets},id){
 const word=[...targets.find(t=>t.id===id).text],n=grid.length;
 for(let y=0;y<n;y++)for(let x=0;x<grid[0].length;x++)for(const [dy,dx] of [[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,-1],[-1,1]])if(word.every((c,i)=>grid[y+dy*i]?.[x+dx*i]===c))return {a:[y,x],b:[y+dy*(word.length-1),x+dx*(word.length-1)]};
 throw new Error('kelime tahtada yok: '+word.join(''));
}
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
 const click=async(sel,text='')=>{const ok=await page.evaluate(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(x=>x.checkVisibility()&&(x.textContent+' '+(x.getAttribute('aria-label')??'')).includes(${JSON.stringify(text)})).sort((a,b)=>(b.textContent.trim()===${JSON.stringify(text)})-(a.textContent.trim()===${JSON.stringify(text)}))[0];e?.click();return !!e;})()`);if(!ok)throw new Error(`${lang}: bulunamadı ${sel} ${text}`);await sleep(420);};
 try{for(const width of widths.split(',')){
  const [w,h,insets]=SIZES[width];await page.viewport(w,h,2,insets);
  const shot=async(name,edge=w<340?4:6)=>{await sleep(260);await page.screenshot(`${out}/${lang}-${width}-${name}.png`);if(name==='31-geri-sayim')return;// The board under the countdown is not on show yet.
   const rows=[...await page.evaluate(`(${textAudit})(${edge},${lang==='tr'})`),...(await page.evaluate(`(${ratioAudit})(${JSON.stringify(insets)})`)).map(x=>x.kind+': '+x.text+' '+(x.detail??''))];
   for(const row of rows){if(/^düzensiz boy: I |^yazı düğmeye değiyor: (K|.*2\/4) /.test(row)&&/oda|mac/.test(name)||/^kartından taşıyor: \d+ |^(kenar kayması|asimetrik kenar): /.test(row)&&/^(32-mac|56-|62-)/.test(name)||/^kartından taşıyor: [^·]{1,12} \(-?\d px\)$/.test(row)&&/-sonuc$/.test(name))continue;/* The seat's breathing ring and its small flag button; the label centred under a round result button. */bad++;console.log(`${lang} ${width} ${name} · ${row}`);}};
  const step=async(name,work)=>{if(process.env['YALNIZ']&&!new RegExp(process.env['YALNIZ']).test(name))return false;try{await work();await shot(name);return true;}catch(error){bad++;await page.screenshot(`${out}/${lang}-${width}-${name}-HATA.png`).catch(()=>{});console.log(`${lang} ${width} ${name} · HATA ${String(error.message??error).slice(0,160)}`);}};
  if(process.env['DUNYA']){
   const [from,to]=process.env['DUNYA'].split('-').map(Number),size=w=>w<53?6:20,first=w=>w<53?(w-1)*6:312+(w-53)*20;
   for(let w=from;w<=(to??from);w++){const before=first(w),last=size(w)-1;
    await step(`d${w}-ana`,()=>open(upto(before+Math.min(4,last-2))));await step(`d${w}-ilk`,async()=>{await open(upto(before));await click('.stage-play');});
    await step(`d${w}-orta`,async()=>{await open(upto(before+Math.round(last*.8)));await click('.stage-play');});await step(`d${w}-son`,async()=>{await open(upto(before+last));await click('.stage-play');});}
   const all=first(to??from)+size(to??from);await step('harita',async()=>{await open(upto(all-3));await click('.berrak-orbit');});await step('album',async()=>{await open(upto(all-3));await click('.berrak-shortcut:nth-of-type(3)');});
   continue;
  }
  await step('01-ilk',()=>open(null));
  await step('02-ana',()=>open(upto(17)));
  await step('03-ayarlar',()=>click('.settings-trigger'));
  await step('04-harita',async()=>{await open(upto(57));await click('.berrak-orbit');});
  await step('05-bolumler',()=>click('.map-actions .kt-secondary'));
  await step('06-sandik',async()=>{await open(upto(57));await click('.berrak-shortcut:nth-of-type(2)');});
  await step('07-album',async()=>{await open(upto(57));await click('.berrak-shortcut:nth-of-type(3)');});
  await step('08-pasaport',async()=>{await open(upto(57));await click('.berrak-profile');});
  await step('09-madalya',()=>click('[role=tab]:nth-of-type(2)'));
  await step('10-ana-fener',()=>open(upto(57)));
  await step('11-fener',()=>click('.stage-play'));
  await step('12-bilmece',async()=>{await open(upto(13));await click('.stage-play');});
  await step('13-buz',async()=>{await open(upto(150));await click('.stage-play');});
  await step('14-balon',async()=>{await open(upto(lang==='tr'?316:158));await click('.stage-play');});
  // A real word that is not on the list goes to the jar; the notebook keeps it.
  const fixture=name=>JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings','--import','./scripts/i18n/dil-kancasi.mjs',`scripts/visual/${name}-fixture.ts`],{encoding:'utf8',env:{...process.env,KT_DIL:lang}}));
  const draw=async([a,b])=>{const line=await page.evaluate(`(([a,b])=>{const at=c=>{const r=document.querySelector('[data-cell="'+c.join()+'"]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};return [at(a),at(b)];})(${JSON.stringify([a,b])})`);
   await page.touch(Array.from({length:14},(_,i)=>[0,1].map(k=>line[0][k]+(line[1][k]-line[0][k])*i/13)));};
  const jar=fixture('kavanoz')[0];
  await step('15-kavanoz',async()=>{await open(upto(jar.number-1));await click('.stage-play');await sleep(900);
   await draw([jar.a,jar.b]);await sleep(60);
   if(!await page.evaluate(`document.querySelector('.board-action-notice')?.textContent.includes(${JSON.stringify(jar.word)})`))throw new Error('kavanoz kelimesi tanınmadı: '+jar.word);});
  await step('16-kavanoz-defter',async()=>{const kept=await page.evaluate(`localStorage.getItem('kt-kavanoz-v1')`);if(!kept?.includes(jar.word))throw new Error('kavanozda yok: '+kept);
   await open(upto(57),{'kt-kavanoz-v1':kept});await click('.berrak-profile');await sleep(500);if(!await page.evaluate(`(()=>{const b=document.querySelector('img[src*="/defter-"]')?.closest('button');b?.click();return !!b;})()`))throw new Error('defter satırı yok');await sleep(300);await page.evaluate(`document.querySelector('.notebook-jar').scrollIntoView({block:'end'})`);});
  // Wind: the first word turns the page over; the second one is drawn where it lies now.
  await step('18-ruzgar',async()=>{const w=fixture('ruzgar');await open(upto(w.number-1));await click('.stage-play');await sleep(900);
   await page.evaluate(`document.querySelector('.mechanic-guide footer button,.mechanic-guide .button.primary')?.click()`);await sleep(500);
   const letters=()=>page.evaluate(`[...document.querySelectorAll('[data-cell]')].map(c=>c.textContent).join('')`),before=await letters();
   await draw(w.first);await sleep(2200);if(await letters()===before)throw new Error('rüzgâr sayfayı çevirmedi');
   await draw(w.second);await sleep(1400);const found=await page.evaluate(`document.querySelectorAll('.board-ink [data-stroke]').length`);if(found!==2)throw new Error('çevrilen sayfada ikinci kelime bulunamadı');});
  // Nobody finds a word for 25 seconds: the hint button lights up on its own.
  await step('19-isik',async()=>{await open(upto(13+1));await click('.stage-play');await sleep(900);for(let i=0;i<270&&!await page.evaluate(`!!document.querySelector('.hint-button[data-nudge]')`);i++)await sleep(100);await sleep(250);
   if(!await page.evaluate(`!!document.querySelector('.hint-button[data-nudge]')`))throw new Error('ipucu ışığı yanmadı');});
  // Back after a break: the swallow greets the player and names the chapter that waits.
  await step('17-donus',()=>open({...upto(57),calendar:{days:['2026-11-30'],opened:[],spent:[]}}));
  const T=s=>{if(lang==='tr')return s;const row=table[s];if(!row)throw new Error('katalogda yok: '+s);return row[ORDER.indexOf(lang)];};
  // Stories, free play, clue hunt and practice need no server.
  const games=async()=>{await open(upto(57));await click('.berrak-shortcut',T('Oyunlar'));await sleep(500);};
  const board=async()=>{for(let i=0;i<60&&!await page.evaluate(`!!document.querySelector('.letter-board [data-cell]')`);i++)await sleep(100);if(!await page.evaluate(`!!document.querySelector('.letter-board [data-cell]')`))throw new Error('tahta gelmedi');await sleep(900);};
  await step('47-hikayeler',async()=>{await games();await click('.games-window button',T('Hikâyeler'));await sleep(700);});
  await step('48-hikaye',async()=>{await games();await click('.games-window button',T('Hikâyeler'));await sleep(500);await click('.story-card-grid button');await board();});
  await step('49-serbest',async()=>{await games();await click('.games-window button',T('Serbest oyun'));await sleep(700);});
  await step('50-serbest-acik',()=>click('.free-theme-list button'));
  await step('51-serbest-oyun',async()=>{await games();await click('.games-window button',T('Serbest oyun'));await sleep(500);await click('.free-theme-list button');await sleep(500);
   await page.evaluate(`[...document.querySelectorAll('dialog[open]')].pop()?.querySelector('.kt-row')?.click()`);await board();});
  await step('52-ipucu-avi',async()=>{await games();await click('.games-window button',T('İpucu avı'));await sleep(500);});
  await step('53-ipucu-avi-oyun',async()=>{await games();await click('.games-window button',T('İpucu avı'));await sleep(400);await click('.riddle-shelf .kt-hero');await board();});
  await step('54-alistirma',async()=>{await games();await click('.games-window button',T('Alıştırma'));await board();});
  await step('55-hikaye-albumu',async()=>{const stories=fixture('hikaye');await open({...upto(57),saves:{...upto(57).saves,...stories}});await click('.berrak-shortcut:nth-of-type(3)');await sleep(500);
   await page.evaluate(`document.querySelector('.story-album')?.scrollIntoView({block:'center'})`);if(!await page.evaluate(`!!document.querySelector('.story-album')`))throw new Error('hikâye albümü yok');});
  await step('56-hizli-tur-oyun',async()=>{await games();await click('.games-window button',T('Hızlı tur'));await sleep(600);await click('.entrance-go');await board();await sleep(3600);});
  await step('57-bonus-oyun',async()=>{await games();await click('.games-window button',T('Bonus turları'));await sleep(600);await click('.bonus-library .kt-row');await board();await sleep(500);});
  // Every side game played to its end: the board, the last word and what the player is offered next.
  const side=['58','59','60','61','62','63'].some(n=>!process.env['YALNIZ']||new RegExp(process.env['YALNIZ']).test(n))?fixture('yan'):{};
  const onBoard=word=>page.evaluate(`(word=>{const cell=(r,c)=>document.querySelector('[data-cell="'+r+','+c+'"]')?.textContent.trim()[0],all=[...document.querySelectorAll('[data-cell]')].map(e=>e.dataset.cell.split(',').map(Number));
   for(const [r,c] of all)for(const [y,x] of [[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,-1],[-1,1]])if([...word].every((letter,i)=>cell(r+y*i,c+x*i)===letter))return [[r,c],[r+y*(word.length-1),c+x*(word.length-1)]];return null;})(${JSON.stringify(word)})`);
  const find=async(word,pause=420)=>{const line=await onBoard(word);if(!line)throw new Error('tahtada yok: '+word);await draw(line);await sleep(pause);};
  const outcome=async()=>{for(let i=0;i<80&&!await page.evaluate(`!!document.querySelector('.achievement-modal[open],dialog.scene-result[open]')`);i++)await sleep(100);if(!await page.evaluate(`!!document.querySelector('.achievement-modal[open],dialog.scene-result[open]')`))throw new Error('sonuç gelmedi');await sleep(2600);};
  const listed=()=>page.evaluate(`[...document.querySelectorAll('.viewport-targets [data-word-label]')].map(e=>e.textContent.trim())`);
  await step('58-hikaye-sonuc',async()=>{await games();await click('.games-window button',T('Hikâyeler'));await sleep(500);await click('.story-card-grid button');await board();for(const word of side.hikaye)await find(word,700);await outcome();});
  await step('59-serbest-sonuc',async()=>{await games();await click('.games-window button',T('Serbest oyun'));await sleep(500);await click('.free-theme-list button');await sleep(500);
   await page.evaluate(`[...document.querySelectorAll('dialog[open]')].pop()?.querySelector('.kt-row')?.click()`);await board();for(const word of side.serbest)await find(word);await outcome();});
  await step('60-ipucu-avi-sonuc',async()=>{await games();await click('.games-window button',T('İpucu avı'));await sleep(400);await click('.riddle-shelf .kt-hero');await board();for(const word of side.bilmece)await find(word);await outcome();});
  await step('61-alistirma-sonuc',async()=>{await games();await click('.games-window button',T('Alıştırma'));await board();for(const word of side.alistirma)await find(word,900);await outcome();});
  await step('62-hizli-tur-seri',async()=>{await games();await click('.games-window button',T('Hızlı tur'));await sleep(600);await click('.entrance-go');await board();await sleep(3300);const words=await listed();for(const word of words.slice(0,3))await find(word,260);});
  // The clock runs on performance.now: the rest of the minute is skipped, not waited for.
  await step('63-hizli-tur-sonuc',async()=>{await page.evaluate(`{const now=performance.now.bind(performance);performance.now=()=>now()+58000;}`);await sleep(1500);for(let i=0;i<40&&!await page.evaluate(`!!document.querySelector('dialog[open]')`);i++)await sleep(100);await sleep(900);});
  if(api){
   const wait=async(test,what)=>{for(let i=0;i<120;i++){if(await page.evaluate(test))return;await sleep(100);}throw new Error(what+' gelmedi');};
   const named=async who=>{await open(upto(57));const at=who.cookie.indexOf('=');await page.send('Network.setCookie',{name:who.cookie.slice(0,at),value:who.cookie.slice(at+1),url,path:'/',secure:true,httpOnly:true,sameSite:'Lax'});await page.goto(url,300);await wait(`!!document.querySelector('.native-shell[data-ready="true"]')`,'ana ekran');await sleep(500);};
   const arena=async()=>{await click('.berrak-shortcut',T('Arena'));await wait(`!!document.querySelector('.arena-entrance')`,'Arena');await sleep(700);};
   const close=async()=>{await page.evaluate(`[...document.querySelectorAll('dialog[open]')].pop()?.querySelector('.kt-close,[data-close]')?.click()`);await sleep(350);};
   await step('20-arena-adsiz',async()=>{await open(upto(57));await arena();});
   await step('21-ad-sec',()=>click('.entrance-card.is-note'));
   const language=lang==='tr'?{}:{language:lang};let host,guest,room;
   const crew=async()=>{if(!host)[host,guest]=await Promise.all([player('Kaptan '+lang+width),player('Kuzey '+lang+width)]);await named(host);};
   await step('22-arena',async()=>{await crew();await arena();await wait(`!!document.querySelector('.entrance-card:not(.is-waiting)')`,'sıralama');});
   await step('23-arena-alt',()=>page.evaluate(`document.querySelector('.entrance-more')?.scrollIntoView({block:'end'})`));
   if(await step('24-kurallar',()=>click('.arena-entrance .kt-row',T('Kurallar'))))await close();
   if(await step('25-siralama',()=>click('.arena-entrance .kt-row',T('Sıralama'))))await close();
   if(await step('26-hafta',async()=>{await click('.entrance-card');await sleep(300);}))await close();
   await step('27-ozel-oda',async()=>{if(!await page.evaluate(`!!document.querySelector('.arena-entrance')`)){await crew();await arena();}await click('.entrance-pair button');});
   await step('28-oda',async()=>{await click('dialog[open] button',T('Özel oda aç'));await wait(`!!document.querySelector('.arena-lobby-code')`,'oda');});
   await step('29-oda-iki',async()=>{const mine=await host.call('game?action=room');room=await guest.call('game',{action:'enter',kind:'friend',mode:'group',code:mine.code,...language});if(room.language!==(language.language))throw new Error('oda dili '+room.language);await guest.call('game',{action:'ready',id:room.id,round:room.round,board:'shared'});await sleep(1500);});
   await step('30-oda-hazir',async()=>{await click('.arena-lobby-cta');await wait(`!!document.querySelector('.arena-lobby-cta.is-gold:not([disabled])')`,'başlat düğmesi');});
   await step('31-geri-sayim',()=>click('.arena-lobby-cta.is-gold'));
   await step('32-mac',async()=>{await wait(`!!document.querySelector('.letter-board')&&!document.querySelector('.countdown-stage')`,'tahta');await sleep(4200);
    room=await guest.call('game?action=room');const id=room.board.targets[0].id;await guest.call('game',{action:'claim',id:room.id,round:room.round,...lookup(room.board,id)});await guest.call('game',{action:'react',id:room.id,round:room.round,kind:'bravo'}).catch(()=>{});await sleep(900);});
   await step('33-mac-sonu',async()=>{for(const t of room.board.targets.slice(1)){await guest.call('game',{action:'claim',id:room.id,round:room.round,...lookup(room.board,t.id)});await sleep(120);}await wait(`!!document.querySelector('.arena-outcome-window')`,'sonuç');await sleep(1800);});
   await step('34-arkadaslar',async()=>{if(room)await host.call('game',{action:'leave',id:room.id,round:room.round}).catch(()=>{});await crew();await arena();await click('.entrance-pair button:nth-of-type(2)');await wait(`!!document.querySelector('.friends-window .kt-tiles')`,'arkadaşlar');await sleep(900);});
   await step('35-davet',async()=>{await click('.friends-window button',T('Davet gönder'));await sleep(900);});
   await step('36-meydan',async()=>{await crew();await arena();await click('.arena-entrance button',T('Meydan okuma'));await wait(`!!document.querySelector('.challenge-numbers')`,'bölümler');await sleep(500);});
   await step('37-meydan-oyun',async()=>{await click('.challenge-window .kt-hero,.challenge-window footer button,.challenge-window .kt-play');await wait(`!!document.querySelector('.letter-board')`,'tahta');await sleep(1200);});
   await step('38-gelen-davet',async()=>{await crew();const list=await guest.call('social?action=catalogue&frame=1&lastWorld=99'+(language.language?'&language='+language.language:'')),sent=await guest.call('social',{action:'create',chapterId:list.chapters[3].id,...language});await page.goto(url+'?meydan='+sent.code,300);await wait(`!!document.querySelector('.challenge-letter')`,'davet');await sleep(600);});
   await step('39-oyunlar',async()=>{await crew();await click('.berrak-shortcut',T('Oyunlar'));await sleep(700);});
   for(const [name,title] of [['40-hizli-tur','Hızlı tur'],['43-bonus','Bonus turları']])await step(name,async()=>{await crew();await click('.berrak-shortcut',T('Oyunlar'));await sleep(500);await click('button',T(title));await sleep(900);});
   // The dated extra chapters are Turkish only; they are asked from the server.
   if(lang==='tr'){
    const extras=async()=>{await crew();await click('.berrak-shortcut',T('Oyunlar'));await sleep(500);await click('.games-window button','Ek bölümler');await wait(`!!document.querySelector('.published-chapter-card:not([disabled])')`,'ek bölümler');await sleep(700);};
    await step('64-ek-bolumler',extras);
    await step('65-ek-bolum',async()=>{await extras();await click('.published-chapter-card:not([disabled])');await board();});
    await step('66-ek-bolum-sonuc',async()=>{for(const word of await listed())await find(word);await outcome();});
   }
   await step('41-pasaport',async()=>{await crew();await click('.berrak-profile');await sleep(700);});
   await step('42-defter',async()=>{await click('.profile-window .kt-row',T('Kelime defteri'));await sleep(900);});
   await step('44-gizlilik',async()=>{await crew();await click('.settings-trigger');await sleep(400);await click('dialog[open] button',T('Gizlilik ve veriler'));await sleep(500);});
   await step('45-hesap-sil',()=>page.evaluate(`[...document.querySelectorAll('dialog[open]')].pop().querySelector('[data-window-body],.kt-window-body,.kt-body')?.scrollTo(0,99999)`));
   // A guest who signs out loses every language's journey: it must ask first, and "Vazgeç" must keep it.
   await step('46-cikis',async()=>{await crew();await click('.berrak-profile');await sleep(700);await click('[role=tab]:nth-of-type(3)');await sleep(500);await click('.account-settings button',T('Bu profilden çıkış yap'));await sleep(500);
    if(!await page.evaluate(`!!document.querySelector('.kt-erasure-copy')`))throw new Error('çıkış sorulmadan yapıldı');});
  }
  // Every chapter title in the real band: one line, inside its own space (the board above has a word counter and a special badge).
  if(!process.env['YALNIZ']){await open(upto(3));await click('.stage-play');}// The titles are measured on a chapter's own band.
  const long=await page.evaluate(`(()=>{const h=document.querySelector('.target-topic.has-word-counter h1');if(!h)return ${JSON.stringify(process.env['YALNIZ']?[]:['band yok'])};const out=[];for(const {number,title,em,style,clues} of ${JSON.stringify(titles)}){if(clues)continue;h.removeAttribute('style');for(const [k,v] of Object.entries(style))h.style.setProperty(k,v);h.textContent=title;const r=document.createRange();r.selectNodeContents(h);const c=getComputedStyle(h),b=h.getBoundingClientRect(),q=r.getBoundingClientRect(),lines=new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size;if(lines>1||q.right>b.right-parseFloat(c.paddingRight)+1||q.left<b.left+parseFloat(c.paddingLeft)-1)out.push(number+' '+title+' · '+em+' em · '+lines+' satır · '+c.fontSize);}return out;})()`);
  for(const row of long){bad++;console.log(`${lang} ${width} başlık · ${row}`);}
 }}finally{await page.close();}
}
const queue=langs.split(',');await Promise.all([0,1].map(async()=>{for(let l;(l=queue.shift());)await run(l);}));
server.close();console.log(`ÖZET ${bad} bulgu`);process.exit(bad?1:0);
