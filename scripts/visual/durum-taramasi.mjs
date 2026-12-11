// Paint audit for states a fresh profile never reaches: hard and riddle chapters, stamped
// calendar, chest ready, finished journey. It catches what the 0.9.1 home screen shipped with:
// a chip inheriting the button's white text and green shadow, a badge inheriting a blurred
// dark shadow, and labels colliding with each other.
// URL=http://127.0.0.1:5173/ node scripts/visual/durum-taramasi.mjs <evidence-directory>
// Exits 1 on any violation. Fixture saves only; never reads or writes a player save.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {launch,sleep} from './chrome.mjs';
import {paintAudit} from './paint-audit.mjs';
import {ratioAudit} from './oran-denetimi.mjs';

const out=path.resolve(process.argv[2]??'outputs/durum-taramasi');
const url=process.env.URL??'http://127.0.0.1:5173/';
const views=[['320',320,568,20,0],['393-uygulama',393,852,59,34],['430-safari',430,775,0,0]]
 .filter(([name])=>!process.env.VIEWS||process.env.VIEWS.split(',').includes(name));
const fx=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--no-warnings','scripts/visual/durum-fixture.ts'],{encoding:'utf8'}));
const only=process.env.ONLY?.split(',');
const states=Object.entries(fx.states).filter(([name])=>!only||only.includes(name));
assert(views.length&&states.length,'No matching view or state');

const click=label=>`(()=>{const re=new RegExp(${JSON.stringify(label)});const root=[...document.querySelectorAll('dialog[open]')].at(-1)??document;
 const el=[...root.querySelectorAll('button,a,[role=button]')].find(e=>e.checkVisibility()&&re.test(e.getAttribute('aria-label')||e.innerText.trim()));if(!el)return false;el.click();return true;})()`;
async function until(page,expr,label){const end=Date.now()+15000;do{if(await page.evaluate(expr))return;await sleep(80);}while(Date.now()<end);throw Error('Açılmadı: '+label);}

let page,total=0;const report=[];
try{
 page=await launch();
 for(const [view,width,height,top,bottom] of views){
  const dir=path.join(out,view);mkdirSync(dir,{recursive:true});
  for(const [state,save] of states){
   await page.freshContext();
   await page.viewport(width,height,2,{top,bottom,left:0,right:0});await page.reducedMotion(true);
   const {identifier}=await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`if(!sessionStorage.getItem('kt-seed')){localStorage.setItem(${JSON.stringify(fx.key)},${JSON.stringify(save)});sessionStorage.setItem('kt-seed','1');}`});
   await page.goto(url,300);
   await until(page,"!!document.querySelector('.native-shell[data-ready=\"true\"] .berrak-orbit')&&!document.getElementById('native-boot')",state);
   await page.send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
   await page.evaluate(click('Ana ekrana ekleme önerisini kapat'));
   await page.evaluate('document.fonts.ready.then(()=>true)');await sleep(500);
   // Each screen starts again from the home screen; the seeded save stays in this context.
   const screens=[['ana-ekran',[]],['oyun',['^Bölüm \\d+']]];
   if(state!=='yeni')screens.push(['odul-takvimi',['^Ödül takvimi']]);
   if(['final','bitti'].includes(state))screens.push(['albumler',['^Albümlerim']],['oyunlar',['^Oyunlar$']],['ayarlar',['^Ayarları aç$']],['arena',['^Arena$']]);
   for(const [screen,steps] of screens){
    if(screen!=='ana-ekran'){
     await page.goto(url,300);
     await until(page,"!!document.querySelector('.native-shell[data-ready=\"true\"] .berrak-orbit')&&!document.getElementById('native-boot')",screen);
     await page.evaluate(click('Ana ekrana ekleme önerisini kapat'));
    }
    if(state==='bitti'&&screen==='oyun')continue;
    for(const step of steps){await until(page,click(step),screen+' · '+step);await sleep(900);}
    // A first-play guide may cover the board; the audit measures what is on screen either way.
    await page.evaluate('document.fonts.ready.then(()=>true)');await sleep(350);
    const rows=[...await page.evaluate('('+paintAudit.toString()+')()'),...await page.evaluate(`(${ratioAudit})(${JSON.stringify({top,bottom})})`)];
    const file=`${state}-${screen}.png`;await page.screenshot(path.join(dir,file));
    for(const row of rows)report.push({view,state,screen,...row});
    total+=rows.length;
   }
  }
 }
 writeFileSync(path.join(out,'durum-taramasi.json'),JSON.stringify({numbers:fx.numbers,total,report},null,2));
 for(const r of report)console.log(`${r.view} ${r.state}/${r.screen} · ${r.kind} · ${r.text} · ${r.detail}`);
 console.log(`${views.length} boy × ${states.length} durum · ihlal ${total}`);
 if(total)process.exitCode=1;
}finally{await page?.close();}
