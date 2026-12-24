import * as rewardCalendar from '../lib/game/reward-calendar.ts';
import {DurableProgress,type DurableStore} from '../lib/game/progress-durable.ts';
import * as erasure from '../lib/auth/erasure-client.ts';
import * as authoredJourney from '../lib/game/authored-journey.ts';
import type {Account} from '../components/game/Pages.tsx';
import * as journeyRevisions from '../lib/game/journey-revisions.ts';
import * as progressStorage from '../lib/game/progress-storage.ts';
import * as progressCodec from '../lib/game/progress-codec.ts';
import * as safePresentation from '../lib/game/journey-presentation.ts';
import * as boardQuality from '../lib/game/board-quality.ts';
import * as weeklyReward from '../lib/game/weekly-reward.ts';
import * as discoveries from '../lib/game/discoveries-content.ts';
import * as mainJourney from '../lib/game/main-journey.ts';
import * as activity from '../lib/platform/activity.ts';
import * as journeyFlow from '../lib/game/journey-flow.ts';
import * as navigation from '../lib/game/navigation.ts';
import * as firstPlay from '../lib/game/first-play.ts';
import * as wordFeedback from '../lib/game/word-feedback.ts';
import * as nudge from '../lib/game/nudge.ts';
import * as wordJar from '../lib/game/word-jar.ts';
import * as worldPresentation from '../lib/game/world-presentation.ts';
import * as scenePresentation from '../lib/game/scene.ts';
import * as boardPresentation from '../lib/game/board-view.ts';
import * as stories from '../lib/game/story-content.ts';
import * as riddleContent from '../lib/game/riddle-content.ts';
import * as achievementView from '../lib/game/achievement-view.ts';
import * as goalWordCard from '../lib/game/word-card.ts';
// Actual Solo/GameApp/notice bodies with controlled hooks, auth, IO and timers.
// This is not DOM, concurrent React, native dialog or provider/device timing evidence.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import {fixture} from './fixtures.ts';
import * as catalog from '../lib/game/catalog.ts';
import * as content from '../lib/game/content.ts';
import * as engine from '../lib/game/engine.ts';
import * as progress from '../lib/game/progress.ts';
import * as discovery from '../lib/game/discovery.ts';
import * as action from '../lib/game/daily-action.ts';
import * as pending from '../lib/game/daily-pending.ts';
import * as gameCenter from '../lib/platform/game-center.ts';
import * as adopted from '../lib/platform/adopted-profiles.ts';
import {playModules} from './play-modules.ts';
type Node={type:unknown;props:Record<string,any>};
type Slot={value?:any;ref?:{current:any};deps?:unknown[];cleanup?:()=>void};
function nodes(v:any):Node[]{return Array.isArray(v)?v.flatMap(nodes):v&&typeof v==='object'?[v,...['children','aside','footer','effect'].flatMap(k=>nodes(v.props?.[k]))]:[];}
function text(v:any):string{return typeof v==='string'||typeof v==='number'?String(v):Array.isArray(v)?v.map(text).join(''):v&&typeof v==='object'?text(v.props?.['children']):'';}
function deferred<T>(){let resolve!:(r:T)=>void;const promise=new Promise<T>(yes=>{resolve=yes;});return{promise,resolve};}
function tabStorage(){const values=new Map<string,string>();return{values,failRead:false,failWrite:false,failClear:false,getItem(key:string){if(this.failRead)throw new Error('Storage read');return values.get(key)??null;},setItem(key:string,value:string){if(this.failWrite)throw new Error('Storage write');values.set(key,value);},removeItem(key:string){if(this.failClear)throw new Error('Storage clear');values.delete(key);}};}
const icons=new Proxy({},{get:(_t,key)=>String(key)}),jsx=(type:unknown,props:Record<string,unknown>)=>({type,props});
const compiled=(file:string)=>ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
function view(file:string,modules:Record<string,unknown>,globals:Record<string,unknown>={}){
 const slots:Slot[]=[],effects:(()=>void)[]=[],intervals=new Map<number,()=>void>(),exports:Record<string,any>={};let cursor=0,dirty=true,id=0,tree:any,render:()=>any,afterUnmount=0,mounted=true;
 const hooks={useSyncExternalStore:(_subscribe:unknown,get:()=>unknown)=>get(),useState(initial:any){const slot=slots[cursor++]??={value:typeof initial==='function'?initial():initial};return[slot.value,(next:any)=>{if(!mounted)afterUnmount++;const value=typeof next==='function'?next(slot.value):next;if(!Object.is(value,slot.value)){slot.value=value;dirty=true;}}];},useRef(initial:any){return(slots[cursor++]??={}).ref??={current:initial};},useMemo(fn:()=>any,deps:unknown[]){const slot=slots[cursor++]??={};if(!slot.deps||deps.some((v,i)=>!Object.is(v,slot.deps![i]))){slot.deps=deps;slot.value=fn();}return slot.value;},useEffect(fn:()=>void|(()=>void),deps:unknown[]){const slot=slots[cursor++]??={};if(!slot.deps||deps.some((v,i)=>!Object.is(v,slot.deps![i]))){slot.deps=deps;effects.push(()=>{slot.cleanup?.();const clean=fn();slot.cleanup=typeof clean==='function'?clean:undefined;});}}};
 modules={'@/lib/platform/game-center':gameCenter,'@/lib/platform/activity':activity,'@/lib/platform/runtime':{gameIsActive:()=>true},'@/lib/game/main-journey':mainJourney,...modules};
 const context:vm.Context={exports,require:(name:string)=>name in playModules?playModules[name]:name==='@/lib/game/reward-calendar'?rewardCalendar:name==='@/lib/game/features'?{DAILY_PUZZLE_ENABLED:true}:name==='@/lib/game/authored-journey'?authoredJourney:name==='@/lib/game/journey-revisions'?journeyRevisions:name==='@/lib/game/progress-storage'?progressStorage:name==='@/lib/game/progress-codec'?progressCodec:name==='@/lib/game/journey-presentation'?safePresentation:name==='@/lib/game/board-quality'?boardQuality:name==='@/lib/game/weekly-reward'?weeklyReward:name==='@/lib/game/discoveries-content'?discoveries:name==='./usePhoneToday'?{usePhoneToday(){}}:name==='./useGameCenterRecords'?{useGameCenterRecords(){}}:name==='./DeferredScreen'?{deferredGameScreen:(name:string)=>name==='BonusRound'?Object.assign(()=>null,{preload:()=>Promise.resolve()}):name}:name==='@/lib/game/journey-flow'?journeyFlow:name==='@/lib/game/navigation'?navigation:name==='@/lib/game/first-play'?firstPlay:name==='./FirstPlayGuide'?{FirstPlayGuide:'FirstPlayGuide'}:name==='@/lib/game/menu-feedback'?{attachMenuFeedback:()=>()=>{}}:name==='./GameSettings'?{useComfort:()=>({comfort:{leftHanded:false,reduceMotion:false},change(){}}),GameSettings:'GameSettings'}:name==='@/lib/game/world-presentation'?worldPresentation:name==='@/lib/game/scene'?scenePresentation:name==='@/lib/game/board-view'?boardPresentation:name==='@/lib/game/story-content'?stories:name==='@/lib/game/riddle-content'?riddleContent:name==='react'?{...hooks,useLayoutEffect:hooks.useEffect}:name==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'Fragment'}:name==='@/components/ui/icons'?icons:name==='@/lib/game/daily-pending'?pending:name==='@/lib/game/telemetry'?{errorScreen(){},metricsConsent(){},track(){},pilotMetric(){},...(modules[name] as object|undefined)}:modules[name]??new Proxy({},{get:(_t,key)=>String(key)}),window:Object.assign(new EventTarget(),{matchMedia:()=>({matches:true}),scrollTo(){}}),document:Object.assign(new EventTarget(),{hidden:false,documentElement:{dataset:{}},getElementById:()=>null}),navigator:{onLine:true},sessionStorage:tabStorage(),localStorage:{getItem:()=>null,setItem(){}},performance:{now:()=>0},Date,URL,URLSearchParams,Event,Error,AbortController,crypto,setTimeout,clearTimeout,setInterval:(fn:()=>void)=>{intervals.set(++id,fn);return id;},clearInterval:(id:number)=>intervals.delete(id),...globals};
 const resultHook:Record<string,unknown>={};vm.runInNewContext(compiled('components/game/useResultPresentation.ts'),{...context,exports:resultHook,require:(n:string)=>n==='react'?hooks:n==='@/lib/platform/runtime'?{gameIsActive:()=>true}:wordFeedback});modules['./useResultPresentation']=resultHook;
 vm.runInNewContext(compiled(file),context);
 const paint=(commit=true)=>{for(let i=0;(dirty||(commit&&effects.length))&&i<40;i++){if(dirty){dirty=false;cursor=0;tree=render();}if(commit)while(effects.length)effects.shift()!();}return tree;};
 const find=(type:string)=>{const n=nodes(tree).find(n=>n.type===type);assert.ok(n,type);return n;};
 return{exports,find,paint,start(fn:()=>any){render=fn;return paint();},change(commit=true){dirty=true;paint(commit);},state(predicate:(value:any)=>boolean,next:any,commit=true){const slot=slots.find(s=>predicate(s.value));assert.ok(slot);slot.value=next;dirty=true;paint(commit);},async settle(commit=true){for(let i=0;i<30;i++){await Promise.resolve();paint(commit);}return tree;},tick(){for(const fn of [...intervals.values()])fn();paint();},get tree(){return tree;},get afterUnmount(){return afterUnmount;},close(){mounted=false;for(const slot of slots)slot.cleanup?.();intervals.clear();}};
}
async function solo(options:{storage?:ReturnType<typeof tabStorage>;f?:ReturnType<typeof fixture>;initial?:action.DailyReply;reduced?:boolean}={}){
 const storage=options.storage??tabStorage();
 const f=options.f??fixture(Date.parse('2026-10-28T08:00Z')),initial=options.initial??await f.game.daily('alice'),spec=engine.dailySpec(initial.day),board=engine.makePuzzle(spec.themeId,spec.level,spec.seed),gate=deferred<action.DailyReply>(),gates=[gate],calls:any[]=[],sounds:boolean[]=[],writes:progress.Progress[]=[];let owner='alice',now=initial.serverNow,value=progress.emptyProgress();
 class Clock extends Date{static override now(){return now;}}
 const h=view('components/game/Solo.tsx',{'@/lib/game/catalog':catalog,'@/lib/game/content':content,'@/lib/game/engine':engine,'@/lib/game/progress':progress,'@/lib/game/achievement-view':achievementView,'@/lib/game/nudge':nudge,'@/lib/game/word-jar':wordJar,'@/lib/game/word-feedback':wordFeedback,'@/lib/game/word-card':goalWordCard,'@/lib/game/discovery':discovery,'@/lib/game/daily-action':action,'@/lib/game/telemetry':{track(){}},'./daily-transport':{requestDaily:async(id:string,who:string,intent:action.DailyIntent|null,signal:AbortSignal)=>{const current=calls.length?deferred<action.DailyReply>():gate;if(calls.length)gates.push(current);calls.push({id,who,intent,signal});return current.promise;}},'./DailyActionNotice':{DailyActionNotice:'DailyActionNotice'},'./Discovery':{DiscoveryResult:'DiscoveryResult'},'./common':{PlayLayout:'PlayLayout',PlayControls:'PlayControls',Modal:'Modal',Help:'Help',WordList:'WordList',useChime:()=>((finished:boolean)=>sounds.push(finished))}},{Date:Clock,sessionStorage:storage,window:Object.assign(new EventTarget(),{matchMedia:()=>({matches:options.reduced!==false}),scrollTo(){}})});
 const update=(fn:(p:progress.Progress)=>progress.Progress)=>{value=fn(value);writes.push(value);h.change();};
 h.start(()=>h.exports['Solo']({ownerId:owner,config:{themeId:spec.themeId,level:spec.level},daily:initial,progress:value,onProgress:update,onBack(){},onMap(){},onNext(){}}));
 return{...h,get tree(){return h.tree;},get afterUnmount(){return h.afterUnmount;},storage,gates,f,initial,board,gate,calls,sounds,writes,get value(){return value;},layout:()=>h.find('PlayLayout'),controls:()=>h.find('PlayControls'),notice:()=>h.find('DailyActionNotice'),hint(){h.find('PlayControls').props['onHint']();},commit(index=0){const p=board.placements[index]!;h.find('PlayLayout').props['onCommit'](p.a,p.b);},switchOwner(next:string,commit=true){owner=next;h.change(commit);},advance(ms:number){now+=ms;h.tick();}};
}

