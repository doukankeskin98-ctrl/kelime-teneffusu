'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import type {Cell,Puzzle,Stroke} from '@/lib/game/engine';
import {risingBoard,seenBoard,windAxis,windCell,windGrid} from '@/lib/game/special-boards';
import {viewCell} from '@/lib/game/board-view';
import {boardIsHeld} from '@/lib/game/viewport';
import {lanternLight} from '@/components/ui/art-palette';
import {ItemArt} from './GameArt';

const calm=()=>typeof window==='undefined'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset['reduceMotion']==='true';
const place=(r:number,c:number,rows:number,columns:number):CSSProperties=>({left:c/columns*100+'%',top:r/rows*100+'%',width:100/columns+'%',height:100/rows+'%'});

/* ---------- Fener ---------- */
/** The dark over the board with one hole of light. The hole is a small picture stretched over three
 * boards and only ever moved, so following the finger never repaints the letters. */
export function LanternVeil({rows,columns,hint,strokes,colorOf,open}:{rows:number;columns:number;hint?:Cell|null;strokes:readonly Stroke[];colorOf:(id:string)=>string;/** The board is finished: the dark lifts. */open:boolean}){
 const veil=useRef<HTMLDivElement>(null),light=useRef<HTMLDivElement>(null),picture=useRef<HTMLCanvasElement>(null);
 const move=useRef<(x:number,y:number,follow:boolean)=>void>(()=>{});
 useLayoutEffect(()=>{
  const canvas=picture.current,box=veil.current,pen=canvas?.getContext('2d');if(!canvas||!box||!pen)return;
  // Three boards wide: the hole is 2.7 letters of the middle one.
  const wide=240,tall=Math.round(wide*rows/columns),cell=wide/3/columns;canvas.width=wide;canvas.height=tall;
  const glow=pen.createRadialGradient(wide/2,tall/2,0,wide/2,tall/2,cell*3.4);
  for(const [stop,color] of lanternLight)glow.addColorStop(stop,color);
  pen.fillStyle=glow;pen.fillRect(0,0,wide,tall);
 },[rows,columns]);
 useEffect(()=>{
  const box=veil.current,lamp=light.current,board=box?.parentElement;if(!box||!lamp||!board)return;
  let still:ReturnType<typeof setTimeout>|undefined;
  let frame=0,rect=box.getBoundingClientRect(),next:[number,number]=[.5,.46];
  const paint=()=>{frame=0;lamp.style.transform=`translate3d(${((next[0]-.5)*100/3).toFixed(3)}%,${((next[1]-.5)*100/3).toFixed(3)}%,0)`;};
  move.current=(x,y,follow)=>{lamp.classList.toggle('is-following',follow);lamp.classList.remove('is-still');clearTimeout(still);still=setTimeout(()=>lamp.classList.add('is-still'),1100);next=[Math.min(1,Math.max(0,x)),Math.min(1,Math.max(0,y))];if(!frame)frame=requestAnimationFrame(paint);};
  const to=(x:number,y:number)=>move.current((x-rect.left)/rect.width,(y-rect.top)/rect.height,true);
  let held=false;
  const down=(e:PointerEvent)=>{held=true;rect=box.getBoundingClientRect();to(e.clientX,e.clientY);};
  const drag=(e:PointerEvent)=>{if(held)to(e.clientX,e.clientY);};
  const touch=(e:TouchEvent)=>{const t=e.touches[0];if(!t)return;if(!held){held=true;rect=box.getBoundingClientRect();}to(t.clientX,t.clientY);};
  const up=()=>{held=false;};
  // Arrow keys: the light goes to the letter that is being read.
  const key=()=>requestAnimationFrame(()=>{const at=board.querySelector('.keyboard-cursor');if(!at)return;const x=Number(at.getAttribute('x')??at.getAttribute('cx')),y=Number(at.getAttribute('y')??at.getAttribute('cy'));if(Number.isFinite(x)&&Number.isFinite(y))move.current((x+.43)/columns,(y+.43)/rows,false);});
  board.addEventListener('pointerdown',down);board.addEventListener('pointermove',drag);board.addEventListener('touchstart',touch,{passive:true});board.addEventListener('touchmove',touch,{passive:true});board.addEventListener('keyup',key);
  window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('touchend',up);
  move.current(next[0],next[1],calm());
  return()=>{clearTimeout(still);cancelAnimationFrame(frame);board.removeEventListener('pointerdown',down);board.removeEventListener('pointermove',drag);board.removeEventListener('touchstart',touch);board.removeEventListener('touchmove',touch);board.removeEventListener('keyup',key);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);window.removeEventListener('touchend',up);move.current=()=>{};};
 },[rows,columns]);
 const row=hint?.[0],column=hint?.[1];
 useEffect(()=>{if(row!==undefined&&column!==undefined)move.current((column+.5)/columns,(row+.5)/rows,calm());},[row,column,rows,columns]);
 return <><div ref={veil} className="lantern-veil" data-open={open||undefined} aria-hidden="true"><div ref={light} className="lantern-light"><canvas ref={picture}/><ItemArt item="fener"/></div></div>
  <svg className="lantern-words" viewBox={`0 0 ${columns} ${rows}`} aria-hidden="true">{strokes.map(s=><line key={s.id} x1={s.a[1]+.5} y1={s.a[0]+.5} x2={s.b[1]+.5} y2={s.b[0]+.5} stroke={colorOf(s.id)} strokeWidth=".84" strokeLinecap="round"/>)}</svg></>;
}

