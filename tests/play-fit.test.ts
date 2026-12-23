// Controlled layout boxes exercise real fitting/observation code, not a browser engine.
import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import vm from 'node:vm';
import {measurePlayFrame,attachPlayFit,attachBoardSize,setBoardDrawing} from '../lib/game/viewport.ts';
import {attachLegacyTouch,openGameDialog} from '../lib/game/legacy-ui.ts';
import {installBrowserCompat} from '../lib/game/browser-compat.ts';
import {readFileSync,readdirSync} from 'node:fs';

function element(width=380,height=40){
 const values=new Map<string,string>(),attributes=new Map<string,string>(),node:any=new EventTarget();
 Object.assign(node,{rect:{width,height,top:0,left:0},css:{display:'block',marginTop:'0',marginBottom:'0',paddingTop:'0',paddingBottom:'0',paddingLeft:'0',paddingRight:'0',borderTopWidth:'0',borderBottomWidth:'0',borderLeftWidth:'0',borderRightWidth:'0',rowGap:'0',flexDirection:'row'},children:[],style:{getPropertyValue:(name:string)=>values.get(name)??'',setProperty:(name:string,value:string)=>{values.set(name,value);},removeProperty:(name:string)=>values.delete(name)},classList:{add(){},remove(){}},getBoundingClientRect(){const r=this.rect;return {...r,height:Number.parseFloat(values.get('height')??'')||r.height,bottom:r.top+(Number.parseFloat(values.get('height')??'')||r.height)};},getClientRects:()=>[{}],setAttribute:(name:string,value:string)=>attributes.set(name,value),removeAttribute:(name:string)=>attributes.delete(name),getAttribute:(name:string)=>attributes.get(name),querySelector:()=>null,querySelectorAll:()=>[],isConnected:true});
 Object.defineProperties(node,{clientWidth:{get:()=>node.rect.width},clientHeight:{get:()=>node.getBoundingClientRect().height}});return node;
}
function browser(height=628){
 const frames=new Map<number,()=>void>(),view:any=new EventTarget();let id=0;
 Object.assign(view,{innerHeight:height,Event,getComputedStyle:(node:any)=>({...node.css,getPropertyValue:(name:string)=>node.css[name]??''}),requestAnimationFrame:(fn:()=>void)=>{frames.set(++id,fn);return id;},cancelAnimationFrame:(id:number)=>frames.delete(id)});
 return {view,frames,flush(){const f=[...frames.values()];frames.clear();f.forEach(fn=>fn());}};
}
function fixture(width=384,height=628,stacked=true){
 const b=browser(height),screen=element(width,9000),stage=element(width,8000),panel=element(),columns=element(),targets=element(),heading=element(width,44),hud=element(width,50),preview=element(width,22),controls=element(width,44),words=element(width,80),scroll=element(),board=element(),container=element();
 screen.rect.top=12;screen.ownerDocument={};screen.parentElement=container;stage.contains=(node:unknown)=>node===stage;container.css.paddingBottom='8';screen.closest=()=>container;
 hud.css.marginTop='6';columns.css.marginTop='6';columns.css.display=stacked?'flex':'grid';columns.css.flexDirection=stacked?'column':'row';
 panel.css.paddingTop=panel.css.paddingBottom='8';panel.css.borderTopWidth=panel.css.borderBottomWidth='1';stage.css.marginTop=controls.css.marginTop='5';
 scroll.css.paddingLeft=scroll.css.paddingRight='2';board.css.borderLeftWidth=board.css.borderRightWidth='1';targets.css.marginBottom=stacked?'6':'0';
 targets.children=[words];panel.children=[preview,stage,controls];
 const selectors:Record<string,any>={'.play-columns':columns,'.board-panel':panel,'.targets-panel':targets,'.play-heading':heading,'.play-hud':hud};
 screen.querySelector=(selector:string)=>selectors[selector]??null;screen.querySelectorAll=()=>[heading,hud,targets,preview,controls];stage.querySelector=(selector:string)=>selector==='.board-scroll'?scroll:board;
 return {...b,screen,stage,columns,targets,heading,hud,preview,controls,words,panel};
}
describe('complete board fits measured browser space',()=>{
 it('uses tablet portrait space and does not make enlarged boards smaller than their viewport',()=>{
  for(const [w,h] of [[744,1000],[796,1100],[810,1180],[1000,1300]]){const f=fixture(w,h,true),r=measurePlayFrame(f.screen,f.stage,6,false,f.view);assert(r.boardSize>=650);assert(r.boardSize+r.overhead<=r.height);}
  const b=browser(),parent=element(710,500),board=element(706,0);parent.css.paddingLeft=parent.css.paddingRight='2';board.parentElement=parent;
  board.getBoundingClientRect=()=>({width:Number.parseFloat(board.style.getPropertyValue('width'))||706,height:Number.parseFloat(board.style.getPropertyValue('height'))||706,top:0,left:0});
  const stop=attachBoardSize(board,6,true,()=>{},b.view);assert.equal(board.style.getPropertyValue('width'),'706px');assert.equal(board.style.getPropertyValue('height'),'706px');assert.equal(board.style.getPropertyValue('--board-letter-size'),'48px');stop();
 });
 it('keeps portrait board geometry unchanged when only spare screen height grows',()=>{
  const f=fixture(414,800,true),short=measurePlayFrame(f.screen,f.stage,8,false,f.view);f.view.innerHeight=1000;const tall=measurePlayFrame(f.screen,f.stage,8,false,f.view);
  assert.equal(short.boardSize,414);assert.equal(tall.boardSize,short.boardSize);assert.equal(short.stageHeight,short.boardSize);assert.equal(tall.stageHeight,short.stageHeight);assert.equal(tall.overhead,short.overhead);
 });
 it('does not derive the new budget from an already stretched Safari stage',()=>{
  const f=fixture(),a=measurePlayFrame(f.screen,f.stage,12,false,f.view);assert(a.boardSize+a.overhead<=a.height);assert.equal(a.overflow,false);
  f.screen.rect.height=20000;f.stage.rect.height=19000;const b=measurePlayFrame(f.screen,f.stage,12,false,f.view);assert.deepEqual(b,a);
  assert(12+a.overhead+a.boardSize+8<=628); // Last row plus controls ends above browser UI.
 });
 it('covers narrow/large phones, landscape, tablets, desktops and changing Safari bars',()=>{
  for(const [width,height,stacked,cells] of [[296,568,true,8],[384,628,true,12],[384,700,true,12],[366,724,true,9],[406,820,true,12],[700,300,false,8],[720,1000,false,13],[900,740,false,13]] as const){
   const f=fixture(width,height,stacked),r=measurePlayFrame(f.screen,f.stage,cells,false,f.view);assert(r.boardSize<=width);assert(r.boardSize+r.overhead<=Math.max(r.height,r.minHeight));assert(r.boardSize>=Math.min(width,cells*22+6));
  }
 });
 it('accounts for safe area, visual viewport offset and actual enlarged targets, preserving natural overflow',()=>{
  const f=fixture();f.view.visualViewport=Object.assign(new EventTarget(),{height:520,offsetTop:8,scale:1});
  let r=measurePlayFrame(f.screen,f.stage,12,false,f.view);assert.equal(r.height,506);
  f.hud.rect.height=140;f.words.rect.height=260;f.controls.rect.height=88;r=measurePlayFrame(f.screen,f.stage,12,false,f.view);assert(r.overflow);assert(r.minHeight>=r.overhead+270);assert(r.stageHeight>=270);
  const g=fixture(700,500,false);g.words.rect.height=900;assert(measurePlayFrame(g.screen,g.stage,8,false,g.view).minHeight>=900);
 });
 it('fits initially without ResizeObserver or VisualViewport and refits on resize, orientation and restoration',()=>{
  const f=fixture(),stop=attachPlayFit(f.screen,f.stage,12,false,f.view);f.flush();assert.equal(f.screen.getAttribute('data-fit'),'contained');
  const initial=f.stage.style.getPropertyValue('height');f.view.innerHeight=500;f.view.dispatchEvent(new Event('resize'));f.flush();assert.notEqual(f.stage.style.getPropertyValue('height'),initial);
  f.view.innerHeight=700;f.view.dispatchEvent(new Event('orientationchange'));f.flush();assert.equal(f.screen.style.getPropertyValue('--play-height'),'678px');
  f.view.innerHeight=628;f.view.dispatchEvent(new Event('pageshow'));f.flush();assert.equal(f.stage.style.getPropertyValue('height'),initial);stop();f.view.dispatchEvent(new Event('resize'));assert.equal(f.frames.size,0);
 });
 it('refits a new account/offline notice above the game but ignores letter-selection mutations',()=>{
  const f=fixture();let notify!:(records:any[])=>void;
  f.view.MutationObserver=class{constructor(callback:(records:any[])=>void){notify=callback;}observe(){}disconnect(){}};
  const stop=attachPlayFit(f.screen,f.stage,12,false,f.view);f.flush();const before=f.screen.style.getPropertyValue('--play-height');
  notify([{target:f.stage}]);assert.equal(f.frames.size,0);f.screen.rect.top=60;notify([{target:f.screen.parentElement}]);f.flush();assert.notEqual(f.screen.style.getPropertyValue('--play-height'),before);assert.equal(f.screen.style.getPropertyValue('--play-height'),'558px');stop();
 });
 it('ignores live preview mutations with ResizeObserver while retaining actual resize and structural fitting',()=>{
  const f=fixture(),mobile=element();let notify!:(records:any[])=>void,resize!:()=>void;
  const word={},letter={};f.preview.contains=(node:unknown)=>node===f.preview||node===word;mobile.contains=(node:unknown)=>node===mobile||node===letter;
  const original=f.screen.querySelectorAll;f.screen.querySelectorAll=(selector:string)=>selector==='.selection-preview,.mobile-selection,.play-feedback-rail'?[f.preview,mobile]:original(selector);
  f.view.ResizeObserver=class{constructor(callback:()=>void){resize=callback;}observe(){}disconnect(){}};
  f.view.MutationObserver=class{constructor(callback:(records:any[])=>void){notify=callback;}observe(){}disconnect(){}};
  const stop=attachPlayFit(f.screen,f.stage,12,false,f.view);f.flush();
  for(let i=0;i<60;i++)notify([{target:word,type:'childList'},{target:letter,type:'characterData'},{target:f.preview,type:'attributes'}]);
  assert.equal(f.frames.size,0,'letter updates must not schedule whole-screen geometry reads');
  const before=f.stage.style.getPropertyValue('height');f.preview.rect.height+=30;resize();assert.equal(f.frames.size,1);f.flush();assert.notEqual(f.stage.style.getPropertyValue('height'),before);
  f.screen.rect.top=60;notify([{target:f.screen.parentElement,type:'childList'}]);assert.equal(f.frames.size,1);f.flush();assert.equal(f.screen.style.getPropertyValue('--play-height'),'558px');
  stop();resize();notify([{target:f.hud}]);assert.equal(f.frames.size,0);
 });
 it('keeps preview-driven layout as a fallback when ResizeObserver is unavailable',()=>{
  const f=fixture();let notify!:(records:any[])=>void;
  f.view.MutationObserver=class{constructor(callback:(records:any[])=>void){notify=callback;}observe(){}disconnect(){}};
  const stop=attachPlayFit(f.screen,f.stage,12,false,f.view);f.flush();const before=f.stage.style.getPropertyValue('height');
  f.preview.rect.height+=30;notify([{target:f.preview,type:'childList'}]);assert.equal(f.frames.size,1);f.flush();assert.notEqual(f.stage.style.getPropertyValue('height'),before);stop();
 });
 it('preserves pinch zoom and sizes a square/font without aspect-ratio or container units',()=>{
  const f=fixture();f.view.visualViewport={height:300,offsetTop:0,scale:2,addEventListener(){},removeEventListener(){}};const stop=attachPlayFit(f.screen,f.stage,12,false,f.view);f.flush();assert.equal(f.screen.style.getPropertyValue('--fitted-board'),'');stop();
  const b=browser(),board=element(300,0);let cancelled=0;const clean=attachBoardSize(board,10,false,()=>cancelled++,b.view);assert.equal(board.style.getPropertyValue('height'),'300px');assert.equal(board.style.getPropertyValue('--board-letter-size'),'16px');
  board.rect.width=340;b.view.dispatchEvent(new Event('resize'));assert.equal(board.style.getPropertyValue('height'),'340px');assert.equal(cancelled,1);
  board.rect.top=90;b.view.dispatchEvent(new Event('kt-board-layout'));assert.equal(cancelled,2);clean();board.rect.width=400;b.view.dispatchEvent(new Event('resize'));assert.equal(cancelled,2);
 });
});