describe('actual daily Solo pending and lifetime UI',()=>{
 it('blocks new input without hiding the board, keeps the clock running and only updates hints after confirmation',async()=>{
  const h=await solo();try{
   h.hint();h.hint();h.commit();await h.settle();assert.equal(h.calls.length,1);assert.equal(h.controls().props['blocked'],true);assert.equal(h.controls().props['busy'],true);assert.equal(h.layout().props['paused'],false);assert.equal(h.layout().props['readOnly'],false);assert.equal(h.layout().props['inputBlocked'],true);assert.equal(h.controls().props['hints'],3);assert.equal(h.notice().props['state'].phase,'sending');assert.equal(h.sounds.length,0);
   const before=text(h.tree);h.advance(2000);await h.settle();assert.notEqual(text(h.tree),before);
   const result=await h.f.game.dailyClaim('alice',h.initial.id,null,null,true,h.calls[0].intent.requestId) as action.DailyReply;h.gate.resolve(result);await h.settle();assert.equal(h.controls().props['hints'],2);assert.equal(h.controls().props['blocked'],false);assert.match(text(h.layout().props['footer']),/\+15 saniye/);
  }finally{h.close();}
 });
 it('shows explicit recovery after a timeout and retains the same hint operation on retry',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=await solo();try{
   h.hint();await h.settle();t.mock.timers.tick(action.DAILY_REQUEST_TIMEOUT);await h.settle();assert.equal(h.notice().props['state'].phase,'uncertain');assert.equal(h.layout().props['inputBlocked'],true);assert.equal(h.controls().props['busy'],false);assert.equal(h.controls().props['hints'],3);h.notice().props['onRetry']();await h.settle();assert.equal(h.calls[1].intent,null);assert.equal(h.notice().props['state'].phase,'checking');
  }finally{h.close();}
 });
 it('never applies a late completed day or chime after account switch before cleanup, including A→B→A',async()=>{
  const h=await solo();try{
   h.commit();await h.settle();h.switchOwner('bob',false);h.switchOwner('alice',false);
   for(const p of h.board.placements)await h.f.game.dailyClaim('alice',h.initial.id,p.a,p.b);
   h.gate.resolve(await h.f.game.dailyState('alice',h.initial.id));await h.settle(false);
   assert.equal(h.layout().props['inputBlocked'],true);assert.equal(h.notice().props['state'].phase,'account-changed');assert.equal(h.layout().props['readOnly'],false);assert.equal(h.sounds.length,0);assert.equal(h.writes.length,0);assert.equal(h.value.days.length,0);
  }finally{h.close();}
 });
 it('keeps pending daily ink out of the word list and hides its popup during help',async()=>{
  const h=await solo();try{h.commit();await h.settle();assert.equal(h.layout().props['strokes'].length,1);assert.equal(h.layout().props['wordList'].strokes.length,0);const p=h.board.placements[0]!;h.gate.resolve(await h.f.game.dailyClaim('alice',h.initial.id,p.a,p.b));await h.settle();assert.equal(h.layout().props['wordList'].strokes.length,1);h.controls().props['onHelp']();await h.settle();assert.equal(h.layout().props['wordListUnavailable'],true);assert.equal(h.layout().props['paused'],false);}finally{h.close();}
 });
 it('aborts on unmount and ignores a later response without writing a day or changing UI',async()=>{
  const h=await solo();h.hint();await h.settle();h.close();assert.equal(h.calls[0].signal.aborted,true);h.gate.resolve({...h.initial,hints:1,hintCell:[0,0]});await h.settle(false);assert.equal(h.afterUnmount,0);assert.equal(h.writes.length,0);assert.equal(h.sounds.length,0);
 });
 it('restores the same hint after a Solo remount, checks first and reuses it after a late commit',async()=>{
  const first=await solo();first.hint();await first.settle();const original=first.calls[0].intent;first.close();
  const next=await solo({storage:first.storage,f:first.f,initial:await first.f.game.dailyState('alice',first.initial.id)});try{
   assert.equal(next.calls[0].intent,null);assert.equal(next.layout().props['inputBlocked'],true);next.gates[0]!.resolve(await next.f.game.dailyState('alice',next.initial.id));await next.settle();assert.equal(next.notice().props['state'].phase,'uncertain');assert.equal(next.controls().props['hints'],3);assert.equal(next.calls.length,1);
   next.notice().props['onRetry']();await next.settle();assert.equal(next.calls[1].intent,null);next.gates[1]!.resolve(await next.f.game.dailyState('alice',next.initial.id));await next.settle();assert.equal(JSON.stringify(next.calls[2].intent),JSON.stringify(original));
   const accepted=await next.f.game.dailyClaim('alice',next.initial.id,null,null,true,original.requestId);first.gate.resolve(accepted);await next.settle();assert.ok(pending.readDailyPending(()=>next.storage,'alice'));assert.equal(next.layout().props['inputBlocked'],true);next.gates[2]!.resolve(await next.f.game.dailyClaim('alice',next.initial.id,null,null,true,original.requestId));await next.settle();assert.equal(next.controls().props['hints'],2);assert.equal(next.layout().props['inputBlocked'],false);assert.equal(pending.readDailyPending(()=>next.storage,'alice'),null);assert.equal((await next.f.game.dailyState('alice',next.initial.id)).hints,1);assert.equal(first.afterUnmount,0);
  }finally{next.close();}
 });
 it('shows a working storage retry without sending an unrecorded hint',async()=>{
  const h=await solo();try{h.storage.failWrite=true;h.hint();await h.settle();assert.equal(h.calls.length,0);assert.equal(h.notice().props['state'].phase,'storage-error');assert.equal(h.layout().props['inputBlocked'],true);assert.equal(h.controls().props['hints'],3);
   h.storage.failWrite=false;h.notice().props['onRetry']();await h.settle();assert.equal(h.calls[0].intent,null);h.gates[0]!.resolve(await h.f.game.dailyState('alice',h.initial.id));await h.settle();const intent=h.calls[1].intent;h.gates[1]!.resolve(await h.f.game.dailyClaim('alice',h.initial.id,null,null,true,intent.requestId));await h.settle();assert.equal(h.controls().props['hints'],2);assert.equal(h.layout().props['inputBlocked'],false);
  }finally{h.close();}
 });
});
async function app(storage=tabStorage(),options:{initial?:progress.Progress;query?:string;local?:ReturnType<typeof tabStorage>;offline?:boolean;anonymous?:boolean;profileResponse?:(next:Account,signal:AbortSignal,read:number)=>Promise<Account>}={}){
 let revision=0,serverOwner=options.anonymous?'':'alice',profileReads=0;const network={onLine:!options.offline};const browser=Object.assign(new EventTarget(),{matchMedia:()=>({matches:true}),scrollTo(){}});
 const f=fixture(Date.parse('2026-10-28T08:00Z')),daily=await f.game.daily('alice'),gates:ReturnType<typeof deferred<any>>[]=[],calls:any[]=[],account=(id:string):Account=>id?({authenticated:true,kind:'guest',profile:{id,nickname:options.anonymous?'':id}}):({authenticated:false}),p=options.initial??{...progress.emptyProgress(),tutorialDone:true};
 const local=options.local??tabStorage();if(!options.local){local.setItem(progress.PROGRESS_KEY+':last-user','alice');local.setItem(progress.PROGRESS_KEY+':alice',JSON.stringify(p));}
 const rows=new Map<string,string>(),store:DurableStore={async read(keys){return Object.fromEntries(keys.map(k=>[k,rows.get(k)??null]));},async change(expected,values){if(Object.entries(expected).some(([k,v])=>(rows.get(k)??null)!==v))return false;for(const [k,v] of Object.entries(values)){if(v===null)rows.delete(k);else rows.set(k,v);}return true;}};const backup=new DurableProgress(local,store);
 const h=view('components/game/App.tsx',{'@/lib/platform/progress-backup':{progressBackup:()=>backup,forgetEverywhere:(owner:string)=>backup.forget(owner,true)},'@/lib/platform/adopted-profiles':{rememberAdopted:(from:string,to:string)=>adopted.rememberAdopted(from,to,local),wasAdopted:(from:string,to:string)=>adopted.wasAdopted(from,to,local)},'@/lib/auth/erasure-client':erasure,'@/lib/platform/runtime':{gameIsActive:()=>true,appFetch:async()=>{serverOwner='guest:daily';return{ok:true};}},'@/lib/game/discovery':discovery,'@/lib/game/catalog':catalog,'@/lib/game/content':content,'@/lib/game/engine':engine,'@/lib/game/progress':progress,'@/lib/game/daily-action':action,'@/lib/game/legacy':{SAVE_KEY:'legacy'},'@/components/auth/useMembership':{useMembership:()=>({ready:true,revision,user:null,available:false})},'./useCloudProgress':{useCloudProgress:()=> 'local'},'./Pages':{DailyPage:'DailyPage',Explore:'Explore',ProfilePage:'ProfilePage'},'./Solo':{Solo:'Solo'},'./daily-transport':{requestDaily:async(id:string,owner:string,intent:unknown,signal:AbortSignal)=>{const gate=deferred<any>();gates.push(gate);calls.push({name:'dailyState',id,owner,intent,signal});return gate.promise;}},'./common':{Help:'Help',Modal:'Modal',getApi:async(_action:string,signal:AbortSignal)=>{profileReads++;return options.profileResponse?.(account(serverOwner),signal,profileReads)??account(serverOwner);},api:async(name:string,data:unknown,signal:AbortSignal)=>{const gate=deferred<any>();gates.push(gate);calls.push({name,data,signal});return gate.promise;}}},{navigator:network,window:browser,sessionStorage:storage,location:{href:'https://test/'+(options.query??'?sekme=gunluk'),pathname:'/',search:options.query??'?sekme=gunluk'},history:{replaceState(){}},localStorage:local});
 browser.addEventListener('kt-auth-updated',()=>{revision++;h.change();});
 h.start(()=>h.exports['GameApp']({}));await h.settle();return{...h,connect(online:boolean){network.onLine=online;browser.dispatchEvent(new Event(online?'online':'offline'));},storage,get revision(){return revision;},get profileReads(){return profileReads;},setServerOwner(id:string){serverOwner=id;},get tree(){return h.tree;},get afterUnmount(){return h.afterUnmount;},f,daily,gates,calls,account,start(){h.find('DailyPage').props['start']();},switchOwner(id:string,commit=true){h.state(v=>v?.authenticated===true&&v?.profile?.id,account(id),commit);}};
}
describe('daily startup binds its initial attempt to the intended profile',()=>{
 it('bounds startup, recovers on a fresh click and sends the captured owner guard',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=await app();try{h.start();await h.settle();assert.equal(h.calls[0].data.expectedOwnerId,'alice');assert.equal(h.find('DailyPage').props['busy'],true);t.mock.timers.tick(action.DAILY_REQUEST_TIMEOUT);await h.settle();assert.equal(h.find('DailyPage').props['busy'],false);assert.match(h.find('DailyPage').props['error'],/zamanında/);h.start();h.gates[1]!.resolve(h.daily);await h.settle();assert.equal(h.find('Solo').props['ownerId'],'alice');assert.equal(h.find('Solo').props['daily'].id,h.daily.id);}finally{h.close();}
 });
 it('discards an old launch through account bounce before cleanup and leaves no old daily mounted',async()=>{
  const h=await app();try{h.start();await h.settle();h.switchOwner('bob',false);h.switchOwner('alice',false);h.gates[0]!.resolve(h.daily);await h.settle(false);assert.equal(nodes(h.tree).some(n=>n.type==='Solo'),false);assert.equal(h.find('DailyPage').props['busy'],false);}finally{h.close();}
 });
 it('cancels startup when navigating away and ignores a later result',async()=>{
  const h=await app();try{h.start();await h.settle();const button=nodes(h.tree).find(n=>n.type==='button'&&n.props?.['aria-label']==='Yolculuğa dön')!;assert.ok(button);button.props['onClick']();await h.settle();assert.equal(h.calls[0].signal.aborted,true);h.gates[0]!.resolve(h.daily);await h.settle();assert.equal(nodes(h.tree).some(n=>n.type==='Solo'),false);assert.ok(h.find('Explore'));}finally{h.close();}
 });
 it('refreshes the profile on daily back before a new launch uses the updated owner',async()=>{
  const h=await app();try{h.start();h.gates[0]!.resolve(h.daily);await h.settle();const reads=h.profileReads;h.setServerOwner('bob');h.find('Solo').props['onBack']();await h.settle();assert.equal(h.revision,1);assert.equal(h.profileReads,reads+1);assert.ok(h.find('DailyPage'));h.start();await h.settle();assert.equal(h.calls[1].data.expectedOwnerId,'bob');}finally{h.close();}
 });
 it('uses a stored same-attempt read across a fresh App mount and a changed calendar day',async()=>{
  const first=await app();pending.dailyIntentStore(()=>first.storage,'alice',first.daily).save({kind:'hint',requestId:'00000000-0000-4000-8000-000000000001'});const original=first.daily;first.close();
  const h=await app(first.storage);try{h.start();await h.settle();assert.equal(h.calls.length,1);assert.equal(h.calls[0].name,'dailyState');assert.equal(h.calls[0].id,original.id);assert.equal(h.calls[0].owner,'alice');h.gates[0]!.resolve({...original,serverNow:original.serverNow+86400000});await h.settle();assert.equal(h.find('Solo').props['daily'].id,original.id);assert.equal(h.find('Solo').props['daily'].day,original.day);assert.ok(pending.readDailyPending(()=>h.storage,'alice'));}finally{h.close();}
 });
 it('does not create a new daily on unreadable pending data or a mismatched recovery response',async()=>{
  const h=await app();try{h.storage.failRead=true;h.start();await h.settle();assert.equal(h.calls.length,0);assert.equal(h.find('DailyPage').props['busy'],false);assert.match(h.find('DailyPage').props['error'],/sekmedeki/);h.storage.failRead=false;
   pending.dailyIntentStore(()=>h.storage,'alice',h.daily).save({kind:'hint',requestId:'00000000-0000-4000-8000-000000000001'});h.start();await h.settle();assert.equal(h.calls[0].name,'dailyState');h.gates[0]!.resolve({...h.daily,id:crypto.randomUUID()});await h.settle();assert.equal(nodes(h.tree).some(n=>n.type==='Solo'),false);assert.match(h.find('DailyPage').props['error'],/eşleşmedi/);assert.ok(pending.readDailyPending(()=>h.storage,'alice'));}finally{h.close();}
 });
});

