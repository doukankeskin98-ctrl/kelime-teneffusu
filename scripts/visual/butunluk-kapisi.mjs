// Bütünlük kapısı (Claude, 25 Kasım 2026; Codex incelemesindeki dört eksik kapatıldı).
// - Ekran listesi sabittir (butunluk-ekranlar.json). Açılamayan ekran İHLALDİR, atlanmaz.
// - Ekranlar gerçek dokunmayla açılır; sonra klavye (Tab) ile odak ayrıca sınanır.
// - Her anahtar açık ve kapalı durumda ölçülür, sonra eski durumuna döndürülür.
// - Üst üste açılan pencerelerde en üstteki ölçülür.
// - İhlal varsa çıkış kodu 1. Örnek kayıt depodaki tahta-fixture.ts ile üretilir (118. bölüm, 117 bölüm bitmiş).
// Kullanım (depo kökünde, geliştirme sunucusu açıkken):
//   URL=http://127.0.0.1:5191/ OUT=../kanit/butunluk node scripts/visual/butunluk-kapisi.mjs
//   VIEWS=430-safari ONLY="Ayarlar" ... (yalnız adı eşleşen ekranlar; birkaçı | ile ayrılır)
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch,sleep} from './chrome.mjs';
import {releaseAcceptance} from './butunluk-kapsami.mjs';
import {ratioAudit} from './oran-denetimi.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const base=process.env.URL??'http://127.0.0.1:5191/';
const out=path.resolve(process.env.OUT??'butunluk-kapisi');mkdirSync(out,{recursive:true});
const manifesto=JSON.parse(readFileSync(path.join(here,'butunluk-ekranlar.json'),'utf8'));
const SCREENS=manifesto.filter(s=>(!process.env.ONLY||process.env.ONLY.split('|').some(part=>s.ad.includes(part)))&&(!process.env.SURFACES_ONLY||s.surface));
const VIEWS=[
 {name:'430-safari',w:430,h:775,insets:{top:0,bottom:0,left:0,right:0}},
 {name:'393-uygulama',w:393,h:852,insets:{top:59,bottom:34,left:0,right:0}},
 {name:'320',w:320,h:568,insets:{top:20,bottom:0,left:0,right:0}},
 // Tablets and the unfolded phone are measured when named: VIEWS=ipad-dik,ipad-yatay,duo-ic
 {name:'ipad-dik',w:820,h:1180,insets:{top:24,bottom:20,left:0,right:0},asked:true},
 {name:'ipad-yatay',w:1180,h:820,insets:{top:24,bottom:20,left:0,right:0},asked:true},
 {name:'duo-ic',w:951,h:669,insets:{top:24,bottom:21,left:0,right:0},asked:true},
].filter(v=>process.env.VIEWS?process.env.VIEWS.split(',').includes(v.name):!v.asked);
// buttonKinds 9 (0.9.2; 0.9.0–0.9.1 shipped with 13): white round icon, plain row, home orbit on the
// scene, green play, white secondary, soft tile, purple primary, swatch/chip selected (2 px ring),
// round purple hint. 0.14 adds one: the home screen's big play pill. Any further look fails the gate.
const LIMIT={toggleKinds:1,headKinds:1,buttonKinds:10,fontSizesPerScreen:7};
if (!VIEWS.length || !SCREENS.length) throw new Error('Ölçülecek ekran veya görünüm bulunamadı.');
const fx=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--experimental-transform-types','--no-warnings',path.join(here,'tahta-fixture.ts'),'118'],{encoding:'utf8',maxBuffer:1e8}));
fx.progress.sound=true; // anahtarlar açık durumda başlar; kapı her birini kapatıp yeniden açar

const LABEL=`(b=>(b.getAttribute('aria-label')||b.textContent).replace(/\\s+/g,' ').trim())`;
const findJS=re=>`(()=>{const root=[...document.querySelectorAll('dialog[open]')].pop()||document;const re=new RegExp(${JSON.stringify(re)},'u');
 const b=[...root.querySelectorAll('button,a,[role=button],[role=tab],[role=switch]')].find(b=>b.getClientRects().length&&!b.disabled&&re.test(${LABEL}(b)));
 if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`;
