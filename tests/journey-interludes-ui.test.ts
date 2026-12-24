import * as features from '../lib/game/features.ts';
import {testGameUi} from './render-game-ui.ts';
import * as gameEngine from '../lib/game/engine.ts';
import * as medals from '../lib/game/medals.ts';
import * as wordNotebook from '../lib/game/word-notebook.ts';
import * as glossary from '../lib/game/glossary.ts';
import * as safePresentation from '../lib/game/journey-presentation.ts';
import * as boardQuality from '../lib/game/board-quality.ts';
import * as activity from '../lib/platform/activity.ts';
// Actual component functions with deterministic hooks/clock; not native-device or DOM performance evidence.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {it} from 'node:test';import vm from 'node:vm';import ts from 'typescript';
import * as bonus from '../lib/game/journey-bonus.ts';import * as flow from '../lib/game/journey-flow.ts';import * as discovery from '../lib/game/discovery.ts';import * as scene from '../lib/game/scene.ts';import * as progress from '../lib/game/progress.ts';import * as content from '../lib/game/content.ts';import * as feedback from '../lib/game/word-feedback.ts';
import {playModules} from './play-modules.ts';
const compile=(file:string)=>ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
type N={type:any;props:Record<string,any>};const nodes=(v:any):N[]=>Array.isArray(v)?v.flatMap(nodes):v&&typeof v==='object'?[v,...['children','aside','footer','headerAction','effect','panel'].flatMap(k=>nodes(v.props?.[k]))]:[];const text=(v:any):string=>typeof v==='string'||typeof v==='number'?String(v):Array.isArray(v)?v.map(text).join(''):v&&typeof v==='object'?text(v.props?.['children']):'';
/** Whether a finger is on the board. */
const held={now:false};
function harness(file:string,name:string,props:Record<string,any>,extra:Record<string,any>={}){
 let tree:any,cursor=0,dirty=true,now=0,id=0;const slots:any[]=[],effects:(()=>void)[]=[],intervals=new Map<number,()=>void>(),timeouts=new Map<number,()=>void>(),exports:Record<string,any>={},doc=Object.assign(new EventTarget(),{hidden:false,documentElement:{dataset:{}},getElementById:()=>null}),browser=Object.assign(new EventTarget(),{matchMedia:()=>({matches:true})});
 const hooks={useState(initial:any){const s=slots[cursor++]??={value:typeof initial==='function'?initial():initial};return[s.value,(u:any)=>{const next=typeof u==='function'?u(s.value):u;if(!Object.is(next,s.value)){s.value=next;dirty=true;}}];},useRef(initial:any){return(slots[cursor++]??={}).ref??={current:initial};},useMemo(fn:()=>any,deps:any[]){const s=slots[cursor++]??={};if(!s.deps||deps.some((d,i)=>!Object.is(d,s.deps[i]))){s.value=fn();s.deps=deps;}return s.value;},useEffect(fn:()=>any,deps:any[]){const s=slots[cursor++]??={};if(!s.deps||deps.some((d,i)=>!Object.is(d,s.deps[i]))){s.deps=deps;effects.push(()=>{s.cleanup?.();s.cleanup=fn();});}}};
 const jsx=(type:any,props:any):{type:unknown;props:Record<string,unknown>}=>typeof type==='function'&&['Segmented','Row','RowGroup','Button'].includes(type.name)?type(props):({type,props}),modules:Record<string,any>={'../ui/GameUI':testGameUi(jsx),'@/lib/game/viewport':{boardIsHeld:()=>held.now},'@/lib/game/engine':gameEngine,'@/lib/game/glossary':glossary,'@/lib/game/word-notebook':wordNotebook,'@/lib/game/journey-presentation':safePresentation,'@/lib/game/board-quality':boardQuality,react:{...hooks,useLayoutEffect:hooks.useEffect},'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'Fragment'},'@/components/ui/icons':new Proxy({},{get:(_t,k)=>String(k)}),'@/lib/game/journey-bonus':bonus,'@/lib/game/journey-flow':flow,'@/lib/game/discovery':discovery,'@/lib/game/scene':scene,'@/lib/game/progress':progress,'@/lib/game/content':content,'@/lib/platform/activity':activity,'@/lib/platform/runtime':{gameIsActive:()=>true},'./common':{PlayLayout:'PlayLayout',Modal:'Modal',GameToolsSheet:'GameToolsSheet',useChime:()=>()=>{}},...extra};
 const context={exports,require:(n:string)=>modules[n]??playModules[n]??new Proxy({},{get:(_t,k)=>String(k)}),window:browser,document:doc,performance:{now:()=>now},setInterval:(fn:()=>void)=>{intervals.set(++id,fn);return id;},clearInterval:(i:number)=>intervals.delete(i),setTimeout:(fn:()=>void)=>{timeouts.set(++id,fn);return id;},clearTimeout:(i:number)=>timeouts.delete(i)};
 const result:Record<string,any>={};vm.runInNewContext(compile('components/game/useResultPresentation.ts'),{...context,exports:result,require:(n:string)=>n==='react'?hooks:n==='@/lib/platform/runtime'?{gameIsActive:()=>true}:feedback});modules['./useResultPresentation']=result;vm.runInNewContext(compile(file),context);
 const paint=()=>{for(let i=0;dirty&&i<50;i++){dirty=false;cursor=0;tree=exports[name](props);while(effects.length)effects.shift()!();}return tree;};
 const find=(type:string)=>{const n=nodes(tree).find(n=>n.type===type);assert(n,type);return n;};const click=(label:string)=>{const n=nodes(tree).find(n=>n.type==='button'&&(text(n)===label||n.props['aria-label']===label));assert(n,label);n.props['onClick']();paint();};
 paint();return{paint,find,click,doc,props,get tree(){return tree;},update(next:Record<string,any>){Object.assign(props,next);dirty=true;paint();},time(ms:number,run=true){now+=ms;if(run){for(const fn of [...intervals.values()])fn();paint();}},flush(){const all=[...timeouts.values()];timeouts.clear();all.forEach(fn=>fn());paint();},hide(){doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));paint();},show(){doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));paint();},close(){slots.forEach(s=>s.cleanup?.());}};
}
function round(initial=progress.emptyProgress()){
 let value=initial,back=0,next=0;const writes:progress.Progress[]=[];let h:ReturnType<typeof harness>;
 h=harness('components/game/BonusRound.tsx','BonusRound',{worldId:'uzay',progress:value,onProgress:(u:any)=>{value=typeof u==='function'?u(value):u;writes.push(value);},onBack:()=>back++,onContinue:()=>next++});
 const sync=()=>h.update({progress:value});return{h,writes,get value(){return value;},get back(){return back;},get next(){return next;},sync,claim(i:number){const p=h.find('PlayLayout').props['board'].placements[i]!;h.find('PlayLayout').props['onCommit'](p.a,p.b);h.paint();sync();},start(){h.click(value.bonuses?.['uzay']?.elapsed&&!value.bonuses['uzay'].finished?'Bonusa devam et':'Bonusu başlat');sync();}};
}
it('bonus never starts its clock on intro; pauses background and cold-resumes the same board/run',()=>{
 const r=round();try{r.h.time(20000);assert.equal(r.writes.length,0);r.start();r.h.time(1234);r.claim(0);r.h.hide();const saved=structuredClone(r.value);assert.equal(saved.bonuses!['uzay']!.found.length,1);assert.equal(saved.bonuses!['uzay']!.elapsed,1234);r.h.time(30000);assert.equal(r.value.bonuses!['uzay']!.elapsed,1234);
  const resumed=round(progress.loadProgress(JSON.stringify(saved)));try{resumed.h.time(50000);resumed.start();resumed.h.time(1000);resumed.claim(1);assert.equal(resumed.value.bonuses!['uzay']!.found.length,2);assert.equal(resumed.value.bonuses!['uzay']!.elapsed,2234);assert.equal(resumed.value.bonuses!['uzay']!.attempt,1);}finally{resumed.h.close();}
 }finally{r.h.close();}
});
it('rapid duplicate claims count once and the deadline wins without waiting for a timer tick',()=>{
 const r=round();try{r.start();const p=r.h.find('PlayLayout').props['board'].placements[0]!,commit=r.h.find('PlayLayout').props['onCommit'];commit(p.a,p.b);commit(p.b,p.a);r.h.paint();assert.equal(r.value.bonuses!['uzay']!.found.length,1);r.h.time(60000,false);const q=r.h.find('PlayLayout').props['board'].placements[1]!;commit(q.a,q.b);r.h.paint();r.h.flush();assert.equal(r.value.bonuses!['uzay']!.found.length,1);assert(r.value.bonuses!['uzay']!.finished);assert.equal(r.h.find('Modal').props['title'],'Bonus tamamlandı');}finally{r.h.close();}
});
it('last placement completes once; result/review/replay preserve best and never alter main saves',()=>{
 const r=round();try{const before=JSON.stringify(r.value.saves);r.start();bonus.bonusBoard('uzay').placements.forEach((_,i)=>r.claim(i));r.h.flush();assert.equal(r.h.find('Modal').props['title'],'Hepsini buldun!');r.h.click('Tahtayı incele');assert(r.h.find('PlayLayout').props['readOnly']);r.h.click('Sonucu göster');r.h.click('Tekrar dene');r.h.click('Bonusu başlat');r.claim(0);assert.equal(r.value.bonuses!['uzay']!.attempt,2);assert.equal(r.value.bonuses!['uzay']!.found.length,1);assert.equal(r.value.bonuses!['uzay']!.best,bonus.bonusBoard('uzay').targets.length);assert.equal(JSON.stringify(r.value.saves),before);}finally{r.h.close();}
});
it('keeps fractional clock precision during play and restores whole-millisecond bonus checkpoints',()=>{
 const r=round();
 try{
  r.start();
  r.h.time(1000.75);
  r.claim(0);
  r.h.time(0.5);
  r.claim(1);
  const saved=r.value.bonuses!['uzay']!;
  assert.equal(saved.elapsed,1001);
  assert.equal(saved.found.length,2);
  assert.deepEqual(bonus.cleanBonusSave('uzay',JSON.parse(JSON.stringify(saved))),saved);
  const restored=round(r.value);
  try{
   restored.h.click('Bonusa devam et');
   restored.h.time(1000.5);
   restored.claim(2);
   assert.equal(restored.value.bonuses!['uzay']!.elapsed,2001);
   assert.equal(restored.value.bonuses!['uzay']!.found.length,3);
  }finally{restored.h.close();}
 }finally{r.h.close();}
});
it('the bonus dial moves every second, but the whole progress is stored every ten, and never under the finger',()=>{
 const r=round();
 try{
  r.start();const dial=()=>text(nodes(r.h.tree).find(n=>n.props['role']==='timer')),before=r.writes.length,first=dial();
  for(let i=0;i<9;i++)r.h.time(1000);
  assert.notEqual(dial(),first);assert.equal(r.writes.length,before,'nine seconds, nothing stored');
  r.h.time(1000);assert.equal(r.writes.length,before+1);assert.equal(r.value.bonuses!['uzay']!.elapsed,10000);
  held.now=true;for(let i=0;i<12;i++)r.h.time(1000);assert.equal(r.writes.length,before+1,'a drawing finger is never held back');
  held.now=false;r.h.time(1000);assert.equal(r.writes.length,before+2);assert.equal(r.value.bonuses!['uzay']!.elapsed,23000);
  r.h.time(3000);r.h.hide();assert.equal(r.value.bonuses!['uzay']!.elapsed,26000,'leaving the app stores the exact time');
 }finally{held.now=false;r.h.close();}
});
it('near-time remote completion stops play instead of pooling two devices',()=>{
 const r=round();try{r.start();r.h.time(1000);r.claim(0);const finished=bonus.cleanBonusSave('uzay',{attempt:1,elapsed:900,found:bonus.bonusBoard('uzay').targets.map(t=>t.id)})!;r.h.update({progress:{...r.value,bonuses:{uzay:finished}}});r.h.flush();assert(r.h.find('PlayLayout').props['readOnly']);const count=r.writes.length;r.claim(1);assert.equal(r.writes.length,count);}finally{r.h.close();}
});
it('bonus help pauses immediately; stale board callbacks cannot claim behind it',()=>{
 const r=round();try{r.start();const old=r.h.find('PlayLayout').props['onCommit'];r.h.click('Ayarlar');r.h.find('GameToolsSheet').props['onClose']();r.h.find('GameToolsSheet').props['onHelp']();r.h.paint();const p=r.h.find('PlayLayout').props['board'].placements[0]!;old(p.a,p.b);r.h.paint();r.h.time(30000);assert.equal(r.value.bonuses!['uzay']!.found.length,0);assert.equal(r.value.bonuses!['uzay']!.elapsed,0);r.h.click('Oyuna dön');r.claim(0);assert.equal(r.value.bonuses!['uzay']!.found.length,1);}finally{r.h.close();}
});
it('profile exposes one panel at a time, accepts keyboard navigation and keeps account actions',()=>{
 let selected:progress.Progress|undefined;const h=harness('components/game/Pages.tsx','ProfilePage',{openProfile:true,account:{authenticated:false},releases:[],onExtra(){},setAccount(){},onLogin(){},onLogout(){},progress:progress.emptyProgress(),onProgress:(p:progress.Progress)=>{selected=p;},onMap(){}},{'@/lib/game/features':features,'./MechanicGuide':{MechanicGuide:'MechanicGuide'},'./WordTrail':{WordTrail:'WordTrail',TrailBadge:'TrailBadge'},'@/lib/game/medals':medals,'@/lib/game/medal-claims':{readClaims:()=>({})},'@/lib/game/story-content':{LIVING_STORIES:[]}});
 const panel=()=>nodes(h.tree).filter(n=>n.props['role']==='tabpanel');
 try{assert.deepEqual(panel().map(n=>n.props['id']),['collection-panel-profile']);const tabs=nodes(h.tree).filter(n=>n.props['role']==='tab');assert.equal(tabs.length,3);assert.equal(tabs[0]!.props['aria-selected'],true);
  assert.equal(h.find('PassportCard').props['completed'],0);assert.equal(nodes(h.tree).filter(n=>n.type==='StampPages').length,0);
  let prevented=false;tabs[0]!.props['onKeyDown']({key:'End',preventDefault(){prevented=true;}});h.paint();assert(prevented);assert.deepEqual(panel().map(n=>n.props['id']),['collection-panel-account']);assert(nodes(h.tree).some(n=>n.type==='button'&&text(n)==='Profil oluştur'));
  h.click('Madalyalar');assert.deepEqual(panel().map(n=>n.props['id']),['collection-panel-achievements']);assert.equal(h.find('Medals').props['progress'].v,progress.emptyProgress().v);h.find('WordTrail').props['onSelect']('seed');assert.equal(selected?.trailBadge,'seed');
  h.click('Pasaport');assert.deepEqual(panel().map(n=>n.props['id']),['collection-panel-profile']);}finally{h.close();}
});
it('bonus automatically resumes on return and every help close path releases the clock',()=>{
 const r=round();try{r.start();r.h.time(1500);r.h.hide();const before=r.value.bonuses!['uzay']!.elapsed;r.h.time(20000);r.h.show();assert.equal(r.h.find('PlayLayout').props['paused'],false);r.h.time(1000);r.claim(0);assert.equal(r.value.bonuses!['uzay']!.elapsed,before+1000);r.h.click('Ayarlar');r.h.find('GameToolsSheet').props['onClose']();r.h.find('GameToolsSheet').props['onHelp']();r.h.paint();r.h.time(10000);r.h.find('Modal').props['onClose']();r.h.paint();assert.equal(r.h.find('PlayLayout').props['paused'],false);r.h.time(1000);r.claim(1);assert.equal(r.value.bonuses!['uzay']!.elapsed,before+2000);assert(!nodes(r.h.tree).some(n=>n.props?.['aria-label']==='Duraklat'||text(n)==='Duraklat'));}finally{r.h.close();}
});
it('bonus settings own their pause across background return and stale board callbacks',()=>{
 const r=round();try{r.start();r.h.time(1200);const old=r.h.find('PlayLayout').props['onCommit'];r.h.click('Ayarlar');const before=r.value.bonuses!['uzay']!.elapsed;const target=bonus.bonusBoard('uzay').placements[0]!;old(target.a,target.b);r.h.hide();r.h.time(10000);r.h.show();r.h.time(10000);assert.equal(r.value.bonuses!['uzay']!.elapsed,before);assert.equal(r.value.bonuses!['uzay']!.found.length,0);assert.equal(r.h.find('PlayLayout').props['onResume'],undefined);r.h.find('GameToolsSheet').props['onClose']();r.h.paint();r.h.time(1000);r.claim(0);assert.equal(r.value.bonuses!['uzay']!.elapsed,before+1000);assert.equal(r.value.bonuses!['uzay']!.found.length,1);}finally{r.h.close();}
});
it('leaving from bonus settings never restarts the saved timer',()=>{
 const r=round();try{r.start();r.h.time(1000);r.h.click('Ayarlar');const tools=r.h.find('GameToolsSheet'),before=r.value.bonuses!['uzay']!.elapsed;tools.props['onClose'](false);tools.props['onHome']();r.h.paint();r.h.time(5000);assert.equal(r.back,1);assert.equal(r.value.bonuses!['uzay']!.elapsed,before);}finally{r.h.close();}
});
it('remote bonus completion while settings are open cannot be resumed by closing them',()=>{
 const r=round();try{r.start();r.h.click('Ayarlar');const remote=bonus.cleanBonusSave('uzay',{attempt:1,elapsed:2000,found:bonus.bonusBoard('uzay').targets.map(t=>t.id)})!;r.h.update({progress:{...r.value,bonuses:{uzay:remote}}});r.h.find('GameToolsSheet').props['onClose']();r.h.paint();assert.equal(r.h.find('PlayLayout').props['readOnly'],true);const writes=r.writes.length;r.h.time(5000);r.claim(0);assert.equal(r.writes.length,writes);}finally{r.h.close();}
});

it('bonus ready board rejects selection and settings/help never start the unstarted clock',()=>{
 const r=round();try{
  const layout=r.h.find('PlayLayout');assert.equal(layout.props['inputBlocked'],true);assert(layout.props['effect']);r.claim(0);r.h.time(10000);assert.equal(r.writes.length,0);
  r.h.click('Ayarlar');r.h.find('GameToolsSheet').props['onClose']();r.h.find('GameToolsSheet').props['onHelp']();r.h.paint();r.h.click('Oyuna dön');r.h.time(10000);assert.equal(r.writes.length,0);assert.equal(r.h.find('PlayLayout').props['inputBlocked'],true);
  r.start();assert.equal(r.h.find('PlayLayout').props['inputBlocked'],false);assert.equal(r.h.find('PlayLayout').props['effect'],undefined);r.claim(0);assert.equal(r.value.bonuses!['uzay']!.found.length,1);
 }finally{r.h.close();}
});
it('bonus can be skipped from ready board without spending time or writing progress',()=>{
 const r=round();try{r.h.click('Bonusu geç, yolculuğa devam et');assert.equal(r.next,1);assert.equal(r.writes.length,0);}finally{r.h.close();}
});