describe('daily notice recovery controls',()=>{
 it('announces waiting honestly and offers working recovery/back without exposing actions as success',()=>{
  const h=view('components/game/DailyActionNotice.tsx',{});let retry=0,back=0;
  const render=(phase:string)=>h.exports['DailyActionNotice']({state:{phase,intent:{kind:'hint'},message:'Bekleme süresi doldu.'},onRetry:()=>retry++,onBack:()=>back++});
  assert.equal(render('idle'),null);for(const phase of ['sending','checking']){const tree=render(phase);assert.match(text(tree),/süre devam eder/);assert.equal(nodes(tree).some(n=>n.type==='button'),false);assert.equal(tree.props['role'],'status');}
  const error=render('uncertain');assert.match(text(error),/sunucuya ulaşmış olabilir/);const buttons=nodes(error).filter(n=>n.type==='button');assert.equal(buttons.length,2);buttons[0]!.props['onClick']();buttons[1]!.props['onClick']();assert.equal(retry,1);assert.equal(back,1);
  const storage=render('storage-error');assert.match(text(storage),/Kaydı yeniden dene/);nodes(storage).filter(n=>n.type==='button')[0]!.props['onClick']();assert.equal(retry,2);
  for(const phase of ['account-changed','unavailable','expired'])assert.equal(nodes(render(phase)).filter(n=>n.type==='button').length,1);
 });
});