const AUDIT=`(()=>{const root=[...document.querySelectorAll('dialog[open]')].pop()||document.querySelector('.native-shell')||document.body;
 const px=v=>parseFloat(v)||0;const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.opacity!=='0'};
 const ring=e=>{const c=getComputedStyle(e);return (c.outlineStyle!=='none'&&px(c.outlineWidth)>0)||/0px 0px 0px [1-9]/.test(c.boxShadow)};
 const track=el=>{const r=el.getBoundingClientRect();if(r.width<=90&&r.height<=48&&r.width>=r.height*1.3)return el;
  return [...el.querySelectorAll('*')].find(k=>{const kr=k.getBoundingClientRect();return kr.width>=24&&kr.width<=80&&kr.height>=14&&kr.height<=44&&kr.width>=kr.height*1.3&&px(getComputedStyle(k).borderRadius)>=8})||null};
 const toggles=[...new Set([...root.querySelectorAll('[role=switch],.switch,.kt-toggle,input[type=checkbox]')].filter(vis).map(e=>e.closest('[role=switch],[aria-checked],[aria-pressed]')||e))].map(ctrl=>{const el=track(ctrl);if(!el)return null;
  const rr=el.getBoundingClientRect(),c=getComputedStyle(el),a=getComputedStyle(el,'::after');let over=false;
  if(a.content!=='none'){const tx=a.transform&&a.transform!=='none'?new DOMMatrix(a.transform).m41:0;const L=px(a.left)+tx,W=px(a.width);if(L+W>rr.width+0.5||L<-0.5)over=true}
  for(const k of el.children){const kr=k.getBoundingClientRect();if(kr.width&&(kr.right>rr.right+0.5||kr.left<rr.left-0.5))over=true}
  const st=ctrl.getAttribute('aria-checked')??ctrl.getAttribute('aria-pressed')??String(ctrl.checked);
  return {id:${LABEL}(ctrl).slice(0,40),title:ctrl.querySelector('.kt-label > b')?.textContent.trim()||null,on:st==='true',w:Math.round(rr.width),h:Math.round(rr.height),bg:c.backgroundColor,border:c.borderTopWidth+' '+c.borderTopColor,knobOverflow:over}}).filter(Boolean);
 const heads=[...root.querySelectorAll('h1,h2')].filter(vis).map(h=>{const c=getComputedStyle(h);return {t:h.textContent.trim().slice(0,30),s:[c.fontWeight,c.textAlign,c.textTransform,c.color,c.fontFamily.split(',')[0]].join(' / '),size:c.fontSize}});
 // Odak halkası: yalnız odaktaki öğe sayılır (tasarım gereği çerçeveli öğeler halka değildir).
 const rings=[...root.querySelectorAll(':focus')].filter(e=>vis(e)&&ring(e)).map(e=>e.tagName+' '+${LABEL}(e).slice(0,24));
 const buttonControls=[...root.querySelectorAll('button,a.button,[role=button]')].filter(vis);
 // Pictures one can tap (a map pin, a sticker, a stamp, a medal, a door, the passport photo,
 // a world to challenge, the sheet with this week's places) are objects
 // of their own page, not control looks.
 const picture=b=>b.matches('.map-pin,.game-door,.album-card,.album-grid>button,.passport-photo,.stamp-grid>button,.medal-strip>button,.word-card-mini,.notebook-slot,.challenge-worlds>button,.entrance-card,.season-tile');
 const buttons=buttonControls.filter(b=>!picture(b)).map(b=>{const c=getComputedStyle(b);return [c.backgroundImage!=='none'?c.backgroundImage.slice(0,40):c.backgroundColor,px(c.borderTopWidth)?c.borderTopWidth+' '+c.borderTopColor:'0',c.borderRadius].join('|')});
 const buttonSamples=Object.fromEntries([...new Set(buttons)].map(signature=>{
  const controls=buttonControls.filter(b=>!picture(b)),index=buttons.indexOf(signature),b=controls[index];return [signature,{label:${LABEL}(b).slice(0,45),classes:b.className,role:b.getAttribute('role')||b.tagName.toLowerCase()}];
 }));
 const gaps=[...root.querySelectorAll('.kt-group,[data-kt-group]')].flatMap(g=>{const k=[...g.querySelectorAll(':scope > *, :scope > * > section, :scope > * > .kt-row')].filter(vis).map(x=>x.getBoundingClientRect()).sort((a,b)=>a.top-b.top);const o=[];for(let i=1;i<k.length;i++){const d=k[i].top-k[i-1].bottom;if(d>8)o.push(Math.round(d))}return o});
 const empties=[...root.querySelectorAll('div,li,section')].filter(e=>{if(!vis(e))return false;const r=e.getBoundingClientRect();if(r.height<10||r.width<120)return false;const c=getComputedStyle(e);return (c.borderTopWidth!=='0px'||c.backgroundColor!=='rgba(0, 0, 0, 0)')&&!e.textContent.trim()&&!e.querySelector('svg,img,canvas,input,button,picture')}).length;
 const texts=[...root.querySelectorAll('*')].filter(e=>vis(e)&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
 const sizes=[...new Set(texts.map(e=>getComputedStyle(e).fontSize))];
 const typeSamples=Object.fromEntries(sizes.map(size=>[size,texts.filter(e=>getComputedStyle(e).fontSize===size).slice(0,4).map(e=>e.textContent.trim().slice(0,30))]));
 // A page the player pans (the map) lies inside its own scroller, which itself must stay on the screen.
 const panned=e=>{for(let p=e.parentElement;p&&p!==root;p=p.parentElement)if(/auto|scroll/.test(getComputedStyle(p).overflowX)&&p.scrollWidth>p.clientWidth+1){const r=p.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;}return false;};
 // A wordless ornament (light rays, clouds) may swing past the edge when an on-screen frame clips it. Anything with words or a control still counts.
 const ornament=e=>{if(e.textContent.trim()||e.matches('button,a,input,img,[role]')||!e.closest('[aria-hidden="true"]'))return false;for(let p=e.parentElement;p&&p!==root;p=p.parentElement)if(/hidden|clip/.test(getComputedStyle(p).overflowX)){const r=p.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;}return false;};
 const overflowX=[...root.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return vis(e)&&r.width>0&&(r.right>innerWidth+1||r.left<-1)&&!panned(e)&&!ornament(e)}).map(e=>e.tagName+'.'+e.className.toString().slice(0,20)).slice(0,5);
 const settings=root.dataset.ktSurface==='settings'?{
  sections:[...root.querySelectorAll('.kt-section')].map(section=>({
   title:section.querySelector('h3')?.textContent,
   rows:[...section.querySelectorAll('.kt-group > .kt-row,.kt-group > .game-disclosure > button')].filter(vis).map(row=>row.querySelector('b')?.textContent.trim()||'' )
  })),
  expanded:[...root.querySelectorAll('[aria-expanded=true]')].filter(vis).map(e=>e.querySelector('b')?.textContent.trim()||e.textContent.trim()),
  footer:[...root.querySelectorAll('footer button')].filter(vis).map(e=>e.getAttribute('aria-label')||e.textContent.trim()),
  notice:root.querySelector('.kt-notice')?.textContent.trim()||'',
  footerBottom:Math.round(root.querySelector('footer')?.getBoundingClientRect().bottom||0),
  viewportHeight:innerHeight,
 }:null;
 return {settings,typeSamples,buttonSamples,surface:root.dataset.ktSurface??null,context:root.dataset.ktContext??null,dialog:!![...document.querySelectorAll('dialog[open]')].pop(),toggles,heads,rings,buttons,gaps,empties,sizes:sizes.length,overflowX}})()`;

