'use client';
import {useEffect,useLayoutEffect,useRef,type RefObject} from 'react';
import {snapLine,type Puzzle,type Stroke} from '@/lib/game/engine';
import {gridShape} from '@/lib/game/board-projection';
import {viewCell} from '@/lib/game/board-view';
import {wordFeedbackLedger,WORD_FLIGHT_MS} from '@/lib/game/word-feedback';
import {inkColor,type WordInk} from '@/lib/game/stroke-color';
import {gameIsActive} from '@/lib/platform/runtime';
import {boardPopFrames,boardWaveDelay,letterPopFrames,sparkPlan,starLetters,starsLandAt,thunkAt,waveStep,wordAccent,BOARD_WAVE_POP_MS,LETTER_POP_MS,STAR_FLIGHT_MS,STAR_STAGGER_MS} from '@/lib/game/word-celebration';

const SVG='http://www.w3.org/2000/svg',STAR='M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
/** The word counter shows a word only once its stars have landed (WordCounter in common.tsx). */
export const WORD_FLYING='kt:word-flying',WORD_LANDED='kt:word-landed';
const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset['reduceMotion']==='true';

/** Decoration around a found word: the letters pop in a wave, light runs along the ink, a long or
 * hidden word throws sparks, the list chip is stamped on landing, stars fly into the word counter
 * and the last word ripples the board.
 * Observes the same confirmed words as WordFeedback; never grants a word, points or rewards.
 * Haptics are played by the caller on the same rhythm (word-celebration.ts). */