describe('numbered journey App entry and navigation',()=>{
 it('opens the real home first and returns from a main chapter to that home, with archive modes still accessible',async()=>{
  const h=await app(undefined,{initial:progress.emptyProgress(),query:''});try{
   assert.equal(nodes(h.tree).some(n=>n.type==='Solo'),false);assert.equal(h.find('Explore').props['library'],false);
   h.find('Explore').props['openSolo']({themeId:'uzay',level:0,journey:'uzay-1',campaign:true});await h.settle();assert.equal(h.find('Solo').props['config'].campaign,true);
   h.find('Solo').props['onBack']();await h.settle();assert.equal(h.find('Explore').props['library'],false);
   h.find('Explore').props['setNav']('arsiv');await h.settle();assert.equal(h.find('Explore').props['library'],true);
  }finally{h.close();}
 });
 it('retains a direct secondary exploration link',async()=>{const h=await app(undefined,{query:'?sekme=arsiv'});try{assert.equal(h.find('Explore').props['library'],true);}finally{h.close();}});
});


describe('home preference and honest tutorial completion',()=>{
 it('restores the chosen surface after a full app mount and isolates another owner',async()=>{
  const local=tabStorage();local.setItem(progress.PROGRESS_KEY+':last-user','alice');local.setItem(progress.PROGRESS_KEY+':alice',JSON.stringify(progress.emptyProgress()));
  const first=await app(undefined,{query:'',local});first.find('Explore').props['onJourneyView']('stories');await first.settle();assert.equal(local.getItem('kt-journey-view-v1:alice'),'stories');first.close();
  const second=await app(undefined,{query:'',local});try{assert.equal(second.find('Explore').props['journeyView'],'stories');second.switchOwner('bob');assert.equal(second.find('Explore').props['journeyView'],'journey');assert.equal(local.getItem('kt-journey-view-v1:alice'),'stories');}finally{second.close();}
 });
 it('leaves an unfinished tutorial available and retains existing saves after Back',async()=>{
  const p=progress.emptyProgress(),saved={strokes:[],elapsed:19,hints:1,complete:false,stars:0};p.saves['route:uzay-1']=saved;
  const h=await app(undefined,{query:'',initial:p});try{h.find('Explore').props['openSolo']({themeId:'uzay',level:0,tutorial:true});h.paint();h.find('Solo').props['onBack']();h.paint();const after=h.find('Explore').props['progress'];assert.equal(after.tutorialDone,false);assert.deepEqual(after.saves['route:uzay-1'],saved);}finally{h.close();}
 });
});


