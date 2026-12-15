'use client';
import {Star} from 'lucide-react';
import {useEffect,useLayoutEffect,useRef,useCallback} from 'react';
import {match,wordAccent,type Cell,type Puzzle,type Stroke} from '@/lib/game/engine';
import type {WordInk} from '@/lib/game/stroke-color';
import {playPraiseLedger,PRAISE_VISIBLE_MS} from '@/lib/game/play-praise';
import {observeGameActivity} from '@/lib/platform/activity';
import {gameIsActive} from '@/lib/platform/runtime';

/** Deliberately independent of pointer movement, flights, audio and scoring. */
export function usePlayPraise({scope,board,veils,ink,confirmed,unavailable,terminal,hint,demonstration}:{scope:string;board:Pick<Puzzle,'size'|'grid'|'targets'>;veils?:Readonly<Record<number,string>>;ink?:WordInk;confirmed:Stroke[];unavailable:boolean;terminal:boolean;hint?:Cell|null;demonstration?:{a:Cell;b:Cell}|null}){
 const ledger=useRef(playPraiseLedger(confirmed)),currentScope=useRef(scope);
 const node=useRef<HTMLSpanElement>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const active=useRef(true),selectionSinceAttempt=useRef(false);
 const dismiss=useCallback(()=>{clearTimeout(timer.current);timer.current=undefined;if(node.current&&!node.current.hidden)node.current.hidden=true;},[]);
 const interrupt=useCallback(()=>{ledger.current.interrupt();dismiss();},[dismiss]);
 useEffect(()=>{
  const stop=observeGameActivity(document,window,gameIsActive,value=>{active.current=value;if(!value)interrupt();});
  window.addEventListener('blur',interrupt);
  return()=>{stop();window.removeEventListener('blur',interrupt);clearTimeout(timer.current);};
 },[interrupt]);
 useLayoutEffect(()=>{
  if(currentScope.current!==scope){currentScope.current=scope;ledger.current=playPraiseLedger(confirmed);dismiss();}
  if(unavailable||terminal)interrupt();
 },[scope,confirmed,unavailable,terminal,dismiss,interrupt]);
 const help=hint??demonstration?.a,helpRow=help?.[0],helpColumn=help?.[1];
 useLayoutEffect(()=>{if(helpRow!==undefined&&helpColumn!==undefined){ledger.current.assist([helpRow,helpColumn]);dismiss();}},[scope,helpRow,helpColumn,dismiss]);
 useLayoutEffect(()=>{
  const facts=(id:string)=>{const target=board.targets.find(t=>t.id===id);return target?{accent:wordAccent(target,veils),letters:[...target.text].length}:undefined;};
  // Shared board: an opponent's claim on the line I just drew is theirs, not a moment of mine.
  const own=ink?confirmed.filter(s=>ink.mine(s.id)):confirmed;
  const text=ledger.current.confirm(own,performance.now(),board.size,active.current&&!document.hidden&&gameIsActive()&&!unavailable,terminal,facts);
  // An older acknowledgement still counts toward the streak while the player draws again.
  if(!text||selectionSinceAttempt.current||!node.current?.firstElementChild)return;
  dismiss();node.current.firstElementChild.textContent=text;node.current.hidden=false;timer.current=setTimeout(dismiss,PRAISE_VISIBLE_MS);
 },[confirmed,scope,unavailable,terminal,board.size,board.targets,veils,ink,dismiss]);
 return {
  beginSelection(){selectionSinceAttempt.current=true;dismiss();},
  attempt(a:Cell,b:Cell){
   selectionSinceAttempt.current=false;
   if(!unavailable&&!terminal&&active.current&&!document.hidden&&gameIsActive())ledger.current.attempt(a,b,performance.now(),!!match(board,a,b));
  },
  interrupt,
  element:<span ref={node} className="play-praise" aria-hidden="true" hidden><strong/><Star className="praise-star left" aria-hidden="true"/><Star className="praise-star right" aria-hidden="true"/>{Array.from({length:8},(_,i)=><i key={i} style={{'--spark':i} as import('react').CSSProperties}/>)}</span>,
 };
}