// Another project on the same port would only show up as forty unopened screens; say so at once.
if(!(await (await fetch(base)).text()).includes('Kelime Teneffüsü'))throw new Error(base+' bu oyunun sunucusu değil.');
const page=await launch({port:Number(process.env.CHROME_PORT??0)});
// IRI=1 opens the game in large text, AZ=1 with reduced motion.
const comfort=process.env.IRI||process.env.AZ?JSON.stringify({largeText:!!process.env.IRI,reduceMotion:!!process.env.AZ}):'';
const rows=[],errors=[];
// League and friends look different once the player has a name: one local guest per run opens them.
let member='';
async function signIn(){
 if(!member){const origin=new URL(base).origin,r=await fetch(origin+'/api/session',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({name:'Kapı'})});
  if(!r.ok)throw new Error('Misafir açılamadı: '+r.status);member=r.headers.getSetCookie()[0].split(';')[0];}
 const at=member.indexOf('=');await page.send('Network.setCookie',{name:member.slice(0,at),value:member.slice(at+1),url:new URL(base).origin,path:'/',secure:true,httpOnly:true,sameSite:'Lax'});
}
// What VoiceOver would say: every control and picture that is not hidden from it needs words, not a symbol.
const SPOKEN=new Set(['button','link','switch','tab','checkbox','radio','textbox','searchbox','combobox','slider','dialog','image','img','progressbar','menuitem']);
async function spokenNames(){
 await page.send('Accessibility.enable');const {nodes}=await page.send('Accessibility.getFullAXTree');
 return [...new Set(nodes.filter(n=>!n.ignored&&SPOKEN.has(n.role?.value)&&!/[\p{L}\p{N}]/u.test(n.name?.value??'')).map(n=>`${n.role.value} "${n.name?.value??''}" #${n.backendDOMNodeId}`))].slice(0,6);
}
// With "Hareketi azalt" on, nothing may keep moving or travel: short fades are fine.
const MOVING=`(()=>[...new Set(document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.target?.isConnected).filter(a=>{
 const t=a.effect.getComputedTiming(),k=a.effect.getKeyframes();const travels=k.some(f=>['transform','translate','rotate','scale','left','top','strokeDashoffset','offsetDistance','backgroundPosition'].some(p=>f[p]&&f[p]!=='none'));
 return t.duration>1&&(t.iterations===Infinity||travels&&t.duration>250);}).map(a=>(a.animationName||a.transitionProperty||'web')+' '+(a.effect.target.className?.baseVal??a.effect.target.className??a.effect.target.tagName).toString().split(' ')[0]))].slice(0,6))()`;