it('sends the focused daily target and shows its hint only after confirmation',async()=>{
 const h=await solo();try{await h.settle();const target=h.board.targets.at(-1)!,placement=h.board.placements.find(p=>p.id===target.id)!;
  h.layout().props['wordList'].onFocusGroup(target.group);await h.settle();h.hint();await h.settle();const intent=h.calls[0].intent;assert.equal(intent.targetId,target.id);assert.equal(h.layout().props['hint'],null);assert.equal(h.sounds.length,0);
  h.gate.resolve(await h.f.game.dailyClaim('alice',h.initial.id,null,null,true,intent.requestId,intent.targetId));await h.settle();assert.deepEqual(h.layout().props['hint'],placement.a);assert.equal(h.controls().props['hints'],2);
 }finally{h.close();}
});

// Confirmed server completion, not a fabricated local award.
it('skips the daily final flight without resubmitting the day or duplicating its completion',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const h=await solo({reduced:false});try{
  for(const stroke of h.board.placements.slice(0,-1))await h.f.game.dailyClaim('alice',h.initial.id,stroke.a,stroke.b);
  h.commit(h.board.placements.length-1);await h.settle();const last=h.board.placements.at(-1)!;h.gate.resolve(await h.f.game.dailyClaim('alice',h.initial.id,last.a,last.b));await h.settle();
  assert.equal(h.layout().props['readOnly'],true);assert.equal(nodes(h.tree).some(n=>n.type==='Modal'),false);
  const controls=h.controls();assert(nodes(h.layout().props['footer']).includes(controls));
  const skip=controls.props['onSkipResult'];assert.equal(typeof skip,'function');const count=h.writes.length;
  skip();skip();await h.settle();assert(h.find('Modal'));assert.equal(h.controls().props['onSkipResult'],undefined);t.mock.timers.tick(wordFeedback.WORD_RESULT_DELAY_MS+100);await h.settle();
  assert.equal(h.calls.length,1);assert.equal(h.writes.length,count);assert.equal(JSON.stringify(h.value.days),JSON.stringify([h.initial.day]));assert.equal((await h.f.game.dailyState('alice',h.initial.id)).finished!==null,true);
 }finally{h.close();}
});

