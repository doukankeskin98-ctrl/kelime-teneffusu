'use client';
import {useEffect,useLayoutEffect,useRef,type RefObject} from 'react';
import {snapLine,type Cell,type Puzzle,type Stroke,type WordAccent} from '@/lib/game/engine';
import {gridShape} from '@/lib/game/board-projection';
import {viewCell} from '@/lib/game/board-view';
import {wordFeedbackLedger,WORD_FLIGHT_MS} from '@/lib/game/word-feedback';
import {inkColor,type WordInk} from '@/lib/game/stroke-color';
import {gameIsActive} from '@/lib/platform/runtime';
import {boardIsHeld} from '@/lib/game/viewport';
import {writeTogether} from '@/lib/game/after-frame';
import {shatterCanvas} from './shatterCanvas';
import type {ChainTier} from '@/lib/game/play-praise';
import type {SceneKind} from '@/lib/game/scene';
import {worldAir} from '@/lib/game/world-air';
import {finaleDelays,MAX_FINALE_SHARDS,type Point} from '@/lib/game/shatter';
import {boardPopFrames,boardWaveDelay,letterPopFrames,starLetters,starsLandAt,thunkAt,waveStep,wordAccent,BOARD_WAVE_POP_MS,LETTER_POP_MS,LAST_STAR_FLIGHT_MS,LAST_STAR_STAGGER_MS,STAR_FLIGHT_MS,STAR_STAGGER_MS} from '@/lib/game/word-celebration';

const SVG='http://www.w3.org/2000/svg',STAR='M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
/** The word counter shows a word only once its stars have landed (WordCounter in common.tsx). */
export const WORD_FLYING='kt:word-flying',WORD_LANDED='kt:word-landed';
/** Earlier bars crack faster than a fresh word; the board follows the last of them; everything is
 * held until the result window covers the screen (WORD_RESULT_DELAY_MS + BOARD_FINALE_EXTRA_MS + RESULT_EXIT_MS). */
const CANVAS_READY_MS=900,STARS_EARLY_MS=90,FINALE_CRACK_MS=70,SHEET_AFTER_MS=150,FINALE_HOLD_MS=1700;
const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset['reduceMotion']==='true';

/** Decoration around a found word: the letters pop in a wave while a candy shell cracks over them and
 * breaks into falling pieces, the list chip is stamped on landing and stars fly into the word counter.
 * The last word ripples the board; in a chapter every earlier word then breaks once more in turn and,
 * after a hard chapter, the board itself comes apart.
 * Observes the same confirmed words as WordFeedback; never grants a word, points or rewards.
 * Haptics are played by the caller on the same rhythm (word-celebration.ts). */
