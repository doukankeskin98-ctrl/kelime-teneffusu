import * as rewardCalendar from '../lib/game/reward-calendar.ts';
import * as viewport from '../lib/game/viewport.ts';
import * as gameFeatures from '../lib/game/features.ts';
import * as authoredJourney from '../lib/game/authored-journey.ts';
import {pilotMetric} from '../lib/game/telemetry.ts';
import * as journeyRevisions from '../lib/game/journey-revisions.ts';
import * as progressStorage from '../lib/game/progress-storage.ts';
import * as progressCodec from '../lib/game/progress-codec.ts';
import * as safePresentation from '../lib/game/journey-presentation.ts';
import * as boardQuality from '../lib/game/board-quality.ts';
import * as mainJourney from '../lib/game/main-journey.ts';
import * as activity from '../lib/platform/activity.ts';
import * as journeyFlow from '../lib/game/journey-flow.ts';
import * as navigation from '../lib/game/navigation.ts';
import * as firstPlay from '../lib/game/first-play.ts';
import * as wordFeedback from '../lib/game/word-feedback.ts';
import * as worldPresentation from '../lib/game/world-presentation.ts';
import * as scenePresentation from '../lib/game/scene.ts';
import * as boardPresentation from '../lib/game/board-view.ts';
import * as stories from '../lib/game/story-content.ts';
import * as riddleContent from '../lib/game/riddle-content.ts';
import * as achievementView from '../lib/game/achievement-view.ts';
import * as goalWordCard from '../lib/game/word-card.ts';
// Executes the real Solo logic. Minimal queued hooks/JSX/clock substitute for IO;
// this does not validate a DOM, concurrent React/StrictMode or a physical phone.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as catalog from '../lib/game/catalog.ts';
import * as engine from '../lib/game/engine.ts';
import * as content from '../lib/game/content.ts';
import * as progress from '../lib/game/progress.ts';
import * as discovery from '../lib/game/discovery.ts';
import * as chapterProgress from '../lib/studio/chapter-progress.ts';
import {RELEASE_BATCHES} from '../lib/studio/releases.ts';
import type {SavedLevel} from '../lib/game/progress.ts';
import {playModules} from './play-modules.ts';

const board=RELEASE_BATCHES[0]!.chapters[0]!.chapter.board;
const saved=(ids:number[],elapsed=0,hints=0)=>progress.cleanSave({
 strokes:ids.map(i=>board.placements[i]!),elapsed,hints,complete:false,stars:0},board);