it('direct chapter entry retires a stale launch callback on account change',async()=>{
 const p=progress.emptyProgress();for(const id of ['uzay-1','uzay-2','uzay-3']){const b=progress.progressBoard('route:'+id)!;p.saves['route:'+id]=progress.cleanSave({strokes:b.placements,elapsed:15,hints:0,complete:false,stars:0},b);}
 const h=await app(undefined,{query:'',initial:p});try{const play=h.find('Explore').props['openSolo'];h.switchOwner('bob');play({themeId:'turkiye',level:0,journey:'turkiye-1',campaign:true});await h.settle();assert.equal(nodes(h.tree).some(n=>n.type==='Solo'||n.type==='WorldWelcome'),false);}finally{h.close();}
});
it('one tap starts the requested real chapter in a new world without a second Play gate',async()=>{
 const p=progress.emptyProgress();for(const id of ['uzay-1','uzay-2','uzay-3']){const b=progress.progressBoard('route:'+id)!;p.saves['route:'+id]=progress.cleanSave({strokes:b.placements,elapsed:15,hints:0,complete:false,stars:0},b);}
 const h=await app(undefined,{query:'',initial:p});try{h.find('Explore').props['openSolo']({themeId:'turkiye',level:0,journey:'turkiye-1',campaign:true});h.paint();assert.equal(nodes(h.tree).some(n=>n.type==='WorldWelcome'),false);assert.equal(h.find('Solo').props['config'].journey,'turkiye-1');assert.deepEqual(Array.from(h.find('Solo').props['progress'].welcomedWorlds),['turkiye']);assert.equal(h.find('Solo').props['progress'].saves['route:turkiye-1'],undefined);}finally{h.close();}
});