// `gun` opens a screen on another day; `mevsim` lists the finished windows of the season calendar.
const {seasonChapter,SEASON_EVENTS}=await import(new URL('../../lib/game/season.ts',import.meta.url));
const seasonSave=windows=>({[SEASON_EVENTS[0].id]:Object.fromEntries(windows.map(n=>[n,{f:seasonChapter(SEASON_EVENTS[0],n).board.targets.map((_,i)=>i),h:0,e:60}]))});
async function fresh(v,{uye,gun,mevsim}){await page.viewport(v.w,v.h,2,v.insets);await page.freshContext();if(uye)await signIn();
 const progress=mevsim?{...fx.progress,seasons:seasonSave(mevsim)}:fx.progress;
 // Lives as long as this fresh browser context, so later reloads stay on the same day.
 if(gun)await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`{const D=Date,off=${Date.parse(gun+'T09:00:00Z')}-D.now();globalThis.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off);}static now(){return D.now()+off;}};}`});
 const {identifier}=await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`if(window===top){localStorage.setItem(${JSON.stringify(fx.key)},${JSON.stringify(JSON.stringify(progress))});${comfort?`localStorage.setItem('kt-comfort-v1',${JSON.stringify(comfort)});`:''}}`});
 await page.goto(base,1800);await page.send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
 for(let i=0;i<40;i++){if(await page.evaluate(`!!document.querySelector('.native-shell[data-ready="true"]')`))break;await sleep(100);}}
