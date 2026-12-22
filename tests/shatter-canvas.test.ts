import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as shatter from '../lib/game/shatter.ts';
import * as air from '../lib/game/world-air.ts';

type Layer={word(job:Record<string,unknown>):()=>void;sheet(job:Record<string,unknown>):()=>void;air(job:Record<string,unknown>):()=>void;clear():void;remove():void};
/** Runs the real canvas layer on a fake 2D context that, like Safari on iOS 15, has no roundRect. */
function harness({fail=0,context=true}={}){
 const calls:string[]=[];let frames:((now:number)=>void)[]=[],drawn=0;
 const make=()=>({width:0,height:0,className:'',setAttribute(){},removed:false,remove(){this.removed=true;},getContext:()=>context?ctx:null});
 const ctx:Record<string,unknown>=new Proxy({} as Record<string,unknown>,{get(target,key:string){
  if(key==='roundRect')return undefined;
  if(key in target)return target[key];
  if(key==='createPattern')return ()=>({setTransform(){}});
  if(key==='measureText')return ()=>({fontBoundingBoxAscent:20,fontBoundingBoxDescent:5});
  return (...args:unknown[])=>{calls.push(key);for(const a of args)if(typeof a==='number')assert(Number.isFinite(a),key+' got '+a);if(key==='fill'&&++drawn===fail)throw new Error('context lost');};
 }});
 const canvases:ReturnType<typeof make>[]=[],screen={clientWidth:393,clientHeight:852,children:[] as unknown[],appendChild(node:unknown){this.children.push(node);}};
 const exports:{shatterCanvas?:(screen:unknown)=>Layer}={};
 vm.runInNewContext(ts.transpileModule(readFileSync('components/game/shatterCanvas.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:(name:string)=>name.endsWith('world-air')?air:shatter,Path2D:class{},window:{devicePixelRatio:3},DOMMatrix:class{},document:{createElement:()=>{const c=make();canvases.push(c);return c;}},requestAnimationFrame:(fn:(now:number)=>void)=>frames.push(fn),cancelAnimationFrame:()=>{frames=[];}});
 const layer=exports.shatterCanvas!(screen);
 return {layer,calls,screen,canvases,get waiting(){return frames.length;},frame(now:number){const due=frames;frames=[];for(const fn of due)fn(now);},
  play(from:number,to:number){let n=0;for(let now=from;now<=to&&frames.length;now+=16){this.frame(now);n++;}return n;}};
}
const word=(more={})=>({cells:[[40,300],[90,300],[140,300],[190,300]],cell:44,color:'rgb(255, 140, 170)',seed:'k',start:0,step:70,breakAfter:260,...more});
const sheet=(more={})=>({x:10,y:200,width:370,height:416,radius:20,color:'#fff',letters:[{text:'K',x:20,y:20}],font:'700 26px Manrope',ink:'#171924',start:0,breakAfter:300,seed:'k',...more});

describe('breaking layer on the play screen',()=>{
 it('draws one word on iOS 15, announces the break once, then stops asking for frames and leaves nothing behind',()=>{
  const h=harness();let broke=0;
  h.layer.word(word({tier:()=>3,special:true,onBreak:()=>{broke++;}}));
  assert.equal(h.canvases.length,1);assert.equal(h.canvases[0]!.width,786,'sharp, but never more than two pixels per point');
  const n=h.play(0,3000);
  assert.equal(broke,1);assert(h.calls.includes('arcTo')&&h.calls.includes('fill'));assert(n*16<260+900,'over in about a second: '+n);
  assert.equal(h.waiting,0);assert.equal(h.calls.at(-1),'clearRect');
 });
 it('breaks the board once and hides it only at that moment',()=>{
  const h=harness();const at:number[]=[];let now=0;
  h.layer.sheet(sheet({onBreak:()=>at.push(now)}));
  for(;now<2000&&h.waiting;now+=16)h.frame(now);
  assert.equal(at.length,1);assert(at[0]!>=300&&at[0]!<=316);assert(now<300+110+620+60);assert.equal(h.calls.at(-1),'clearRect');
 });
 it('stops one effect without touching another, and clears everything at once',()=>{
  const h=harness();const stop=h.layer.word(word());h.layer.word(word({seed:'b'}));h.frame(16);stop();h.frame(32);assert.equal(h.waiting,1);
  h.layer.clear();assert.equal(h.waiting,0);assert.equal(h.calls.at(-1),'clearRect');
  h.layer.word(word());h.layer.remove();assert.equal(h.waiting,0);assert(h.canvases[0]!.removed);
 });
 it('drops a failing effect instead of freezing half of it on the board; no canvas means no effect',()=>{
  const h=harness({fail:4});h.layer.word(word());h.play(0,3000);assert.equal(h.waiting,0);assert.equal(h.calls.at(-1),'clearRect');
  const none=harness({context:false});none.layer.word(word())();none.layer.sheet(sheet())();assert.equal(none.waiting,0);
 });
});