/* ---------- Buz ---------- */
export function IceSheet({frozen,left,rows,columns}:{frozen:ReadonlySet<string>;left:ReadonlySet<string>;rows:number;columns:number}){
 // Ice that was already broken when the board opened never plays its break again.
 const [gone]=useState(()=>new Set([...frozen].filter(c=>!left.has(c))));
 return <div className="ice-sheet" aria-hidden="true">{[...frozen].filter(c=>!gone.has(c)).map(cell=>{const [r,c]=cell.split(',').map(Number) as [number,number];
  return <span key={cell} data-broken={!left.has(cell)||undefined} style={{...place(r,c,rows,columns),'--crack':((r*3+c*5)%4)*35+'ms'} as CSSProperties}><i/><i/><i/><i/></span>;})}</div>;
}

/* ---------- Balon ---------- */
/** The word is first celebrated where it stands; then it leaves. */
const LIFT_AFTER_MS=620,LIFT_MS=1750;
const NOTHING_FELL:ReadonlyMap<string,number>=new Map();
export type Gust={phase:'out'|'in';axis:'x'|'y';step:number};
export type Lift={id:string;step:number;letters:{text:string;cell:Cell}[]};
/** The board as it is shown now, and the way back to the cells that are saved. */
/** A line as the player reads it on the screen, on a board whose letters have moved. */
export interface SeenLine {board:Puzzle;a:Cell;b:Cell}
type Shown={board:Pick<Puzzle,'grid'|'size'|'targets'|'authored'>;strokes:Stroke[];cell:(cell:Cell)=>Cell;stroke:(a:Cell,b:Cell)=>Pick<Stroke,'a'|'b'>|null;ledger:(strokes:Stroke[])=>Stroke[];/** The board as it lies on the screen, when lines on it are not lines of the original. */seen?:Puzzle;fell:ReadonlyMap<string,number>;step:number;lift:Lift|null;/** The page is in the air: it folds away on one axis and opens again. */gust?:Gust|null};
/** Found words leave a moment after they are found and never while a finger is drawing. Returns
 * nothing on every other board and when a finished board is looked at again. */