describe('legacy iOS input and results keep the same game',()=>{
 const touch=(id:number,x=10,y=20)=>({identifier:id,clientX:x,clientY:y});
 function send(node:any,type:string,touches:unknown[],changedTouches=touches){const e=Object.assign(new Event(type,{cancelable:true}),{touches,changedTouches});node.dispatchEvent(e);return e;}
 it('uses touch events exactly once when Pointer Events are absent, while retaining zoom panning and multi-touch cancellation',()=>{
  const {view}=browser(),node=element(),calls:string[]=[];let pan=false;
  const stop=attachLegacyTouch(node,()=>({down:()=>calls.push('down'),move:()=>calls.push('move'),up:()=>calls.push('up'),cancel:()=>calls.push('cancel'),pan:()=>pan}),view);
  send(node,'touchstart',[touch(1)]);const moved=send(node,'touchmove',[touch(1,40,50)]);send(node,'touchend',[],[touch(1,40,50)]);assert.deepEqual(calls,['down','move','up']);assert(moved.defaultPrevented);
  pan=true;send(node,'touchstart',[touch(2)]);assert.equal(send(node,'touchmove',[touch(2,50,60)]).defaultPrevented,false);send(node,'touchstart',[touch(2),touch(3)]);assert.equal(calls[calls.length-1],'cancel');
  stop();const before=calls.length;send(node,'touchstart',[touch(4)]);assert.equal(calls.length,before);
  view.PointerEvent=class{};const modern=attachLegacyTouch(node,()=>({down:()=>calls.push('native-modern'),move(){},up(){},cancel(){},pan:()=>false}),view);send(node,'touchstart',[touch(5)]);assert.equal(calls.at(-1),'native-modern');modern();
 });
 it('opens and bounds the same result content without native dialog, traps focus and restores it on close',()=>{
  const {view}=browser(520),dialog=element(360,400),old=element(),first=element(),last=element();let closed=0,restored=0;
  const doc:any={activeElement:old,body:{style:{overflow:'auto'},appendChild(){}},createElement:()=>Object.assign(element(),{remove(){}})};
  dialog.ownerDocument=doc;old.focus=()=>restored++;first.focus=()=>{doc.activeElement=first;};last.focus=()=>{doc.activeElement=last;};dialog.focus=()=>{doc.activeElement=dialog;};dialog.querySelectorAll=()=>[first,last];
  const stop=openGameDialog(dialog,()=>closed++,view);assert.equal(dialog.getAttribute('open'),'');assert.equal(dialog.style.maxHeight,'496px');assert.equal(doc.body.style.overflow,'hidden');
  doc.activeElement=last;dialog.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Tab',shiftKey:false}));assert.equal(doc.activeElement,first);
  dialog.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'}));assert.equal(closed,1);
  view.innerHeight=400;view.dispatchEvent(new Event('resize'));assert.equal(dialog.style.maxHeight,'376px');stop();assert.equal(doc.body.style.overflow,'auto');assert.equal(restored,1);
 });
 it('fills only missing client APIs, including cryptographic UUIDs, without overwriting existing ones',async()=>{
  let entropy=0;const root:any=vm.runInNewContext('delete Array.prototype.at; delete Promise.allSettled; delete Object.hasOwn; ({Array,Promise,crypto,Object})',{crypto:{getRandomValues:(buffer:Uint8Array)=>{buffer.forEach((_,i)=>{buffer[i]=i+(++entropy);});return buffer;}}});
  installBrowserCompat(root);assert.equal(root.Object.hasOwn({a:1},'a'),true);assert.equal(root.Object.hasOwn({a:1},'toString'),false);assert.equal(root.Array.prototype.at.call(['a','b'],-1),'b');assert.equal(root.Array.prototype.at.call(['a'],2),undefined);
  const result=await root.Promise.allSettled([root.Promise.resolve(3),root.Promise.reject('x')]);assert.equal(result[0].value,3);assert.equal(result[1].status,'rejected');
  const uuid=root.crypto.randomUUID;assert.match(uuid(),/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);assert(entropy>0);installBrowserCompat(root);assert.equal(root.crypto.randomUUID,uuid);
 });
 it('iOS 15: the fallbacks load before any other module, and no size depends on container units alone',()=>{
  const read=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
  for(const file of ['mobile/main.tsx','components/game/App.tsx'])assert.equal(/^import .*$/m.exec(read(file))![0],"import '@/lib/game/browser-compat';",file);
  for(const file of readdirSync(new URL('../app',import.meta.url)).filter(name=>name.endsWith('.css')&&name!=='secondary-pages.css')){
   let css=read('app/'+file).replace(/\/\*[\s\S]*?\*\//g,'');
   // Whatever stands inside @supports(height:1cqh) has its own answer for phones without it.
   for(let at;(at=css.search(/@supports\s*\(height:\s*1cqh\)/))>=0;){let depth=0,end=css.indexOf('{',at);do{if(css[end]==='{')depth++;else if(css[end]==='}')depth--;end++;}while(depth);css=css.slice(0,at)+css.slice(end);}
   assert.doesNotMatch(css,/\dcq(?:w|h|i|b|min|max)\b/,file);
  }
 });
});

it('defers changing HUD geometry during physical contact and fits once when contact ends',()=>{
 const f=fixture(),stop=attachPlayFit(f.screen,f.stage,9,false,f.view);f.flush();const before=f.stage.style.getPropertyValue('height'),board=f.stage.querySelector('.letter-board');
 setBoardDrawing(board,true,f.view);f.preview.rect.height+=40;
 for(let i=0;i<5;i++){f.view.dispatchEvent(new Event('resize'));f.flush();assert.equal(f.stage.style.getPropertyValue('height'),before);}
 setBoardDrawing(board,false,f.view);assert.equal(f.frames.size,1);f.flush();assert.notEqual(f.stage.style.getPropertyValue('height'),before);assert.equal(f.frames.size,0);stop();
});


describe('dialog safe viewport bounds',()=>{
 for(const native of [false,true])it('keeps native/fallback results inside safe insets and follows viewport offset: '+native,()=>{
  const {view}=browser(932),dialog=element(430,1000),old=element();let restored=0;
  const vv=Object.assign(new EventTarget(),{height:932,offsetTop:0});view.visualViewport=vv;
  dialog.css['--dialog-safe-top']='59px';dialog.css['--dialog-safe-bottom']='34px';
  const doc:any={activeElement:old,body:{style:{overflow:'auto'},appendChild(){}},createElement:()=>Object.assign(element(),{remove(){}})};
  old.focus=()=>restored++;dialog.ownerDocument=doc;dialog.focus=()=>{doc.activeElement=dialog;};
  Object.defineProperty(dialog,'offsetHeight',{get:()=>Math.min(dialog.rect.height,Number.parseFloat(dialog.style.maxHeight)||1000)});
  // A scaled entrance must not feed transformed height back into centering.
  dialog.getBoundingClientRect=()=>({height:dialog.offsetHeight*.9});
  if(native){dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};}
  const stop=openGameDialog(dialog,()=>{},view);
  assert.equal(dialog.style.maxHeight,'815px');assert.equal(dialog.style.top,'71px');
  dialog.rect.height=600;view.dispatchEvent(new Event('resize'));assert.equal(dialog.style.top,'178.5px');
  vv.offsetTop=17;vv.dispatchEvent(new Event('scroll'));assert.equal(dialog.style.top,'195.5px');
  vv.height=160;vv.dispatchEvent(new Event('resize'));assert.equal(dialog.style.maxHeight,'43px');assert.equal(dialog.style.top,'88px');
  stop();const last=dialog.style.top;vv.offsetTop=77;vv.dispatchEvent(new Event('scroll'));assert.equal(dialog.style.top,last);
  assert.equal(doc.body.style.overflow,'auto');assert.equal(restored,1);
 });
});

