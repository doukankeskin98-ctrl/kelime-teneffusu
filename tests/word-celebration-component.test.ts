import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {instantFrame} from './play-modules.ts';
import ts from 'typescript';
import * as engine from '../lib/game/engine.ts';
import * as projection from '../lib/game/board-projection.ts';
import * as view from '../lib/game/board-view.ts';
import * as feedback from '../lib/game/word-feedback.ts';
import * as colors from '../lib/game/stroke-color.ts';
import * as celebration from '../lib/game/word-celebration.ts';
import * as shatter from '../lib/game/shatter.ts';
import * as air from '../lib/game/world-air.ts';

type Anim={target:{dataset?:{cell?:string}};cancelled:boolean;cancel():void;onfinish?:(()=>void)|null};
type Slot={current?:unknown;deps?:unknown[];cleanup?:(()=>void)|void};
type Stroke={id:string;a:[number,number];b:[number,number]};
type Props=Record<string,unknown>;
type Break={cells:readonly (readonly [number,number])[];seed:string;start:number;breakAfter:number;special?:boolean;color:string;letters?:{text:string}[];onBreak?:()=>void;sheet:boolean;live:boolean};
/** Runs the real WordCelebration component against a small fake DOM: 6×6 board, word i on row i. */
function harness({initial=[] as string[],targets=2,mine=(id:string)=>id.length>0,counter=false,wait=true,queue=undefined as (()=>void)[]|undefined}={}){
 const slots:Slot[]=[],effects:(()=>void)[]=[],timers=new Map<number,{fn:()=>void;ms:number}>(),animations:Anim[]=[],nodes=new Set<object>();
 const breaks:Break[]=[],bursts:Record<string,unknown>[]=[];let cursor=0,time=0,reduced=false,removed=0,measured=0,prepared=0;
 const active=true;
 const animate=function(this:Anim['target']){const a:Anim={target:this,cancelled:false,cancel(){this.cancelled=true;}};animations.push(a);return a;};
 const rect=(r:number,c:number)=>({left:c*50,top:150+r*50,width:50,height:50});
 const letters=new Map<string,object>();
 for(let r=0;r<6;r++)for(let c=0;c<6;c++){const cell=`${r},${c}`;letters.set(cell,{dataset:{cell},textContent:'KALEXX'[c],animate,getBoundingClientRect:()=>rect(r,c)});}
 const svg={querySelector:(s:string)=>({animate,ink:s}),appendChild:(node:object)=>{nodes.add(node);}};
 const stage={};
 const letterBoard={animate,closest:()=>stage,getBoundingClientRect:()=>({left:0,top:150,width:300,height:300}),querySelector:(s:string)=>s==='svg.board-ink'?svg:letters.get(/data-cell="([^"]+)"/.exec(s)?.[1]??'')??null,querySelectorAll:()=>[...letters.values()]};
 const chip={getBoundingClientRect:()=>({left:10,top:70,width:80,height:30})};
 const events:string[]=[],count=Object.assign(new EventTarget(),{isConnected:true,animate,getBoundingClientRect:()=>({left:250,top:60,width:32,height:18})});
 for(const type of ['kt:word-flying','kt:word-landed'])count.addEventListener(type,e=>events.push(type.slice(8)+':'+String((e as CustomEvent<{group:number}>).detail.group)));
 const screen={dataset:{} as Record<string,string>,isConnected:true,getBoundingClientRect:()=>({left:0,top:0}),querySelector:(s:string)=>s==='.letter-board'?letterBoard:s.startsWith('[data-word-part')?chip:s==='[data-word-counter]'&&counter?count:null,querySelectorAll:()=>[chip],appendChild:(node:object)=>{nodes.add(node);}};
 const element=()=>({className:'',style:{} as Record<string,string>,setAttribute(){},appendChild(){},animate,remove(){nodes.delete(this);}});
 const doc=Object.assign(new EventTarget(),{hidden:false,documentElement:{dataset:{} as Record<string,string>},createElement:element,createElementNS:element});
 const motion=Object.defineProperty(new EventTarget(),'matches',{get:()=>reduced});
 const win=Object.assign(new EventTarget(),{matchMedia:()=>motion});
 const hooks={useLayoutEffect:(fn:()=>(()=>void)|void,deps:unknown[])=>hooks.useEffect(fn,deps),useRef(value:unknown){return slots[cursor++]??={current:value};},useEffect(fn:()=>(()=>void)|void,deps:unknown[]){const i=cursor++,slot=slots[i];if(!slot||deps.some((d,j)=>!Object.is(d,slot.deps?.[j]))){slots[i]={deps,cleanup:slot?.cleanup};effects.push(()=>{slots[i]!.cleanup?.();slots[i]!.cleanup=fn();});}}};
 const modules:Record<string,unknown>={react:hooks,'@/lib/game/after-frame':queue?{...instantFrame,writeTogether:(write:()=>void)=>queue.push(write)}:instantFrame,'@/lib/game/viewport':{boardIsHeld:()=>false},'@/lib/game/engine':engine,'@/lib/game/board-projection':projection,'@/lib/game/board-view':view,'@/lib/game/word-feedback':feedback,'@/lib/game/stroke-color':colors,'@/lib/game/word-celebration':celebration,'@/lib/game/shatter':shatter,'@/lib/game/world-air':air,'./shatterCanvas':{shatterCanvas:()=>({measure(){measured++;},prepare(){prepared++;},word(job:Break){const b={...job,sheet:false,live:true};breaks.push(b);return ()=>{b.live=false;};},sheet(job:Break){const b={...job,sheet:true,live:true};breaks.push(b);return ()=>{b.live=false;};},air(job:Record<string,unknown>){bursts.push(job);return ()=>{};},clear(){for(const b of breaks)b.live=false;},remove(){this.clear();removed++;}})},'@/lib/platform/runtime':{gameIsActive:()=>active}};
 const exports:{WordCelebration?:(props:Props)=>unknown}={};
 vm.runInNewContext(ts.transpileModule(readFileSync('components/game/WordCelebration.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:(name:string)=>{if(!(name in modules))throw new Error('unmapped '+name);return modules[name];},window:win,document:doc,performance:{now:()=>1000},getComputedStyle:(node:object,pseudo?:string)=>pseudo?{borderTopLeftRadius:'20px',backgroundColor:'rgb(255, 255, 255)'}:{stroke:'rgb(1, 2, 3)',fontWeight:'700',fontSize:'26px',fontFamily:'Manrope',color:'rgb(23, 25, 36)'},MutationObserver:undefined,CustomEvent,CSS:{escape:(s:string)=>s},setTimeout:(fn:()=>void,ms:number)=>{timers.set(++time,{fn,ms});return time;},clearTimeout:(id:number)=>timers.delete(id)});
 const stroke=(id:string):Stroke=>({id,a:[Number(id),0],b:[Number(id),3]});
 const props:Props={root:{current:screen},scope:'A',board:{size:6,grid:Array.from({length:6},()=>[...'KALEXX']),targets:Array.from({length:targets},(_,i)=>({id:String(i),group:i,text:'KALE',label:'KALE'}))},confirmed:initial.map(stroke),ink:{color:()=>'#ff0000',mine:(id:string)=>mine(id)},turned:false,paused:false};
 const render=(changes:Props={})=>{Object.assign(props,changes);cursor=0;exports.WordCelebration!(props);while(effects.length)effects.shift()!();};render();
 /** Runs what is due within `ms`; the clock of the board itself does not move. */
 const elapse=(ms:number)=>{for(const [id,t] of [...timers])if(t.ms<=ms&&timers.delete(id))t.fn();};if(wait)elapse(1000);
 const live=()=>animations.filter(a=>!a.cancelled);
 return {render,stroke,props,animations,live,nodes,timers,events,breaks,screen,get removed(){return removed;},get prepared(){return prepared;},get measured(){return measured;},
  cellsAnimated:()=>[...new Set(live().filter(a=>a.target?.dataset?.cell).map(a=>a.target.dataset!.cell))].sort(),
  reduce(){reduced=true;},elapse,expire(){for(const t of [...timers.values()])t.fn();},close(){for(const slot of slots)slot.cleanup?.();}};
}

describe('WordCelebration component',()=>{
 it('tells the counter about the flight before anything is drawn, so a new number never shows and drops back',()=>{
  const queue:(()=>void)[]=[],h=harness({counter:true,queue});
  try{
   h.render({confirmed:[h.stroke('0')]});
   assert.deepEqual(h.events,['flying:0'],'the drawing still waits');assert.equal(h.animations.length,0);
   queue.splice(0).forEach(write=>write());assert(h.animations.length>0);assert.deepEqual(h.events,['flying:0']);
   h.expire();assert.deepEqual(h.events,['flying:0','landed:0']);
  }finally{h.close();}
 });
 it('gives the count back and draws nothing when the board closes before its drawing begins',()=>{
  const queue:(()=>void)[]=[],h=harness({counter:true,queue});
  h.render({confirmed:[h.stroke('0')]});h.close();
  assert.deepEqual(h.events,['flying:0','landed:0']);
  queue.splice(0).forEach(write=>write());assert.equal(h.live().length,0);assert.equal(h.breaks.length,0);
 });
 it('pops exactly the found word\'s letters, adds the shine, and cleans everything up when it ends',()=>{
  const h=harness();
  try{
   h.render({confirmed:[h.stroke('0')]});
   assert.deepEqual(h.cellsAnimated(),['0,0','0,1','0,2','0,3']);
   assert.equal(h.nodes.size,1,'one shine line');
   h.expire();h.expire();
   assert.equal(h.nodes.size,0);assert.equal(h.timers.size,0);assert.ok(h.animations.every(a=>a.cancelled));
  }finally{h.close();}
 });
 it('stays silent for an opponent\'s word and for words restored from a save',()=>{
  const rival=harness({mine:()=>false});
  try{rival.render({confirmed:[rival.stroke('0')]});assert.equal(rival.animations.length,0);assert.equal(rival.nodes.size,0);}finally{rival.close();}
  const restored=harness({initial:['0']});
  try{restored.render();restored.render({confirmed:[restored.stroke('0')]});assert.equal(restored.animations.length,0);}finally{restored.close();}
 });
 it('withdraws a refused or stolen word at once: animations cancelled, shine removed, timers cleared',()=>{
  const h=harness();
  try{
   h.render({preview:h.stroke('0')});
   assert.ok(h.live().length>0);
   h.render({preview:null});
   assert.equal(h.live().length,0);assert.equal(h.nodes.size,0);assert.equal(h.timers.size,0);
  }finally{h.close();}
 });
 it('the last word ripples the whole board, and the end-of-board pause lets it play out',()=>{
  const h=harness({initial:['0']});
  try{
   h.render({confirmed:[h.stroke('0'),h.stroke('1')]});
   assert.equal(h.cellsAnimated().length,36,'own word plus the rest of the board');
   h.render({paused:true});
   assert.equal(h.cellsAnimated().length,36,'finishing pauses play but not the flourish');
  }finally{h.close();}
  const mid=harness({targets:3});
  try{mid.render({confirmed:[mid.stroke('0')]});assert.ok(mid.live().length>0);mid.render({paused:true});assert.equal(mid.live().length,0,'a real pause mid-board still stops it');}finally{mid.close();}
 });
 it('animates the cells shown on screen when the board is turned',()=>{
  const h=harness();
  try{h.render({turned:true});h.render({confirmed:[h.stroke('0')]});assert.deepEqual(h.cellsAnimated(),['5,2','5,3','5,4','5,5']);}finally{h.close();}
 });
 it('a turn, or reduced motion, never replays or starts a celebration',()=>{
  const h=harness();
  try{h.render({confirmed:[h.stroke('0')]});h.render({turned:true});assert.equal(h.live().length,0);assert.equal(h.nodes.size,0);}finally{h.close();}
  const r=harness();
  try{r.reduce();r.render({confirmed:[r.stroke('0')]});assert.equal(r.animations.length,0);}finally{r.close();}
 });
 it('stars fly into the word counter, which is told once when the word lifts off and once when it lands',()=>{
  const h=harness({counter:true});
  try{
   h.render({confirmed:[h.stroke('0')]});
   assert.deepEqual(h.events,['flying:0']);
   assert.equal(h.nodes.size,1,'the frame of the found word builds no stars');h.elapse(celebration.thunkAt(4));
   const flights=h.live().filter(a=>a.onfinish);assert.equal(flights.length,1,'the last of the stars carries the landing');
   assert.equal(h.nodes.size,1+celebration.starCount(4),'shine plus four stars for a four-letter word');
   flights[0]!.onfinish!();assert.deepEqual(h.events,['flying:0','landed:0']);
   h.expire();h.expire();assert.deepEqual(h.events,['flying:0','landed:0'],'cleanup never lands the word twice');assert.equal(h.nodes.size,0);
  }finally{h.close();}
 });
 it('a withdrawn word hands its count back at once; rivals, restores and reduced motion launch no stars',()=>{
  const h=harness({counter:true});
  try{h.render({preview:h.stroke('0')});h.render({preview:null});assert.deepEqual(h.events,['flying:0','landed:0']);}finally{h.close();}
  const rival=harness({counter:true,mine:()=>false});
  try{rival.render({confirmed:[rival.stroke('0')]});assert.deepEqual(rival.events,[]);}finally{rival.close();}
  const calm=harness({counter:true});
  try{calm.reduce();calm.render({confirmed:[calm.stroke('0')]});assert.deepEqual(calm.events,[]);}finally{calm.close();}
  const back=harness({counter:true,initial:['0']});
  try{back.render();assert.deepEqual(back.events,[]);}finally{back.close();}
 });
 it('makes the breaking canvas ready before the first word, and measures it with the word, not after it',()=>{
  const h=harness();
  try{assert.equal(h.prepared,1);assert.equal(h.measured,0);h.render({confirmed:[h.stroke('0')]});assert.equal(h.measured,1);assert.equal(h.breaks.length,1);}finally{h.close();}
  const quick=harness({wait:false});
  try{quick.render({confirmed:[quick.stroke('0')]});quick.elapse(1000);assert.equal(quick.breaks.length,1);assert.equal(quick.prepared,0,'a word found sooner keeps its canvas: preparing would wipe the break');}finally{quick.close();}
 });
 it('star plan: at most five, spread from the first to the last letter, landing before cleanup',()=>{
  assert.deepEqual(celebration.starLetters(4),[0,1,2,3]);assert.deepEqual(celebration.starLetters(9),[0,2,4,6,8]);assert.deepEqual(celebration.starLetters(1),[0]);assert.deepEqual(celebration.starLetters(0),[]);
  for(const n of [2,5,9,13])assert.ok(celebration.starsLandAt(n)>celebration.thunkAt(n)&&celebration.starsLandAt(n)<2000);
 });
 it('breaks a shell over exactly the found word on the thunk, and a withdrawn word takes its shell with it',()=>{
  const h=harness({targets:3});
  try{
   h.render({confirmed:[h.stroke('0')]});
   assert.equal(h.breaks.length,1);const shell=h.breaks[0]!;
   assert.deepEqual(shell.cells.map(c=>[...c]),[[25,175],[75,175],[125,175],[175,175]],'letter centres on the screen');
   assert.equal(shell.start,1000);assert.equal(shell.breakAfter,celebration.thunkAt(4),'breaks with the haptic thunk');
   assert.equal(shell.color,'rgb(1, 2, 3)','the colour drawn on the board');assert.equal(shell.special,false);
   h.render({confirmed:[h.stroke('0')],preview:h.stroke('1')});assert.equal(h.breaks.length,2);
   h.render({preview:null});assert.equal(h.breaks[1]!.live,false);assert.equal(h.breaks[0]!.live,true);
  }finally{h.close();}
  assert.equal(h.removed,1);assert.ok(h.breaks.every(b=>!b.live));
  const calm=harness();try{calm.reduce();calm.render({confirmed:[calm.stroke('0')]});assert.equal(calm.breaks.length,0,'reduced motion breaks nothing');}finally{calm.close();}
 });
 it('a finished chapter breaks every earlier word in the order it was found; other modes break only the last',()=>{
  const ids=(h:ReturnType<typeof harness>)=>h.breaks.filter(b=>!b.sheet).map(b=>b.seed.split(':')[0]);
  const h=harness({initial:['2','0'],targets:3});
  try{
   h.render({finale:'words',ink:undefined,confirmed:[h.stroke('2'),h.stroke('0'),h.stroke('1')]});
   assert.deepEqual(ids(h),['1','2','0']);
   const [last,a,b]=h.breaks,when=(x:Break)=>x.start+x.breakAfter;
   assert.ok(when(last!)<when(a!)&&when(a!)<when(b!));assert.ok(!h.breaks.some(x=>x.sheet));
  }finally{h.close();}
  for(const changes of [{},{finale:'words',ink:{color:()=>'#ff0000',mine:()=>true}}] as Props[]){
   const other=harness({initial:['2','0'],targets:3});
   try{other.render({...changes,...(changes['finale']?{}:{ink:undefined}),confirmed:[other.stroke('2'),other.stroke('0'),other.stroke('1')]});assert.deepEqual(ids(other),['1']);}finally{other.close();}
  }
  const early=harness({initial:['2'],targets:3});
  try{early.render({finale:'board',ink:undefined,confirmed:[early.stroke('2'),early.stroke('0')]});assert.deepEqual(ids(early),['0'],'nothing extra before the last word');}finally{early.close();}
 });
 it('a hard chapter breaks the board last, with every letter printed on it, and gives the board back',()=>{
  const h=harness({initial:['0'],targets:2});
  try{
   h.render({finale:'board',ink:undefined,confirmed:[h.stroke('0'),h.stroke('1')]});
   const sheet=h.breaks.find(b=>b.sheet)!;assert.ok(sheet);assert.equal(sheet.letters!.length,36);assert.equal(sheet.letters!.map(l=>l.text).join('').slice(0,6),'KALEXX');
   assert.ok(h.breaks.filter(b=>!b.sheet).every(b=>b.start+b.breakAfter<sheet.start+sheet.breakAfter));
   assert.equal(h.screen.dataset['shattered'],undefined);sheet.onBreak!();assert.equal(h.screen.dataset['shattered'],'true');
   h.expire();h.expire();assert.equal(h.screen.dataset['shattered'],undefined,'replaying the chapter finds its board');assert.ok(!sheet.live);
  }finally{h.close();}
 });
});