export function useRisingBoard({active,finished,board,strokes,turned}:{active:boolean;finished:boolean;board:Puzzle;strokes:Stroke[];turned:boolean}):Shown|null{
 const [gone,setGone]=useState<string[]>(()=>strokes.map(s=>s.id));
 const [lift,setLift]=useState<Lift|null>(null),[landed,setLanded]=useState(-1);
 // A balloon flies once: opening the settings later must not bring it back.
 const aloft=lift&&landed!==lift.step?lift:null;
 useEffect(()=>{if(!aloft)return;const timer=setTimeout(()=>setLanded(aloft.step),LIFT_MS);return()=>clearTimeout(timer);},[aloft]);
 // Turning the board shows it as it stands: nothing falls or floats a second time.
 const [side,setSide]=useState(turned);
 if(side!==turned){setSide(turned);setLift(null);}
 const view=useMemo(()=>active?risingBoard(board,gone,turned):null,[active,board,gone,turned]);
 const waiting=active&&!finished?strokes.filter(s=>!gone.includes(s.id)).map(s=>s.id).join('|'):'';
 useEffect(()=>{
  if(!waiting||!view)return;
  let timer:ReturnType<typeof setTimeout>;
  const leave=()=>{
   // A first letter that waits for its second tap counts as drawing.
   if(boardIsHeld()||document.querySelector('.letter-board[data-selecting=true]')){timer=setTimeout(leave,120);return;}
   const ids=waiting.split('|'),last=ids.at(-1)!,word=board.placements.find(p=>p.id===last);
   const letters=word?Array.from({length:[...word.text].length},(_,i):Cell=>[word.a[0]+Math.sign(word.b[0]-word.a[0])*i,word.a[1]+Math.sign(word.b[1]-word.a[1])*i]).flatMap(cell=>{const now=view.toView(cell);return now?[{text:board.grid[cell[0]]![cell[1]]!,cell:now}]:[];}):[];
   setGone(list=>[...list,...ids]);setLift(calm()?null:{id:last,step:gone.length,letters});
  };
  timer=setTimeout(leave,calm()?0:LIFT_AFTER_MS);
  return()=>clearTimeout(timer);
 },[waiting,view,board,gone.length]);
 return useMemo(()=>{
  if(!view)return null;
  const shown={...board,grid:view.grid},here=(s:Stroke)=>{const a=view.toView(s.a),b=view.toView(s.b);return a&&b?{...s,a,b}:null;};
  return {board:shown,seen:seenBoard(board,view,gone),fell:lift&&lift.step+1===gone.length?view.fell:NOTHING_FELL,step:gone.length,lift:aloft,cell:p=>view.toView(p)??p,
   strokes:strokes.filter(s=>!gone.includes(s.id)).flatMap(s=>here(s)??[]),
   // A word that has left keeps its place in the ledgers, without a bar on the board.
   ledger:list=>list.map(s=>(gone.includes(s.id)?null:here(s))??{...s,a:[0,0],b:[0,0]}),
   // What counts is the word read on the screen; its original place is what gets saved.
   stroke:(a,b)=>{
    const dr=b[0]-a[0],dc=b[1]-a[1],steps=Math.max(Math.abs(dr),Math.abs(dc));let text='';
    for(let i=0;i<=steps;i++)text+=view.grid[a[0]+Math.sign(dr)*i]?.[a[1]+Math.sign(dc)*i]||' ';
    const back=[...text].reverse().join(''),word=board.placements.find(p=>!gone.includes(p.id)&&(p.text===text||p.text===back));
    if(word)return word.text===text?{a:word.a,b:word.b}:{a:word.b,b:word.a};
    const from=view.fromView(a),to=view.fromView(b);return from&&to?{a:from,b:to}:null;
   }};
 },[view,board,strokes,gone,lift,aloft]);
}
export function BalloonLift({lift,rows,columns,turned}:{lift:Lift;rows:number;columns:number;turned:boolean}){
 const cells=lift.letters.map(l=>({...l,cell:viewCell(l.cell,{rows,columns},turned)}));
 if(!cells.length)return null;
 const middle=cells.reduce((sum,l)=>sum+l.cell[1]+.5,0)/cells.length,top=Math.min(...cells.map(l=>l.cell[0]));
 return <div className="balloon-lift" aria-hidden="true" style={{'--tilt':(lift.step%2?3:-3)+'deg'} as CSSProperties}>{cells.map((l,i)=><b key={i} style={place(l.cell[0],l.cell[1],rows,columns)}>{l.text}</b>)}<span style={{left:middle/columns*100+'%',top:top/rows*100+'%'}}><ItemArt item="balon"/></span></div>;
}