export function WordCelebration({scene='garden',root,scope,board,confirmed,ink,veils,preview,turned,paused,finale,dismissed=false}:{/** The world being played decides what flies up: petals, snow, bubbles… */scene?:SceneKind;finale?:'words'|'board';/** The finished board is being looked at: nothing may break any more. */dismissed?:boolean;root:RefObject<HTMLElement|null>;scope:string;board:Pick<Puzzle,'size'|'targets'|'grid'>;confirmed:Stroke[];ink?:WordInk;veils?:Readonly<Record<number,string>>;preview?:Stroke|null;turned:boolean;paused:boolean}){
 const ledger=useRef(wordFeedbackLedger(scope,confirmed.map(s=>s.id)));
 const live=useRef(new Map<string,{stop:()=>void}>()),previousTurn=useRef(turned);
 const breaker=useRef<ReturnType<typeof shatterCanvas>|null>(null);
 const clear=()=>{for(const work of [...live.current.values()])work.stop();breaker.current?.clear();};
 useEffect(()=>{
  const hide=()=>{if(document.hidden||!gameIsActive())clear();},blur=()=>clear();
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const preference=()=>{if(reducedMotion())clear();};
  motion.addEventListener?.('change',preference);
  const observer=typeof MutationObserver==='function'?new MutationObserver(preference):null;
  observer?.observe(document.documentElement,{attributes:true,attributeFilter:['data-reduce-motion']});
  document.addEventListener('visibilitychange',hide);window.addEventListener('blur',blur);window.addEventListener('pagehide',blur);window.addEventListener('orientationchange',blur);window.addEventListener('resize',blur);
  return ()=>{clear();breaker.current?.remove();breaker.current=null;motion.removeEventListener?.('change',preference);observer?.disconnect();document.removeEventListener('visibilitychange',hide);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',blur);window.removeEventListener('orientationchange',blur);window.removeEventListener('resize',blur);};
 },[]);
 useEffect(()=>{if(dismissed)clear();},[dismissed]);
 // The breaking canvas covers the whole screen. Building it with the first found word held that word back,
 // so it is made ready in a quiet moment after the board has opened.
 useEffect(()=>{
  let timer=setTimeout(function ready(){
   const screen=root.current;if(!screen||breaker.current||reducedMotion())return;
   if(boardIsHeld()||document.hidden){timer=setTimeout(ready,300);return;}
   (breaker.current=shatterCanvas(screen)).prepare();
  },CANVAS_READY_MS);
  return ()=>clearTimeout(timer);
 },[root]);
 useLayoutEffect(()=>{
  const changedTurn=previousTurn.current!==turned;previousTurn.current=turned;
  const interrupted=changedTurn||document.hidden||!gameIsActive(),visible=!paused&&!interrupted;
  const ids=confirmed.map(s=>s.id),found=new Set([...ids,...(preview?[preview.id]:[])]);
  // A word the server refused or an opponent took first is withdrawn at once, like its flight.
  for(const [id,work] of live.current)if(!found.has(id))work.stop();
  const complete=board.targets.length>0&&board.targets.every(t=>found.has(t.id));
  const fresh=ledger.current.consume(scope,ids,visible,preview?.id);
  // Finishing a board pauses play (Arena, Challenges): the last word's flourish still plays out.
  if(reducedMotion()||interrupted||(paused&&!complete)){clear();return;}
  if(!visible||!fresh.length)return;
  const screen=root.current,letterBoard=screen?.querySelector<HTMLElement>('.letter-board');
  if(!screen||!letterBoard||typeof letterBoard.animate!=='function')return;
  const shape=gridShape(board.grid);
  // Read every rectangle first; effects are written after, in one pass.
  const bounds=screen.getBoundingClientRect();
  const plans:{id:string;target:Puzzle['targets'][number];view:Cell[];letters:HTMLElement[];accent:WordAccent;color:string;rects:DOMRect[];last:boolean}[]=[];
  for(const id of fresh.filter(id=>!ink||ink.mine(id)).slice(-2)){
   const stroke=confirmed.find(s=>s.id===id)??(preview?.id===id?preview:undefined),target=board.targets.find(t=>t.id===id);if(!stroke||!target)continue;
   const cells=snapLine(stroke.a,stroke.b,board.size);
   const text=cells.map(([r,c])=>board.grid[r]?.[c]??'').join('');
   if(cells.length<2||(text!==target.text&&[...text].reverse().join('')!==target.text))continue;
   const view=cells.map(cell=>viewCell(cell,shape,turned));
   const letters=view.map(([r,c])=>letterBoard.querySelector<HTMLElement>(`[data-cell="${r},${c}"]`));
   if(letters.some(l=>!l))continue;
   const accent=wordAccent(target,veils),color=inkColor(ink,id,board.targets.indexOf(target));
   const rects=letters.map(l=>l!.getBoundingClientRect());
   plans.push({id,target,view,letters:letters as HTMLElement[],accent,color,rects,last:complete&&id===fresh.at(-1)});
  }
  if(!plans.length)return;
  const svg=letterBoard.querySelector<SVGSVGElement>('svg.board-ink');
  const counter=screen.querySelector<HTMLElement>('[data-word-counter]'),goal=counter?.getBoundingClientRect();
  const middle=(rect:DOMRect):Point=>[rect.left-bounds.left+rect.width/2,rect.top-bounds.top+rect.height/2];
  const inkNode=(id:string)=>svg?.querySelector<SVGLineElement>(`g[data-stroke="${CSS.escape(id)}"] .found-stroke`)??null;
  const inkRgb=(id:string,fallback:string)=>{const node=inkNode(id);return node&&getComputedStyle(node).stroke||fallback;};
  const colors=new Map(plans.map(plan=>[plan.id,inkRgb(plan.id,plan.color)]));
  // The chain chip is written after this effect runs, so the break reads it when it happens.
  const tier=()=>(Math.min(4,Math.max(1,Number(screen.querySelector<HTMLElement>('.word-chain:not([hidden])')?.dataset['tier']??1)))) as ChainTier;
  const closing=finale&&!ink&&plans.some(plan=>plan.last)?confirmed.filter(s=>!plans.some(plan=>plan.id===s.id)).map(s=>{
   const cells=snapLine(s.a,s.b,board.size).map(cell=>viewCell(cell,shape,turned)).map(([r,c])=>letterBoard.querySelector<HTMLElement>(`[data-cell="${r},${c}"]`)?.getBoundingClientRect());
   return cells.length>1&&cells.every(Boolean)?{id:s.id,cells:cells.map(rect=>middle(rect!)),cell:cells[0]!.width,color:inkRgb(s.id,plans[0]!.color),group:svg?.querySelector<SVGGElement>(`g[data-stroke="${CSS.escape(s.id)}"]`)??null}:null;
  }).filter(s=>s!==null):[];
  // On a balloon board the earlier words have already flown: the sheet itself still breaks.
  const sheet=finale==='board'&&!ink&&plans.some(plan=>plan.last)?letterBoard.getBoundingClientRect():null,stage=sheet?letterBoard.closest('.board-stage'):null,paper=stage?getComputedStyle(stage,'::before'):null;
  const printed=sheet?[...letterBoard.querySelectorAll<HTMLElement>('[data-cell]')].map(letter=>{const rect=letter.getBoundingClientRect();return {text:letter.textContent??'',x:rect.left-sheet.left+rect.width/2,y:rect.top-sheet.top+rect.height/2};}).filter(letter=>letter.text):[];
  const type=sheet?getComputedStyle(letterBoard.querySelector<HTMLElement>('[data-cell]')!):null;
  const glass=breaker.current??=shatterCanvas(screen);glass.measure();
  const works=plans.map(plan=>{
   const animations:Animation[]=[],nodes:Element[]=[],timers:ReturnType<typeof setTimeout>[]=[],halts:(()=>void)[]=[],stars=goal?.width&&counter?starLetters(plan.letters.length):[];
   live.current.get(plan.id)?.stop();
   const work={open:true,landing:undefined as (()=>void)|undefined,stop(){work.open=false;for(const t of timers)clearTimeout(t);for(const a of animations)a.cancel();for(const node of nodes)node.remove();for(const halt of halts)halt();work.landing?.();if(live.current.get(plan.id)===work)live.current.delete(plan.id);}};
   live.current.set(plan.id,work);
   // The counter hears of the flight here, while React is still confirming the word. Told any later, it would
   // show the new number, take it back and count again when the stars land.
   if(stars.length&&counter){
    const detail={group:plan.target.group};
    counter.dispatchEvent(new CustomEvent(WORD_FLYING,{detail}));
    work.landing=()=>{work.landing=undefined;counter.dispatchEvent(new CustomEvent(WORD_LANDED,{detail}));};
   }
   return {plan,animations,nodes,timers,halts,stars,work};
  });
  writeTogether(()=>{for(const {plan,animations,nodes,timers,halts,stars,work} of works){
   if(!work.open)continue;
   const n=plan.letters.length,step=waveStep(n),thunk=thunkAt(n);
   const own=(animation:Animation)=>{animations.push(animation);return animation;};
   try{
    // 1. Letter wave, in the order the word reads on the board.
    plan.letters.forEach((letter,i)=>own(letter.animate(letterPopFrames,{duration:LETTER_POP_MS,delay:i*step,easing:'linear'})));
    // 2. Light runs along the ink with the wave, then the ink swells on the thunk.
    const [r1,c1]=plan.view[0]!,[r2,c2]=plan.view.at(-1)!;
    const stroke=svg?.querySelector<SVGLineElement>(`g[data-stroke="${CSS.escape(plan.id)}"] .found-stroke`);
    if(stroke)own(stroke.animate([{strokeWidth:'.84'},{strokeWidth:'1.02',offset:.35},{strokeWidth:'.84'}],{duration:260,delay:thunk,easing:'ease-out'}));
    if(svg){
     const length=Math.hypot(c2-c1,r2-r1),dash=.8,shine=document.createElementNS(SVG,'line');
     shine.setAttribute('class','word-shine');shine.setAttribute('x1',String(c1+.5));shine.setAttribute('y1',String(r1+.5));shine.setAttribute('x2',String(c2+.5));shine.setAttribute('y2',String(r2+.5));
     shine.setAttribute('stroke-dasharray',`${dash} ${length+dash+1}`);shine.setAttribute('stroke-dashoffset',String(dash));
     svg.appendChild(shine);nodes.push(shine);
     own(shine.animate([{strokeDashoffset:String(dash),opacity:0},{opacity:.9,offset:.15},{opacity:.9,offset:.8},{strokeDashoffset:String(-length),opacity:0}],{duration:Math.max(220,thunk),easing:'cubic-bezier(.3,0,.6,1)',fill:'both'}));
    }
    // 3. The shell over the word cracks with the wave and breaks on the thunk.
    const begin=performance.now();
    halts.push(glass.word({cells:plan.rects.map(middle),cell:plan.rects[0]!.width,color:colors.get(plan.id)!,seed:plan.target.id+':'+scope,special:!!plan.accent,start:begin,step,breakAfter:thunk,tier}));
    // The world's own air bursts out with it: more for a long or hidden word, most for the last one.
    halts.push(glass.air({cells:plan.rects.map(middle),cell:plan.rects[0]!.width,air:worldAir(scene),count:plan.last?34:n+(plan.accent?9:4),seed:plan.target.id+':'+scope,start:begin+thunk}));
    // 4. Last word: the rest of the board answers at once, spreading from the word's middle, and
    // settles before the chapter's own letter fade begins (interactions.css board-letter-out).
    if(plan.last){
     const word=new Set(plan.view.map(c=>c.join(','))),center:[number,number]=[(r1+r2)/2,(c1+c2)/2];
     for(const letter of letterBoard.querySelectorAll<HTMLElement>('[data-cell]')){
      const cell=letter.dataset['cell'];if(!cell||word.has(cell))continue;
      const [r,c]=cell.split(',').map(Number) as [number,number];
      own(letter.animate(boardPopFrames,{duration:BOARD_WAVE_POP_MS,delay:boardWaveDelay([r,c],center),easing:'ease-out'}));
     }
     // The chapter answers: every bar found earlier cracks and breaks away, in the order it was found.
     const delays=finaleDelays(closing.length),limit=Math.max(6,Math.floor(MAX_FINALE_SHARDS/Math.max(1,closing.length)));
     closing.forEach((bar,i)=>{
      const at=thunk+delays[i]!;
      halts.push(glass.word({cells:bar.cells,cell:bar.cell,color:bar.color,seed:bar.id+':son:'+scope,limit,start:begin+at-FINALE_CRACK_MS,step:0,breakAfter:FINALE_CRACK_MS,tier:()=>2}));
      if(bar.group)own(bar.group.animate([{opacity:1},{opacity:0}],{duration:60,delay:at,fill:'forwards'}));
     });
     const bar=svg?.querySelector<SVGGElement>(`g[data-stroke="${CSS.escape(plan.id)}"]`);
     if(finale&&!ink&&bar)own(bar.animate([{opacity:1},{opacity:0}],{duration:60,delay:thunk,fill:'forwards'}));
     if(sheet&&paper&&type){
      const at=thunk+(delays.at(-1)??0)+SHEET_AFTER_MS;
      halts.push(glass.sheet({x:sheet.left-bounds.left,y:sheet.top-bounds.top,width:sheet.width,height:sheet.height,radius:parseFloat(paper.borderTopLeftRadius)||16,color:/, 0\)|transparent/.test(paper.backgroundColor)?'white':paper.backgroundColor,letters:printed,font:`${type.fontWeight} ${type.fontSize} ${type.fontFamily}`,ink:type.color,seed:scope,start:begin,breakAfter:at,onBreak:()=>{screen.dataset['shattered']='true';}}));
      halts.push(()=>{delete screen.dataset['shattered'];});
     }
    }
    // 5. The list chip is stamped when the flying word lands on it.
    timers.push(setTimeout(()=>{
     if(!screen.isConnected)return;
     const chip=screen.querySelector<HTMLElement>(`[data-word-part="${CSS.escape(plan.id)}"]`)??screen.querySelector<HTMLElement>(`[data-bonus-sink]`)??[...screen.querySelectorAll<HTMLElement>(`[data-word-group="${plan.target.group}"]`)].find(node=>node.getBoundingClientRect().width>0);
     const rect=chip?.getBoundingClientRect();if(!chip||!rect?.width)return;
     const now=screen.getBoundingClientRect(),ring=document.createElement('span');
     ring.className='word-stamp-ring';ring.setAttribute('aria-hidden','true');
     Object.assign(ring.style,{left:rect.left-now.left-3+'px',top:rect.top-now.top-3+'px',width:rect.width+6+'px',height:rect.height+6+'px',borderColor:plan.color});
     screen.appendChild(ring);nodes.push(ring);
     own(ring.animate([{transform:'scale(.96)',opacity:.95},{transform:'scale(1.16,1.32)',opacity:0}],{duration:420,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'}));
    },WORD_FLIGHT_MS));
    // 6. Stars lift off the letters on the thunk and fly into the word counter, which counts the
    // word only when the last one lands; a cancelled flight hands the word over at once.
    if(stars.length&&counter&&goal){
     // The last word's stars hurry: the counter must read full before the result opens.
     const flightMs=plan.last?LAST_STAR_FLIGHT_MS:STAR_FLIGHT_MS,stagger=plan.last?LAST_STAR_STAGGER_MS:STAR_STAGGER_MS;
     const tx=goal.left-bounds.left+goal.width/2,ty=goal.top-bounds.top+goal.height/2;
     // They are built just before they show: the frame of the found word has enough to draw.
     const early=Math.max(0,thunk-STARS_EARLY_MS);
     timers.push(setTimeout(()=>{const wait=Math.max(0,thunk-(performance.now()-begin));stars.forEach((letter,i)=>{
      const rect=plan.rects[letter]!,x=rect.left-bounds.left+rect.width/2,y=rect.top-bounds.top+rect.height/2,dx=tx-x,dy=ty-y;
      const star=document.createElementNS(SVG,'svg'),path=document.createElementNS(SVG,'path');
      star.setAttribute('class','word-star');star.setAttribute('viewBox','0 0 24 24');star.setAttribute('aria-hidden','true');path.setAttribute('d',STAR);star.appendChild(path);
      Object.assign(star.style,{left:x+'px',top:y+'px'});
      screen.appendChild(star);nodes.push(star);
      // Pop up off the letter, then arc into the counter, shrinking as it is caught.
      const bend=(i-(stars.length-1)/2)*14;
      const flight=own(star.animate([{transform:'translate(0,0) scale(.2) rotate(0deg)',opacity:0,offset:0,easing:'cubic-bezier(.2,.8,.3,1)'},{transform:'translate(0,-30px) scale(1.25) rotate(25deg)',opacity:1,offset:.22,easing:'cubic-bezier(.5,0,.75,.4)'},{transform:`translate(${dx*.45+bend}px,${dy*.4-24}px) scale(1) rotate(110deg)`,opacity:1,offset:.6,easing:'cubic-bezier(.4,0,1,1)'},{transform:`translate(${dx}px,${dy}px) scale(.5) rotate(200deg)`,opacity:.9,offset:1}],{duration:flightMs,delay:wait+i*stagger,fill:'both'}));
      if(i===stars.length-1)flight.onfinish=()=>{
       work.landing?.();
       if(counter.isConnected&&typeof counter.animate==='function')counter.animate([{transform:'scale(1)'},{transform:'scale(1.4)',background:'var(--gold)',color:'var(--berrak-ink)',offset:.35},{transform:'scale(1)'}],{duration:360,easing:'ease-out'});
      };
     });},early));
    }
    const longest=Math.max(thunk+1820,WORD_FLIGHT_MS+440,stars.length?starsLandAt(n,plan.last)+40:0,plan.last&&(closing.length||sheet)?FINALE_HOLD_MS:0);
    timers.push(setTimeout(()=>work.stop(),longest));
   }catch{work.stop();}
  }});
 },[root,scope,confirmed,preview,turned,paused,board,ink,veils,finale,scene]);
 return null;
}