it('simple settings keep detail, support and guest account deletion reachable without altering progress',async()=>{
 const p=progress.emptyProgress();p.guideDone=true;const h=await app(undefined,{query:'',initial:p});
 const click=(label:string)=>{const n=nodes(h.tree).find(n=>n.type==='button'&&n.props['aria-label']===label);assert(n,label);n.props['onClick']();h.paint();};
 try{
  const original=JSON.stringify(h.find('Explore').props['progress']);click('Ayarları aç');
  const sheet=view('components/game/SettingsHome.tsx',{'@/lib/game/haptics':{hapticsAvailable:()=>false}},{document:{activeElement:null},HTMLElement:class{}});
  try{
   sheet.start(()=>sheet.exports['SettingsWindow'](h.find('SettingsWindow').props));
   assert.equal(sheet.find('Window').props['surface'],'settings');
   assert.deepEqual(nodes(sheet.tree).filter(n=>n.type==='Section').map(n=>n.props['title']),['Oyun','Görünüm','Yardım']);
   const row=(title:string)=>nodes(sheet.tree).find(n=>n.props['title']===title)!;
   nodes(sheet.tree).find(n=>n.type==='button'&&text(n)==='Destek')!.props['onClick']();sheet.paint();
   assert(sheet.find('SupportReport'));sheet.find('Window').props['footer'].props['onClick']();sheet.paint();
   row('Gizlilik ve veriler').props['onClick']();sheet.paint();
   assert.equal(sheet.find('DeleteAccount').props['owner'],'alice');assert.equal(sheet.find('DeleteAccount').props['kind'],'guest');
   for(const value of [true,false]){assert.equal(sheet.find('PrivacyInfo').props['analytics'],!value);sheet.find('PrivacyInfo').props['onAnalytics'](value);h.paint();sheet.change();}
   sheet.find('Window').props['onClose']();sheet.paint();assert(row('Nasıl oynanır?'));
   assert.equal(JSON.stringify(h.find('Explore').props['progress']),original);row('Nasıl oynanır?').props['onClick']();h.paint();assert(h.find('Help'));
  }finally{sheet.close();}
 }finally{h.close();}
});


it('keeps an offline mystery from the previous device owner out of a different account on reconnect',async()=>{
 const local=tabStorage(),a=progress.emptyProgress(),spec=content.MYSTERIES[0]!,b=content.mysteryBoard(spec);
 a.saves['mystery:'+spec.id]=progress.cleanSave({strokes:[b.placements[0]!],elapsed:14,hints:0,complete:false,stars:0},b);
 local.setItem(progress.PROGRESS_KEY+':last-user','alice');local.setItem(progress.PROGRESS_KEY+':alice',JSON.stringify(a));local.setItem(progress.PROGRESS_KEY+':bob',JSON.stringify(progress.emptyProgress()));
 const h=await app(tabStorage(),{local,offline:true,query:'?sekme=arsiv'});
 try{
  assert.equal(h.profileReads,0);h.find('Explore').props['onMystery'](spec.id);await h.settle();
  assert.equal(h.find('Mystery').props['progress'].saves['mystery:'+spec.id].strokes.length,1);
  h.setServerOwner('bob');h.connect(true);await h.settle();
  assert(!nodes(h.tree).some(n=>n.type==='Mystery'));
  assert.equal(h.find('Explore').props['progress'].saves['mystery:'+spec.id],undefined);
  assert.equal(progress.loadProgress(local.getItem(progress.PROGRESS_KEY+':alice')).saves['mystery:'+spec.id]!.strokes.length,1);
 }finally{h.close();h.f.sqlite.close();}
});