async function tap(re){
 let p=await page.evaluate(findJS(re));
 for(let attempt=0;!p&&attempt<12;attempt++){await sleep(125);p=await page.evaluate(findJS(re));}
 if(!p)return false;await page.touch([p]);await sleep(450);
 // Only the first-visit mechanic guide is incidental to a catalogue path.
 const guideButton=await page.evaluate(`(()=>{const top=[...document.querySelectorAll('dialog[open]')].pop();if(!top?.matches('.mechanic-guide'))return null;const b=[...top.querySelectorAll('button')].find(el=>el.textContent.trim()==='Anladım');if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
 if(guideButton){await page.touch([guideButton]);await sleep(300);}
 return true;}
for(const v of VIEWS)for(const s of SCREENS){
 const tag=`${v.name} · ${s.ad}`;await fresh(v,s);let ok=true;
 for(const re of s.yol){if(!await tap(re)){ok=false;break;}}
 if(!ok){errors.push(`${tag}: AÇILAMADI`);console.log('✗',tag,'açılamadı');continue;}
 await sleep(300);
 if(s.challengeForm){
  const settled="!!document.querySelector('.challenge-window .challenge-numbers button,.challenge-window .bird-state')";
  for(let attempt=0;attempt<30&&!await page.evaluate(settled);attempt++)await sleep(100);
 }
 // Safari, dokunmayla açılan pencerede kodla odaklanan başlığın halkasını gösterir; Chrome göstermez.
 // Bu yüzden odaktaki başlığa :focus ve :focus-visible zorlanır ve halka çizilip çizilmediği ölçülür.
 const safariRing=await (async()=>{const marked=await page.evaluate(`(()=>{const a=document.activeElement;if(!a||a===document.body)return false;if(a.matches('button,a,input,select,textarea,[role=button],[role=tab],[role=switch]'))return false;a.setAttribute('data-kapi-odak','1');return true})()`);
  if(!marked)return null;try{await page.send('DOM.enable');await page.send('CSS.enable');const {root}=await page.send('DOM.getDocument',{depth:1});const {nodeId}=await page.send('DOM.querySelector',{nodeId:root.nodeId,selector:'[data-kapi-odak]'});
   await page.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['focus','focus-visible']});
   const r=await page.evaluate(`(()=>{const e=document.querySelector('[data-kapi-odak]');const c=getComputedStyle(e);const v=(c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0)||/0px 0px 0px [1-9]/.test(c.boxShadow);return v?e.tagName+' '+e.textContent.trim().slice(0,20):''})()`);
   await page.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});await page.evaluate(`document.querySelector('[data-kapi-odak]')?.removeAttribute('data-kapi-odak')`);return r||null;}catch(err){return 'ölçülemedi: '+String(err).slice(0,60)}})();
 const a=await page.evaluate(AUDIT);
 a.oran=await page.evaluate(`(${ratioAudit})(${JSON.stringify(v.insets)})`);
 a.okuyucu=await spokenNames();
 if(process.env.AZ)a.hareket=await page.evaluate(MOVING);
 if(s.challengeForm){
  a.challengeForm=await page.evaluate(`(()=>{
   const box=document.querySelector('.challenge-window'),shelf=box?.querySelector('.challenge-worlds'),chosen=shelf?.querySelector('[aria-pressed=true]');
   const picture=chosen?.querySelector('img'),r=chosen?.getBoundingClientRect(),play=box?.querySelector('.kt-foot .kt-play'),pr=play?.getBoundingClientRect();
   return {worlds:shelf?.children.length??0,artLoaded:!!picture?.naturalWidth,
    chosenVisible:!!r&&r.width>60&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,
    chapters:box?.querySelectorAll('.challenge-numbers button').length??0,picked:box?.querySelectorAll('.challenge-numbers [aria-pressed=true]').length??0,
    playable:!!play&&!play.disabled&&pr.width>0&&pr.bottom<=innerHeight};
  })()`);
 }
 if(s.heading && (!a.dialog||a.heads[0]?.t!==s.heading))errors.push(tag+': beklenen başlık açılmadı ('+s.heading+')');
 const file=`${v.name}-${s.ad.replace(/[^\p{L}\p{N}]+/gu,'_').slice(0,60)}.png`;await page.screenshot(path.join(out,file));
 // Her anahtar: ters çevir, ölç, geri çevir.
 const flipped=[];
 // Anahtarın notu durumla değişir (ör. Arena 'Ortak tahta'); eşleştirme sıradan ve başlıktan yapılır.
 // Başlığı olmayan eski anahtarlarda adın ilk 16 harfi kullanılır.
 for(const [i,t] of a.toggles.entries()){const re='^'+(t.title??t.id.slice(0,16)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  if(!await tap(re)){errors.push(`${tag}: anahtar "${t.id}" dokunulamadı`);continue;}
  const b=await page.evaluate(AUDIT);const t2=b.toggles[i];
  if(!t2||t2.on===t.on)errors.push(`${tag}: anahtar "${t.id}" durum değiştirmedi`);else flipped.push(t2);
  if(!await tap(re)||!await page.evaluate(AUDIT).then(result=>result.toggles[i]?.on===t.on)){
   errors.push(`${tag}: anahtar "${t.id}" önceki durumuna dönmedi`);
  }}
 // Klavye: Tab ile gelen odak görünür olmalı.
 await page.key('Tab');await sleep(120);
 const kb=await page.evaluate(`(()=>{const a=document.activeElement;if(!a||a===document.body)return {none:true};const c=getComputedStyle(a);return {vis:a.matches(':focus-visible')&&(c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0||c.boxShadow!=='none'),tag:a.tagName}})()`);
 const row={view:v.name,ad:s.ad,file,safariRing,...a,toggles:[...a.toggles,...flipped],keyboard:kb};rows.push(row);
 const e=[];
 if(a.challengeForm){
  const f=a.challengeForm;
  if(!(f.worlds>1&&f.artLoaded))e.push('meydan okuma dünyaları resimleriyle görünmeli');
  if(!f.chosenVisible)e.push('seçili dünya açılışta kaydırmadan görünmeli');
  if(!(f.chapters>0&&f.picked===1&&f.playable))e.push('seçili dünyanın bölümleri ve etkin oyna düğmesi görünmeli');
 }
 if(a.rings.length)e.push(`dokunmayla açılışta görünen odak halkası: ${a.rings.join(', ')}`);
 if(safariRing)e.push(`Safari'de başlıkta odak halkası: ${safariRing}`);
 if(kb.none)e.push('Tab ile odaklanacak öğe yok');else if(!kb.vis)e.push(`Tab odağı görünmüyor (${kb.tag})`);
 if(row.toggles.some(t=>t.knobOverflow))e.push('anahtar topuzu izden taşıyor');
 if(a.gaps.length)e.push(`grup içi boşluk ${a.gaps.join(',')} px`);
 if(a.empties)e.push(`${a.empties} içi boş çerçeve`);
 if(a.overflowX.length)e.push(`ekrandan taşan öğe: ${a.overflowX.join(', ')}`);
 for(const o of a.oran)e.push(`${o.kind}: ${o.text} (${o.detail})`);
 if(a.okuyucu.length)e.push(`ekran okuyucuda adsız: ${a.okuyucu.join(', ')}`);
 if(a.hareket?.length)e.push(`hareketi azaltınca kıpırdayan: ${a.hareket.join(', ')}`);
 if(a.sizes>LIMIT.fontSizesPerScreen)e.push(`${a.sizes} yazı boyu (en çok ${LIMIT.fontSizesPerScreen})`);
 for(const x of e)errors.push(`${tag}: ${x}`);
 console.log(e.length?'✗':'✓',tag,e.join(' | '));
}
// Bütün oyunda tür sayıları (boy başına). `sahne`: ana ekranın dünya adı gibi manzaraya yazılan başlık.
for(const v of VIEWS){const r=rows.filter(x=>x.view===v.name);
 const toggleKinds=new Set(r.flatMap(x=>x.toggles.map(t=>`${t.w}x${t.h}`))).size;
 const onColors=new Set(r.flatMap(x=>x.toggles.filter(t=>t.on).map(t=>t.bg))).size,offColors=new Set(r.flatMap(x=>x.toggles.filter(t=>!t.on).map(t=>t.bg))).size;
 const heads=new Set(r.filter(x=>x.dialog&&x.heads[0]&&!SCREENS.find(s=>s.ad===x.ad)?.sahne).map(x=>x.heads[0].s)).size;
 const buttons=new Set(r.flatMap(x=>x.buttons)).size;
 const sum={view:v.name,ekran:r.length,anahtarBoyu:toggleKinds,anahtarAcikRenk:onColors,anahtarKapaliRenk:offColors,baslik:heads,dugme:buttons};
 console.log('ÖZET',JSON.stringify(sum));rows.push({ozet:sum});
 if(toggleKinds>LIMIT.toggleKinds||onColors>1||offColors>1)errors.push(`${v.name}: ${toggleKinds} anahtar boyu, ${onColors} açık rengi, ${offColors} kapalı rengi (her biri 1 olmalı)`);
 if(heads>LIMIT.headKinds)errors.push(`${v.name}: ${heads} pencere başlığı türü (1 olmalı)`);
 if(buttons>LIMIT.buttonKinds)errors.push(`${v.name}: ${buttons} düğme görünümü (en çok ${LIMIT.buttonKinds})`);
}
const release=releaseAcceptance(manifesto,VIEWS.map(v=>v.name),rows,errors);
writeFileSync(path.join(out,'butunluk-kapisi.json'),JSON.stringify({rows,errors,release},null,1));
await page.close();
console.log(`\n${rows.filter(r=>!r.ozet).length} ekran ölçüldü, ${errors.length} ihlal.`);
if(process.env.KAPSAM==='0.58.3'){
 console.log('0.58.3', JSON.stringify(release));
 process.exitCode=release.errors.length?1:0;
}else{
 const full=!process.env.ONLY&&!process.env.SURFACES_ONLY;
 // 0.9.1: the two Günlük screens left with the hidden daily puzzle (53 → 51).
 // 0.14: the passport's account page and the word notebook are screens of their own (51 → 53).
 // Then the weekly league (54), and the league and friends as a named player sees them (56).
 // 0.14: the season calendar: home, calendar, two touched windows, its chapter and the album (62).
 const incomplete=full && (SCREENS.length!==62 || rows.filter(r=>r.ad).length!==VIEWS.length*SCREENS.length);
 process.exitCode=errors.length||incomplete||(full&&release.errors.length)?1:0;
}