it('a window whose numbers count up is not measured again for every number; its real growth still recentres it',()=>{
 for(const sized of [true,false]){
  const {view}=browser(932),dialog=element(430,400),old=element();old.focus=()=>{};let grew:()=>void=()=>{},wrote:(()=>void)|null=null,reads=0;
  if(sized)view.ResizeObserver=class{constructor(callback:()=>void){grew=callback;}observe(){}disconnect(){}};else delete view.ResizeObserver;
  view.MutationObserver=class{constructor(callback:()=>void){wrote=callback;}observe(){}disconnect(){}};
  const doc={activeElement:old,body:{style:{overflow:''},appendChild(){}},createElement:()=>Object.assign(element(),{remove(){}})};dialog.ownerDocument=doc;
  Object.defineProperty(dialog,'offsetHeight',{get:()=>{reads++;return dialog.rect.height;}});dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{};
  const stop=openGameDialog(dialog,()=>{},view),top=dialog.style.top,first=reads;
  if(sized){assert.equal(wrote,null,'the size observer is enough');dialog.rect.height=600;grew();assert.equal(reads,first+1);}
  else{assert.ok(wrote,'without one the content is watched');dialog.rect.height=600;(wrote as ()=>void)();}
  assert.notEqual(dialog.style.top,top);stop();
 }
});

it('a mid-turn visual bounding box never expands the physical board or font size',()=>{
 const b=browser(),board=element(300,0);Object.defineProperty(board,'offsetWidth',{value:300});
 const clean=attachBoardSize(board,{rows:8,columns:6},false,()=>{},b.view);
 assert.equal(board.style.getPropertyValue('height'),'400px');
 board.rect.width=495;b.view.dispatchEvent(new Event('kt-board-layout'));
 assert.equal(board.style.getPropertyValue('height'),'400px');assert.equal(board.style.getPropertyValue('--board-letter-size'),'28px');clean();
});

it('does not shrink the board for a feedback rail sharing the header in a short viewport',()=>{
 const f=fixture(),before=measurePlayFrame(f.screen,f.stage,8,false,f.view),rail=element(200,32);
 rail.css.position='absolute';f.panel.children.push(rail);
 assert.deepEqual(measurePlayFrame(f.screen,f.stage,8,false,f.view),before);
 rail.css.position='relative';assert.equal(measurePlayFrame(f.screen,f.stage,8,false,f.view).overhead,before.overhead+32);
});