export function WordCelebration({root,scope,board,confirmed,ink,veils,preview,turned,paused}:{root:RefObject<HTMLElement|null>;scope:string;board:Pick<Puzzle,'size'|'targets'|'grid'>;confirmed:Stroke[];ink?:WordInk;veils?:Readonly<Record<number,string>>;preview?:Stroke|null;turned:boolean;paused:boolean}){
 const ledger=useRef(wordFeedbackLedger(scope,confirmed.map(s=>s.id)));
 const live=useRef(new Map<string,{stop:()=>void}>()),previousTurn=useRef(turned);
 const clear=()=>{for(const work of [...live.current.values()])work.stop();};
 useEffect(()=>{
  const hide=()=>{if(document.hidden||!gameIsActive())clear();},blur=()=>clear();
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const preference=()=>{if(reducedMotion())clear();};
  motion.addEventListener?.('change',preference);
  const observer=typeof MutationObserver==='function'?new MutationObserver(preference):null;
  observer?.observe(document.documentElement,{attributes:true,attributeFilter:['data-reduce-motion']});
  document.addEventListener('visibilitychange',hide);window.addEventListener('blur',blur);window.addEventListener('pagehide',blur);window.addEventListener('orientationchange',blur);window.addEventListener('resize',blur);
  return ()=>{clear();motion.removeEventListener?.('change',preference);observer?.disconnect();document.removeEventListener('visibilitychange',hide);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',blur);window.removeEventListener('orientationchange',blur);window.removeEventListener('resize',blur);};
 },[]);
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
  const plans=[];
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
  const svg=letterBoard.querySelector<SVGSVGElement>('svg.board-ink');
  const counter=screen.querySelector<HTMLElement>('[data-word-counter]'),goal=counter?.getBoundingClientRect();
  for(const plan of plans){
   const n=plan.letters.length,step=waveStep(n),thunk=thunkAt(n);
   const animations:Animation[]=[],nodes:Element[]=[],timers:ReturnType<typeof setTimeout>[]=[];
   live.current.get(plan.id)?.stop();
   let landing:(()=>void)|undefined;
   const work={stop(){for(const t of timers)clearTimeout(t);for(const a of animations)a.cancel();for(const node of nodes)node.remove();landing?.();if(live.current.get(plan.id)===work)live.current.delete(plan.id);}};
   live.current.set(plan.id,work);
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
    // 3. Long or hidden word: a short spray of diamond sparks from its letters, on the thunk.
    if(plan.accent)for(const spark of sparkPlan(n,plan.target.id+':'+scope)){
     const rect=plan.rects[spark.letter];if(!rect)continue;
     const dot=document.createElement('span');dot.className='word-spark';dot.setAttribute('aria-hidden','true');
     dot.style.left=rect.left-bounds.left+rect.width/2+'px';dot.style.top=rect.top-bounds.top+rect.height/2+'px';
     if(!spark.gold)dot.style.backgroundColor=plan.color;
     screen.appendChild(dot);nodes.push(dot);
     const rad=spark.angle*Math.PI/180,x=Math.cos(rad)*spark.distance,y=Math.sin(rad)*spark.distance;
     // Burst out fast, hang bright for a beat, then fade while drifting the last quarter.
     own(dot.animate([{transform:'translate(-50%,-50%) rotate(45deg) scale(.3)',opacity:0,offset:0,easing:'ease-out'},{transform:'translate(-50%,-50%) rotate(45deg) scale(1.15)',opacity:1,offset:.1,easing:'cubic-bezier(.15,.8,.3,1)'},{transform:`translate(calc(-50% + ${x*.8}px),calc(-50% + ${y*.8}px)) rotate(110deg) scale(1)`,opacity:1,offset:.6,easing:'ease-in'},{transform:`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(135deg) scale(.45)`,opacity:0,offset:1}],{duration:spark.duration,delay:thunk,fill:'both'}));
    }
    // 4. Last word: the rest of the board answers at once, spreading from the word's middle, and
    // settles before the chapter's own letter fade begins (interactions.css board-letter-out).
    if(plan.last){
     const word=new Set(plan.view.map(c=>c.join(','))),center:[number,number]=[(r1+r2)/2,(c1+c2)/2];
     for(const letter of letterBoard.querySelectorAll<HTMLElement>('[data-cell]')){
      const cell=letter.dataset['cell'];if(!cell||word.has(cell))continue;
      const [r,c]=cell.split(',').map(Number) as [number,number];
      own(letter.animate(boardPopFrames,{duration:BOARD_WAVE_POP_MS,delay:boardWaveDelay([r,c],center),easing:'ease-out'}));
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
    const stars=goal?.width&&counter?starLetters(n):[];
    if(stars.length&&counter&&goal){
     const detail={group:plan.target.group};
     counter.dispatchEvent(new CustomEvent(WORD_FLYING,{detail}));
     landing=()=>{landing=undefined;counter.dispatchEvent(new CustomEvent(WORD_LANDED,{detail}));};
     const tx=goal.left-bounds.left+goal.width/2,ty=goal.top-bounds.top+goal.height/2;
     stars.forEach((letter,i)=>{
      const rect=plan.rects[letter]!,x=rect.left-bounds.left+rect.width/2,y=rect.top-bounds.top+rect.height/2,dx=tx-x,dy=ty-y;
      const star=document.createElementNS(SVG,'svg'),path=document.createElementNS(SVG,'path');
      star.setAttribute('class','word-star');star.setAttribute('viewBox','0 0 24 24');star.setAttribute('aria-hidden','true');path.setAttribute('d',STAR);star.appendChild(path);
      Object.assign(star.style,{left:x+'px',top:y+'px'});
      screen.appendChild(star);nodes.push(star);
      // Pop up off the letter, then arc into the counter, shrinking as it is caught.
      const bend=(i-(stars.length-1)/2)*14;
      const flight=own(star.animate([{transform:'translate(0,0) scale(.2) rotate(0deg)',opacity:0,offset:0,easing:'cubic-bezier(.2,.8,.3,1)'},{transform:'translate(0,-30px) scale(1.25) rotate(25deg)',opacity:1,offset:.22,easing:'cubic-bezier(.5,0,.75,.4)'},{transform:`translate(${dx*.45+bend}px,${dy*.4-24}px) scale(1) rotate(110deg)`,opacity:1,offset:.6,easing:'cubic-bezier(.4,0,1,1)'},{transform:`translate(${dx}px,${dy}px) scale(.5) rotate(200deg)`,opacity:.9,offset:1}],{duration:STAR_FLIGHT_MS,delay:thunk+i*STAR_STAGGER_MS,fill:'both'}));
      if(i===stars.length-1)flight.onfinish=()=>{
       landing?.();
       if(counter.isConnected&&typeof counter.animate==='function')counter.animate([{transform:'scale(1)'},{transform:'scale(1.4)',background:'var(--gold)',color:'var(--berrak-ink)',offset:.35},{transform:'scale(1)'}],{duration:360,easing:'ease-out'});
      };
     });
    }
    const longest=Math.max(thunk+720,WORD_FLIGHT_MS+440,stars.length?starsLandAt(n)+40:0);
    timers.push(setTimeout(()=>work.stop(),longest));
   }catch{work.stop();}
  }
 },[root,scope,confirmed,preview,turned,paused,board,ink,veils]);
 return null;
}
