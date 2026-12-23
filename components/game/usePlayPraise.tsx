'use client';
import {LOCALE} from '@/lib/i18n/language';
import {useEffect,useLayoutEffect,useRef,useCallback} from 'react';
import {match,wordAccent,type Cell,type Puzzle,type Stroke} from '@/lib/game/engine';
import type {WordInk} from '@/lib/game/stroke-color';
import {playPraiseLedger,praiseFontSize,streakLabel,PRAISE_VISIBLE_MS,type PraiseMoment} from '@/lib/game/play-praise';
import {writeTogether} from '@/lib/game/after-frame';
import {observeGameActivity} from '@/lib/platform/activity';
import {gameIsActive} from '@/lib/platform/runtime';

const calm=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset['reduceMotion']==='true';

/** Deliberately independent of pointer movement, flights, audio and scoring.
 * `element` is the big praise over the board; `chain` is the chain chip and its draining bar in the word list band. */
export function usePlayPraise({scope,board,veils,ink,confirmed,unavailable,terminal,hint,demonstration}:{scope:string;board:Pick<Puzzle,'size'|'grid'|'targets'>;veils?:Readonly<Record<number,string>>;ink?:WordInk;confirmed:Stroke[];unavailable:boolean;terminal:boolean;hint?:Cell|null;demonstration?:{a:Cell;b:Cell}|null}){
 const ledger=useRef(playPraiseLedger(confirmed)),currentScope=useRef(scope);
 const node=useRef<HTMLSpanElement>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const chain=useRef<HTMLSpanElement>(null),chainEnd=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),drain=useRef<Animation|undefined>(undefined);
 const active=useRef(true),selectionSinceAttempt=useRef(false);
 const dismiss=useCallback(()=>{clearTimeout(timer.current);timer.current=undefined;if(node.current&&!node.current.hidden)node.current.hidden=true;},[]);
 const breakChain=useCallback(()=>{clearTimeout(chainEnd.current);chainEnd.current=undefined;drain.current?.cancel();drain.current=undefined;if(chain.current&&!chain.current.hidden)chain.current.hidden=true;},[]);
 const interrupt=useCallback(()=>{ledger.current.interrupt();dismiss();breakChain();},[dismiss,breakChain]);
 useEffect(()=>{
  const stop=observeGameActivity(document,window,gameIsActive,value=>{active.current=value;if(!value)interrupt();});
  window.addEventListener('blur',interrupt);
  return()=>{stop();window.removeEventListener('blur',interrupt);clearTimeout(timer.current);clearTimeout(chainEnd.current);drain.current?.cancel();};
 },[interrupt]);
 useLayoutEffect(()=>{
  if(currentScope.current!==scope){currentScope.current=scope;ledger.current=playPraiseLedger(confirmed);dismiss();breakChain();}
  if(unavailable||terminal)interrupt();
 },[scope,confirmed,unavailable,terminal,dismiss,breakChain,interrupt]);
 const help=hint??demonstration?.a,helpRow=help?.[0],helpColumn=help?.[1];
 useLayoutEffect(()=>{if(helpRow!==undefined&&helpColumn!==undefined){ledger.current.assist([helpRow,helpColumn]);dismiss();breakChain();}},[scope,helpRow,helpColumn,dismiss,breakChain]);
 const showPraise=useCallback((moment:PraiseMoment,width?:number)=>{
  const praise=node.current!,text=praise.firstElementChild!,badge=praise.querySelector<HTMLElement>('small');
  const showing=!praise.hidden;dismiss();
  text.textContent=moment.text.toLocaleUpperCase(LOCALE);
  if(badge){badge.hidden=moment.streak<2;badge.textContent=moment.streak>=2?`SERİ ${streakLabel(moment.streak)}`:'';}
  if(praise.dataset)praise.dataset['tier']=String(moment.tier);
  if(width)praise.style.setProperty('--ps',praiseFontSize(moment.text,moment.tier,width)+'px');
  // Restart the entrance even when the previous word's praise is still on screen.
  if(showing)void praise.offsetWidth;
  praise.hidden=false;timer.current=setTimeout(dismiss,PRAISE_VISIBLE_MS);
 },[dismiss]);
 const showChain=useCallback((moment:PraiseMoment,now:number,board?:{left:number;top:number;width:number;height:number;radius:string})=>{
  const root=chain.current;
  if(!root)return;
  if(moment.streak<2){breakChain();return;}
  const left=moment.deadline-now;if(left<=0){breakChain();return;}
  clearTimeout(chainEnd.current);drain.current?.cancel();
  root.dataset['tier']=String(moment.tier);
  const label=root.firstElementChild as HTMLElement|null;if(label)label.textContent=streakLabel(moment.streak);
  root.hidden=false;
  const bar=root.lastElementChild as HTMLElement|null;
  if(!calm()&&typeof bar?.animate==='function'){
   drain.current=bar.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:left,easing:'linear',fill:'both'});
   label?.animate([{transform:'scale(1)'},{transform:'scale(1.35)',offset:.35},{transform:'scale(1)'}],{duration:320,easing:'ease-out'});
   // From ×3 the board itself answers with a pulse in the chain's colour.
   // The halo is its own layer animating opacity and scale only: the board under the
   // player's next stroke is never repainted (an animated box-shadow repainted it every frame).
   const stage=node.current?.parentElement;
   if(board&&stage){
    const halo=document.createElement('span');
    halo.className='board-pulse';halo.setAttribute('aria-hidden','true');halo.dataset['tier']=String(moment.tier);
    Object.assign(halo.style,{position:'absolute',zIndex:'3',left:board.left+'px',top:board.top+'px',width:board.width+'px',height:board.height+'px',borderRadius:board.radius,pointerEvents:'none',opacity:'0'});
    stage.appendChild(halo);
    const pulse=halo.animate([{opacity:0,transform:'scale(.985)'},{opacity:1,transform:'scale(1)',offset:.3},{opacity:0,transform:'scale(1.01)'}],{duration:620,easing:'ease-out'});
    pulse.onfinish=pulse.oncancel=()=>halo.remove();
   }
  }
  chainEnd.current=setTimeout(breakChain,left);
 },[breakChain]);
 useLayoutEffect(()=>{
  const facts=(id:string)=>{const target=board.targets.find(t=>t.id===id);return target?{accent:wordAccent(target,veils),letters:[...target.text].length}:undefined;};
  // Shared board: an opponent's claim on the line I just drew is theirs, not a moment of mine.
  const own=ink?confirmed.filter(s=>ink.mine(s.id)):confirmed;
  const now=performance.now(),moment=ledger.current.confirm(own,now,board.size,active.current&&!document.hidden&&gameIsActive()&&!unavailable,terminal,facts);
  // An unearned word (restored, assisted, too late) resets the ledger; the chip must not outlive it.
  if(!moment){if(!ledger.current.streak)breakChain();return;}
  // The chain keeps running while the player is already drawing the next word; only the big word waits.
  // Measured here, with the other effects of this word; written together with them.
  const stage=node.current?.parentElement,width=stage?.clientWidth,letters=moment.tier>=3&&!calm()?stage?.querySelector<HTMLElement>('.letter-board'):null;
  let pulse:Parameters<typeof showChain>[2];
  if(stage&&letters){const box=letters.getBoundingClientRect(),frame=stage.getBoundingClientRect();pulse={left:box.left-frame.left,top:box.top-frame.top,width:box.width,height:box.height,radius:getComputedStyle(letters).borderRadius};}
  const speak=!selectionSinceAttempt.current&&!!node.current?.firstElementChild;
  writeTogether(()=>{if(!node.current&&!chain.current)return;showChain(moment,now,pulse);if(speak&&node.current)showPraise(moment,width);});
 },[confirmed,scope,unavailable,terminal,board.size,board.targets,veils,ink,showPraise,showChain,breakChain]);
 return {
  beginSelection(){selectionSinceAttempt.current=true;dismiss();},
  attempt(a:Cell,b:Cell){
   selectionSinceAttempt.current=false;
   if(!unavailable&&!terminal&&active.current&&!document.hidden&&gameIsActive())ledger.current.attempt(a,b,performance.now(),!!match(board,a,b));
  },
  interrupt,
  element:<span ref={node} className="play-praise" aria-hidden="true" hidden><strong/><small/>{Array.from({length:10},(_,i)=><i key={i} style={{'--ray':i} as import('react').CSSProperties}/>)}</span>,
  chain:<span ref={chain} className="word-chain" aria-hidden="true" hidden><b/><i/></span>,
 };
}