it('anonymous daily creates one session, preserves device progress and starts the existing verified protocol',async()=>{
 const local=tabStorage(),p={...progress.emptyProgress(),sound:false,zoom:true};local.setItem(progress.PROGRESS_KEY,JSON.stringify(p));
 const h=await app(tabStorage(),{local,anonymous:true});try{
  h.start();h.start();await h.settle();assert.equal(h.calls.length,1);assert.equal(h.calls[0].data.expectedOwnerId,'guest:daily');
  h.gates[0]!.resolve(await h.f.game.daily('guest:daily'));await h.settle();const solo=h.find('Solo');assert.ok(solo);assert.equal(solo.props['ownerId'],'guest:daily');assert.equal(solo.props['dailyNamed'],false);assert.equal(solo.props['progress'].sound,false);assert.equal(solo.props['progress'].zoom,true);
 }finally{h.close();h.f.sqlite.close();}
});
it('daily bootstrap isolates a previous account from a newly discovered owner',async()=>{
 const local=tabStorage(),p=progress.emptyProgress(),board=content.journeyBoard(content.journeyById('uzay-1')!);
 p.saves['route:uzay-1']=progress.cleanSave({strokes:board.placements,elapsed:20,hints:0,complete:false,stars:0},board);
 local.setItem(progress.PROGRESS_KEY+':last-user','alice');local.setItem(progress.PROGRESS_KEY+':alice',JSON.stringify(p));local.setItem(progress.PROGRESS_KEY+':bob',JSON.stringify(progress.emptyProgress()));
 const h=await app(tabStorage(),{local});try{
  h.state(v=>v?.authenticated===true&&v?.profile?.id,{authenticated:false});const original=local.getItem(progress.PROGRESS_KEY+':alice');h.setServerOwner('bob');h.start();await h.settle();
  assert.equal(h.calls[0].data.expectedOwnerId,'bob');h.gates[0]!.resolve(await h.f.game.daily('bob'));await h.settle();assert.equal(h.find('Solo').props['progress'].saves['route:uzay-1'],undefined);assert.equal(local.getItem(progress.PROGRESS_KEY+':alice'),original);
 }finally{h.close();h.f.sqlite.close();}
});
it('ignores a naming response after leaving the daily result',async()=>{
 const gate=deferred<{nickname:string}>(),calls:{data:{expectedOwnerId:string};signal:AbortSignal}[]=[],named:unknown[][]=[],h=view('components/game/DailyRankingJoin.tsx',{'./common':{api:(_action:string,data:unknown,signal:AbortSignal)=>{calls.push({data:data as {expectedOwnerId:string},signal});return gate.promise;}}});
 h.start(()=>h.exports['DailyRankingJoin']({ownerId:'guest:one',onNamed:(...args:unknown[])=>named.push(args)}));
 h.find('button').props['onClick']();h.paint();const pending=h.find('form').props['onSubmit']({preventDefault(){}});assert.equal(calls[0]!.data.expectedOwnerId,'guest:one');
 h.close();assert.equal(calls[0]!.signal.aborted,true);gate.resolve({nickname:'Yeni ad'});await pending;assert.deepEqual(named,[]);assert.equal(h.afterUnmount,0);
});
it('an old daily result cannot rename the current account display',async()=>{
 const h=await app();try{h.start();await h.settle();h.gates[0]!.resolve(h.daily);await h.settle();const old=h.find('Solo').props['onDailyNamed'];h.state(v=>v?.authenticated===true&&v?.profile?.id,{authenticated:true,kind:'guest',profile:{id:'bob',nickname:''}});old('Eski ad','alice');await h.settle();assert.equal(h.find('Solo').props['ownerId'],'bob');assert.equal(h.find('Solo').props['dailyNamed'],false);}finally{h.close();h.f.sqlite.close();}
});

it('leaving Arena cancels a single-flight profile check and prevents a late entry dialog',async()=>{
 const gate=deferred<Account>(),signals:AbortSignal[]=[];let waiting=false;
 const h=await app(undefined,{query:'?sekme=arena',anonymous:true,profileResponse:async(next,signal)=>{if(waiting){signals.push(signal);return gate.promise;}return next;}});
 try{waiting=true;h.find('Arena').props['onLogin']();h.find('Arena').props['onLogin']();await h.settle();assert.equal(signals.length,1);
  nodes(h.tree).find(n=>n.props?.['aria-label']==='Yolculuğa dön')!.props['onClick']();await h.settle();assert.equal(signals[0]!.aborted,true);
  gate.resolve({authenticated:false});await h.settle();assert.equal(nodes(h.tree).some(n=>n.type==='EntryPanel'),false);assert.ok(h.find('Explore'));
 }finally{h.close();h.f.sqlite.close();}
});
it('a profile read started during daily bootstrap cannot undo the adopted anonymous owner',async()=>{
 const bootstrap=deferred<Account>(),stale=deferred<Account>();let active=false,read=0;
 const h=await app(undefined,{anonymous:true,local:tabStorage(),profileResponse:async(next)=>!active?next:++read===1?bootstrap.promise:read===2?stale.promise:next});
 try{active=true;h.start();await h.settle();h.connect(false);await h.settle();h.connect(true);await h.settle();assert.equal(read,2);
  bootstrap.resolve({authenticated:false});await h.settle();assert.equal(h.calls[0].data.expectedOwnerId,'guest:daily');stale.resolve({authenticated:false});await h.settle();
  h.gates[0]!.resolve(h.daily);await h.settle();assert.equal(h.find('Solo').props['ownerId'],'guest:daily');
 }finally{h.close();h.f.sqlite.close();}
});