const compiled=ts.transpileModule(readFileSync('components/game/Solo.tsx','utf8'),
 {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
type Node={type:unknown;props:Record<string,unknown>};
type Update=unknown|((previous:unknown)=>unknown);
type Slot={layout?:boolean;value?:unknown;ref?:{current:unknown};deps?:unknown[];cleanup?:()=>void;updates?:Update[]};
function nodes(value:unknown):Node[]{
 if(Array.isArray(value))return value.flatMap(nodes);
 if(!value||typeof value!=='object')return [];
 const node=value as Node;return [node,...['children','footer','aside','effect'].flatMap(key=>nodes(node.props?.[key]))];
}
function textOf(value:unknown):string{
 if(typeof value==='string')return value;
 if(Array.isArray(value))return value.map(textOf).join(' ');
 return value&&typeof value==='object'?['children','footer'].map(key=>textOf((value as Node).props?.[key])).join(' '):'';
}
function harness({initial=saved([]),practice=false,known=false,reduced=true,journeyId,frames=false}:{initial?:SavedLevel;practice?:boolean;known?:boolean;reduced?:boolean;journeyId?:string;/** Holds back what waits for a painted frame until paint(). */frames?:boolean}={}){
 let player=progress.emptyProgress();if(journeyId){player.guideDone=true;player.saves['route:'+journeyId]=initial;}
 const slots:Slot[]=[],effects:(()=>void)[]=[],writes:SavedLevel[]=[];
 const timers=new Map<number,{fn:()=>void;repeat:boolean;at:number}>();
 let cursor=0,timerId=0,now=0,pending=true,tree:unknown,resume:SavedLevel|undefined;
 const changed=(slot:Slot,deps:unknown[])=>!slot.deps||slot.deps.length!==deps.length||deps.some((v,i)=>!Object.is(v,slot.deps![i]));
 const hooks={
  useState(initial:unknown){
   const slot=slots[cursor++]??={value:typeof initial==='function'?initial():initial};
   return [slot.value,(next:Update)=>{(slot.updates??=[]).push(next);pending=true;}];
  },
  useRef(initial:unknown){const slot=slots[cursor++]??={};return slot.ref??={current:initial};},
  useMemo(compute:()=>unknown,deps:unknown[]){const slot=slots[cursor++]??={};if(changed(slot,deps)){slot.deps=deps;slot.value=compute();}return slot.value;},
  useEffect(effect:()=>void|(()=>void),deps:unknown[]){
   const slot=slots[cursor++]??={};
   if(changed(slot,deps)){slot.deps=deps;effects.push(()=>{slot.cleanup?.();const cleanup=effect();slot.cleanup=typeof cleanup==='function'?cleanup:undefined;});}
  }
 };
 const timer=(repeat:boolean)=>(fn:()=>void,ms:number)=>{const id=++timerId;timers.set(id,{fn,repeat,at:now+ms});return id;};
 const windowTarget=Object.assign(new EventTarget(),{matchMedia:()=>({matches:reduced})});
 const documentTarget=Object.assign(new EventTarget(),{hidden:false,documentElement:{dataset:{}}});
 const modules:Record<string,unknown>={
  '@/lib/game/board-quality':boardQuality,'@/lib/game/journey-presentation':safePresentation,
  react:{...hooks,useLayoutEffect(effect:()=>void|(()=>void),deps:unknown[]){const at=cursor;hooks.useEffect(effect,deps);slots[at]!.layout=true;}},'react/jsx-runtime':{jsx:(type:unknown,props:Record<string,unknown>)=>({type,props}),jsxs:(type:unknown,props:Record<string,unknown>)=>({type,props}),Fragment:'Fragment'},
  '@/lib/game/story-content':stories,'./OptionalGameScreens':{StoryStrip:'StoryStrip',StoryResult:'StoryResult'},'@/lib/game/riddle-content':riddleContent,'@/lib/game/catalog':catalog,'@/lib/game/engine':engine,'@/lib/game/content':content,
  '@/lib/game/progress':progress,'@/lib/game/achievement-view':achievementView,'@/lib/game/word-feedback':wordFeedback,'@/lib/game/word-card':goalWordCard,'@/lib/game/discovery':discovery,
  '@/lib/studio/chapter-progress':chapterProgress,'@/lib/game/telemetry':{track(){},pilotMetric},
  '@/lib/game/main-journey':mainJourney,'@/lib/platform/activity':activity,'@/lib/platform/runtime':{gameIsActive:()=>true},
  './common':{PlayLayout:'PlayLayout',PlayControls:'PlayControls',WordList:'WordList',Modal:'Modal',Help:'Help',useChime:()=>()=>{}},
  './AchievementLoop':{JourneyObjective:'JourneyObjective',VictorySummary:'VictorySummary',NextJourneyPreview:'NextJourneyPreview'}
 };
 const waiting=new Set<()=>void>(),heldFrame={afterFrame(run:()=>void){waiting.add(run);return ()=>{waiting.delete(run);};}};
 const resultHook:Record<string,unknown>={};
 vm.runInNewContext(ts.transpileModule(readFileSync('components/game/useResultPresentation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:resultHook,require:(n:string)=>n==='react'?hooks:n==='@/lib/platform/runtime'?{gameIsActive:()=>true}:wordFeedback,window:windowTarget,document:documentTarget,performance:{now:()=>now},setTimeout:timer(false),clearTimeout:(id:number)=>timers.delete(id)});
 modules['./useResultPresentation']=resultHook;
 const exports:Record<string,unknown>={};
 vm.runInNewContext(compiled,{exports,require:(name:string)=>frames&&name==='@/lib/game/after-frame'?heldFrame:name in playModules?playModules[name]:name==='@/lib/game/viewport'?viewport:name==='@/lib/game/reward-calendar'?rewardCalendar:name==='@/lib/game/features'?gameFeatures:name==='@/lib/game/authored-journey'?authoredJourney:name==='@/lib/game/journey-revisions'?journeyRevisions:name==='@/lib/game/progress-storage'?progressStorage:name==='@/lib/game/progress-codec'?progressCodec:name==='@/lib/game/journey-flow'?journeyFlow:name==='@/lib/game/navigation'?navigation:name==='@/lib/game/first-play'?firstPlay:name==='./FirstPlayGuide'?{FirstPlayGuide:'FirstPlayGuide'}:name==='@/lib/game/world-presentation'?worldPresentation:name==='@/lib/game/scene'?scenePresentation:name==='@/lib/game/board-view'?boardPresentation:modules[name]??{},
  window:windowTarget,document:documentTarget,performance:{now:()=>now},Event,
  setInterval:timer(true),setTimeout:timer(false),clearInterval:(id:number)=>timers.delete(id),clearTimeout:(id:number)=>timers.delete(id)
 });
 const play=exports['Solo'] as (props:unknown)=>unknown;
 const render=()=>{
  pending=false;cursor=0;
  for(const slot of slots)for(const update of slot.updates?.splice(0)??[])
   slot.value=typeof update==='function'?update(slot.value):update;
  tree=play({config:{themeId:journeyId?content.journeyById(journeyId)!.themeId:'hayvanlar',level:0,practice,journey:journeyId},progress:player,
   onProgress(update:(p:progress.Progress)=>progress.Progress){player=update(player);if(journeyId)writes.push(player.saves['route:'+journeyId]!);},onBack(){},onMap(){},onNext(){},external:journeyId?undefined:{board,save:initial,resume,
    personalBestKnown:known,title:'Deneme keşfi',note:'',onSave:(value:SavedLevel)=>writes.push(value)}});
  for(const effect of effects.splice(0))effect();
 };
 const find=(type:string)=>{const node=nodes(tree).find(n=>n.type===type);assert.ok(node,type+' should be present');return node;};
 return {
  hide(){documentTarget.hidden=true;documentTarget.dispatchEvent(new Event('visibilitychange'));},
  show(){documentTarget.hidden=false;documentTarget.dispatchEvent(new Event('visibilitychange'));},
  get player(){return player;},hint(){(find('PlayControls').props['onHint'] as ()=>void)();},
  choose(word:string){const button=nodes(tree).find(n=>n.type==='button'&&textOf(n).trim()===word);assert.ok(button,word+' should be offered');(button.props['onClick'] as ()=>void)();},
  writes,hasModal:()=>nodes(tree).some(n=>n.type==='Modal'),advance(ms:number){now+=ms;for(const [id,t] of [...timers])if(!t.repeat&&t.at<=now){timers.delete(id);t.fn();}},
  layout:()=>find('PlayLayout'),controls:()=>find('PlayControls'),result:()=>find('VictorySummary'),
  closeResult(){(find('Modal').props['onClose'] as ()=>void)();},
  showResult(){const button=nodes(tree).find(n=>n.type==='button'&&/Sonucu göster/.test(textOf(n)));assert.ok(button);(button.props['onClick'] as ()=>void)();},
  async settle(){for(let i=0;i<25;i++){await Promise.resolve();if(pending)render();}},
  get save(){assert.ok(writes.length);return writes.at(-1)!;},
  setResume(value:SavedLevel){resume=value;pending=true;},
  queueResumeThenCommit(value:SavedLevel,index:number){resume=value;pending=true;render();this.commit(index);},
  commit(index:number){const stroke=(find('PlayLayout').props['board'] as engine.Puzzle).placements[index]!;(find('PlayLayout').props['onCommit'] as (a:engine.Cell,b:engine.Cell)=>void)(stroke.a,stroke.b);},
  tick(seconds:number){now+=seconds*1000;for(const entry of [...timers.values()])if(entry.repeat)entry.fn();},
  expire(){for(const [id,entry] of [...timers])if(!entry.repeat){timers.delete(id);entry.fn();}},
  pause(){(find('PlayControls').props['onPause'] as ()=>void)();},
  help(){(find('PlayControls').props['onHelp'] as ()=>void)();},
  closeHelp(){(find('Help').props['onClose'] as ()=>void)();},
  has:(type:string)=>nodes(tree).some(n=>n.type===type),
  hasBurst:()=>nodes(tree).some(n=>n.props?.['className']==='word-success-burst'),
  text:()=>textOf(tree),
  paint(){for(const run of [...waiting]){waiting.delete(run);run();}},
  // React runs layout cleanups first when a screen goes away.
  close(){for(const layout of [true,false])for(const slot of slots)if(!!slot.layout===layout){slot.cleanup?.();delete slot.cleanup;}timers.clear();}
 };
}

describe('Solo live account resumption',()=>{
 it('excludes background time even when hide and show are batched before React paints',async()=>{
  const page=harness({initial:saved([],7)});try{await page.settle();page.hide();page.tick(20);page.show();await page.settle();assert.equal(page.save.elapsed,7);page.tick(10);await page.settle();assert.equal(page.save.elapsed,17);}finally{page.close();}
 });
 it('keeps a newly found local word and adds a different cloud word without a new run',async()=>{
  const page=harness({initial:saved([0],5)});
  try{
   await page.settle();page.commit(1);await page.settle();
   page.setResume(saved([2],30,1));await page.settle();
   assert.deepEqual(page.save.strokes.map(s=>s.id),board.placements.slice(0,3).map(s=>s.id));
   assert.equal(page.save.elapsed,30);assert.equal(page.save.hints,1);
   assert.match(page.text(),/Hesabındaki kelimeler bu tahtaya eklendi/);
  }finally{page.close();}
 });
 it('preserves both discoveries when resume and a fresh selection queue before the next render',async()=>{
  const page=harness({initial:saved([0],5)});
  try{
   await page.settle();page.queueResumeThenCommit(saved([2],30),1);await page.settle();
   assert.equal(page.save.strokes.length,3);
   for(const id of board.targets.slice(0,3).map(t=>t.id))assert(page.save.strokes.some(s=>s.id===id));
  }finally{page.close();}
 });
 it('advances from a hydrated elapsed time and preserves pause/resume timing',async()=>{
  const page=harness({initial:saved([0],2)});
  try{
   await page.settle();page.tick(10);await page.settle();assert.equal(page.save.elapsed,12);
   page.setResume(saved([1],45,2));await page.settle();assert.equal(page.save.elapsed,45);
   page.tick(1);await page.settle();assert.equal(page.save.elapsed,45,'a second alone is not worth a save');
   page.pause();await page.settle();assert.equal(page.save.elapsed,46,'a pause counts it');page.tick(5);await page.settle();assert.equal(page.save.elapsed,46);
   page.pause();await page.settle();page.tick(10);await page.settle();assert.equal(page.save.elapsed,56);
   assert.equal(page.save.hints,2);
  }finally{page.close();}
 });
 it('waits with the clock while a finger draws and then counts every second once',async()=>{
  const page=harness({initial:saved([0],2)}),finger={} as HTMLElement,view={Event,dispatchEvent:()=>true} as unknown as Window&typeof globalThis;
  try{
   await page.settle();viewport.setBoardDrawing(finger,true,view);page.tick(12);await page.settle();assert.equal(page.save.elapsed,2);
   viewport.setBoardDrawing(finger,false,view);page.tick(1);await page.settle();assert.equal(page.save.elapsed,15);
   page.tick(1);await page.settle();assert.equal(page.save.elapsed,15);
   viewport.setBoardDrawing(finger,true,view);page.tick(3);await page.settle();assert.equal(page.save.elapsed,15);
   page.commit(1);viewport.setBoardDrawing(finger,false,view);await page.settle();assert.equal(page.save.elapsed,19);
   page.tick(10);await page.settle();assert.equal(page.save.elapsed,29);
  }finally{viewport.setBoardDrawing(finger,false,view);page.close();}
 });
 it('does not turn account history into a fresh word burst or overlap an open help view',async()=>{
  const page=harness({initial:saved([0],5)});
  try{
   await page.settle();page.help();await page.settle();assert.equal(page.has('Help'),true);
   page.setResume(saved([0,1,2,3],20));await page.settle();page.expire();await page.settle();
   assert.equal(page.save.complete,true);assert.equal(page.hasBurst(),false);
   assert.equal(page.has('Help'),true);assert.equal(page.has('Modal'),false);
   page.closeHelp();await page.settle();assert.equal(page.has('Modal'),true);
  }finally{page.close();}
 });
 it('keeps a better completed result when an older partial or slower account snapshot arrives',async()=>{
  const best=saved([0,1,2,3],10),page=harness({initial:best});
  try{
   await page.settle();page.setResume(saved([0,1],90,2));await page.settle();
   assert.equal(page.save.complete,true);assert.equal(page.save.elapsed,10);assert.equal(page.save.stars,3);
   page.setResume(saved([0,1,2,3],30));await page.settle();assert.equal(page.save.elapsed,10);
  }finally{page.close();}
 });
});

describe('Solo replay stays separate from account history',()=>{
 it('starts empty and ignores late completed history while keeping its own words and time',async()=>{
  const page=harness({initial:saved([0,1,2,3],60),practice:true});
  try{
   await page.settle();assert.equal(page.save.strokes.length,0);assert.equal(page.save.complete,false);assert.equal(page.layout().props['readOnly'],false);assert.equal(page.controls().props['completed'],false);
   page.tick(5);page.commit(0);await page.settle();page.setResume(saved([0,1,2,3],20));await page.settle();
   assert.equal(page.save.strokes.length,1);assert.equal(page.save.complete,false);assert.equal(page.save.elapsed,5);
  }finally{page.close();}
 });
 for(const known of [false,true])it(`only announces a new personal best with a verified baseline: ${known}`,async()=>{
  const page=harness({initial:saved([0,1,2,3],60),practice:true,known});
  try{
   await page.settle();page.tick(30);await page.settle();
   for(let i=0;i<4;i++){page.commit(i);await page.settle();}
   page.expire();await page.settle();assert.equal(page.save.complete,true);assert.equal(page.save.elapsed,30);
   assert.equal(page.result().props['improved'],known);
   assert.equal(!!page.result().props['best'],known);
  }finally{page.close();}
 });
});


describe('Solo completed board review',()=>{
 it('keeps the board visible and read-only through result, help and result return without altering the saved best',async()=>{
  const page=harness({initial:saved([0,1,2,3],18,1)});
  try{
   await page.settle();const before=JSON.stringify(page.save);assert.equal(page.controls().props['completed'],true);assert.equal(page.layout().props['readOnly'],true);
   page.closeResult();await page.settle();assert.equal(page.has('Modal'),false);assert.equal(page.layout().props['paused'],false);assert.match(textOf(page.layout().props['aside']),/Bölüm tamamlandı/);
   page.pause();await page.settle();assert.equal(page.layout().props['paused'],false);assert.equal(page.controls().props['completed'],true);
   page.help();await page.settle();assert.equal(page.has('Help'),true);assert.equal(page.has('Modal'),false);assert.equal(page.layout().props['paused'],true);
   page.closeHelp();await page.settle();assert.equal(page.layout().props['paused'],false);page.showResult();await page.settle();assert.equal(page.has('Modal'),true);
   page.tick(30);await page.settle();assert.equal(JSON.stringify(page.save),before);
  }finally{page.close();}
 });
 it('releases an existing pause into visible review when an account merge completes the board',async()=>{
  const page=harness({initial:saved([0],8)});
  try{
   await page.settle();page.pause();await page.settle();assert.equal(page.layout().props['paused'],true);
   page.setResume(saved([0,1,2,3],20,1));await page.settle();page.expire();await page.settle();
   assert.equal(page.save.complete,true);assert.equal(page.layout().props['readOnly'],true);assert.equal(page.layout().props['paused'],false);assert.equal(page.controls().props['completed'],true);
   page.closeResult();await page.settle();page.tick(10);await page.settle();assert.equal(page.save.elapsed,20);
  }finally{page.close();}
 });
});

it('saves the last word immediately while the result waits for its visible landing',async()=>{
 const page=harness({initial:saved([0,1,2]),reduced:false});try{await page.settle();page.commit(3);await page.settle();assert.equal(page.save.complete,true);assert.equal(page.layout().props['readOnly'],true);assert.equal(page.hasModal(),false);page.advance(wordFeedback.WORD_RESULT_DELAY_MS-1);await page.settle();assert.equal(page.hasModal(),false);page.advance(1);await page.settle();assert.equal(page.layout().props['departing'],true);assert.equal(page.hasModal(),false);page.advance(wordFeedback.RESULT_EXIT_MS);await page.settle();assert.equal(page.hasModal(),true);}finally{page.close();}
});
it('resumes local play automatically after background without counting hidden time or closing help',async()=>{
 const page=harness({initial:saved([],5)});try{await page.settle();page.tick(2);await page.settle();assert.equal(page.save.elapsed,5);page.hide();await page.settle();assert.equal(page.save.elapsed,7);assert.equal(page.layout().props['paused'],true);page.tick(30);await page.settle();assert.equal(page.save.elapsed,7);page.show();await page.settle();assert.equal(page.layout().props['paused'],false);page.tick(2);await page.settle();page.help();await page.settle();assert.equal(page.save.elapsed,9);await page.settle();page.hide();await page.settle();page.show();await page.settle();assert.equal(page.has('Help'),true);assert.equal(page.layout().props['paused'],true);page.closeHelp();await page.settle();assert.equal(page.layout().props['paused'],false);}finally{page.close();}
});


it('saves at most once every ten seconds while nothing is found, and loses no second on the way out',async()=>{
 const page=harness({initial:saved([],5)});
 await page.settle();const before=page.writes.length;
 for(let i=0;i<9;i++){page.tick(1);await page.settle();}
 assert.equal(page.writes.length,before,'nine quiet seconds store nothing');
 page.tick(1);await page.settle();assert.equal(page.writes.length,before+1);assert.equal(page.save.elapsed,15);
 page.tick(4);await page.settle();assert.equal(page.save.elapsed,15);page.close();assert.equal(page.save.elapsed,19,'leaving stores the rest');
 const after=page.writes.length;page.close();assert.equal(page.writes.length,after);
 const idle=harness({initial:saved([],5)});await idle.settle();idle.pause();await idle.settle();idle.tick(30);const kept=idle.writes.length;idle.close();
 assert.equal(idle.writes.length,kept,'a paused board has nothing to add');assert.equal(idle.save.elapsed,5);
});
it('paints a found word before storing it; hiding, leaving and the last word never wait',async()=>{
 const ids=(page:ReturnType<typeof harness>)=>page.save.strokes.length;
 const page=harness({initial:saved([0]),frames:true});
 try{
  await page.settle();assert.equal(ids(page),1,'opening a chapter stores it at once');
  page.commit(1);await page.settle();assert.equal(page.layout().props['strokes']&&(page.layout().props['strokes'] as unknown[]).length,2,'on the board');assert.equal(ids(page),1);
  page.paint();assert.equal(ids(page),2);
  page.commit(2);await page.settle();assert.equal(ids(page),2);page.hide();assert.equal(ids(page),3,'the app goes to the background');page.show();await page.settle();
  page.commit(3);await page.settle();assert.equal(page.save.complete,true,'the last word is stored with its own frame');
 }finally{page.close();}
 const left=harness({initial:saved([0]),frames:true});await left.settle();left.commit(1);await left.settle();assert.equal(ids(left),1);left.close();assert.equal(ids(left),2,'leaving stores the waiting word');
 left.paint();assert.equal(ids(left),2);
});

it('resumes a legacy alternate stroke on the safe board, hints there, and persists new finds in canonical coordinates',async()=>{
 const j=mainJourney.MAIN_JOURNEY[5]!.chapter,canonical=content.journeyBoard(j);
 const target=canonical.targets.find(t=>boardQuality.wordSegments(canonical.grid,t.text).length>1)!;
 const alternate=boardQuality.wordSegments(canonical.grid,target.text).at(-1)!;
 const old=progress.cleanSave({strokes:[{id:target.id,a:alternate.b,b:alternate.a}],elapsed:14,hints:0,complete:false,stars:0},canonical);
 const page=harness({initial:old,journeyId:j.id});
 try{
  await page.settle();const display=page.layout().props['board'] as engine.Puzzle;
  assert.deepEqual(boardQuality.boardIssues(display),[]);assert.notDeepEqual(display.grid,canonical.grid);
  assert.deepEqual(JSON.parse(JSON.stringify(page.save.strokes)),old.strokes);
  page.tick(10);await page.settle();assert.equal(page.save.elapsed,24);
  const next=goalWordCard.hintTarget(display,page.save.strokes,null)!;
  page.hint();await page.settle();page.choose(next.text);await page.settle();assert.deepEqual(page.layout().props['hint'],display.placements.find(p=>p.id===next.id)!.a);
  for(let i=0;i<display.placements.length;i++){page.commit(i);await page.settle();}
  assert.equal(page.save.complete,true);assert.equal(page.save.stars,2);
  assert.deepEqual(JSON.parse(JSON.stringify(page.save.strokes[0])),old.strokes[0]);
  const loaded=progress.loadProgress(JSON.stringify(page.player));
  assert.deepEqual(loaded.saves['route:'+j.id],JSON.parse(JSON.stringify(page.save)));
  for(const stroke of page.layout().props['strokes'] as engine.Stroke[])assert.equal(engine.match(display,stroke.a,stroke.b)?.id,stroke.id);
 }finally{page.close();}
});

it('resumes revision two on its distinct board and persists the logical save key through a found word',async()=>{
 const chapter=journeyRevisions.journeyRevision('ufuk-gok-1',2)!,canonical=content.journeyBoard(chapter);
 const initial=progress.cleanSave({revision:2,strokes:canonical.placements.slice(0,1),elapsed:23,hints:1,complete:false,stars:0},canonical);
 const h=harness({journeyId:chapter.id,initial});await h.settle();
 assert.equal((h.layout().props['board'] as engine.Puzzle).targets.length,5);assert.equal((h.layout().props['strokes'] as engine.Stroke[]).length,1);
 h.commit(1);await h.settle();assert.equal(h.player.saves['route:'+chapter.id]!.revision,2);assert.equal(h.player.saves['route:'+chapter.id]!.strokes.length,2);
 assert.equal(Object.keys(h.player.saves).some(key=>key.includes('@')),false);assert.deepEqual(progress.readProgress(progressCodec.encodeProgress(h.player)),JSON.parse(JSON.stringify(h.player)));h.close();
});