/* ---------- Rüzgâr ---------- */
/** The word is celebrated first, then the page turns: folded away in one beat, open again in the next. */
const GUST_AFTER_MS=600,FOLD_MS=190,OPEN_MS=300;
/** After every word the wind turns the page over. Never while a finger is drawing, and never for the
 * last word: that one is celebrated where it stands. A half played board opens the way it was left. */
export function useWindBoard({active,finished,board,strokes}:{active:boolean;finished:boolean;board:Puzzle;strokes:Stroke[]}):Shown|null{
 const [turnedFor,setTurnedFor]=useState<string[]>(()=>strokes.map(s=>s.id)),[gust,setGust]=useState<Gust|null>(null);
 const gusts=turnedFor.length,rows=board.grid.length,columns=board.grid[0]?.length??0;
 const waiting=active&&!finished?strokes.filter(s=>!turnedFor.includes(s.id)).map(s=>s.id).join('|'):'';
 useEffect(()=>{
  if(!waiting)return;
  let timer:ReturnType<typeof setTimeout>;
  const turn=()=>{setTurnedFor(list=>[...list,...waiting.split('|').slice(0,1)]);};
  const blow=()=>{
   if(boardIsHeld()||document.querySelector('.letter-board[data-selecting=true]')){timer=setTimeout(blow,120);return;}
   if(calm()){turn();return;}
   const axis=windAxis(gusts+1);setGust({phase:'out',axis,step:gusts+1});
   timer=setTimeout(()=>{turn();setGust({phase:'in',axis,step:gusts+1});},FOLD_MS);
  };
  timer=setTimeout(blow,calm()?0:GUST_AFTER_MS);
  return()=>clearTimeout(timer);
 },[waiting,gusts]);
 useEffect(()=>{if(gust?.phase!=='in')return;const timer=setTimeout(()=>setGust(null),OPEN_MS);return()=>clearTimeout(timer);},[gust]);
 // A chapter that ends, or a page left behind, never stays folded.
 const aloft=active&&!finished?gust:null;
 return useMemo(()=>{
  if(!active)return null;
  const at=(cell:Cell)=>windCell(cell,rows,columns,gusts),both=<T extends Pick<Stroke,'a'|'b'>>(s:T):T=>({...s,a:at(s.a),b:at(s.b)});
  return {board:{...board,grid:windGrid(board.grid,gusts)},cell:at,strokes:strokes.map(both),ledger:list=>list.map(both),stroke:(a,b)=>({a:at(a),b:at(b)}),fell:NOTHING_FELL,step:gusts,lift:null,gust:aloft};
 },[active,board,strokes,gusts,rows,columns,aloft]);
}
/** What the wind carries over the board while the page turns: three breaths of air and a few leaves. */
export function WindGust({gust}:{gust:Gust}){
 return <div className="wind-gust" data-axis={gust.axis} aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none">{[['M-20 24C14 12 34 34 62 22S104 8 122 18',0],['M-20 52C18 40 30 64 66 50S102 38 122 48',60],['M-20 80C10 70 38 90 70 76S108 68 122 74',120]].map(([d,late])=><path key={d} d={d as string} pathLength="1" style={{animationDelay:late+'ms'}}/>)}</svg>
  {[0,1,2,3,4].map(i=><i key={i} style={{'--y':12+i*19+'%','--late':i*45+'ms','--spin':(i%2?-1:1)*(220+i*40)+'deg','--rise':(i%2?-26:20)+'px'} as CSSProperties}/>)}</div>;
}
