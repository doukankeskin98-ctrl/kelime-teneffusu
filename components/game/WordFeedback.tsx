'use client';
import {useEffect,useLayoutEffect,useRef,type RefObject} from 'react';
import type {Puzzle,Stroke} from '@/lib/game/engine';
import {wordFeedbackLedger,wordFlightPlan,wordFlightFrames,WORD_FLIGHT_MS,WORD_LANDING_MS,WORD_RESULT_DELAY_MS} from '@/lib/game/word-feedback';
import {inkColor,type WordInk} from '@/lib/game/stroke-color';
import {writeTogether} from '@/lib/game/after-frame';
import {gameIsActive} from '@/lib/platform/runtime';
import {playHaptic} from '@/lib/game/haptics';
import {usePlayHapticsEnabled} from './PlayPreferences';

/** Decoration observes server words and an optional local match; never grants score. */
export function WordFeedback({root,scope,board,confirmed,ink,preview,turned,paused}:{ink?:WordInk;root:RefObject<HTMLElement|null>;scope:string;board:Pick<Puzzle,'size'|'targets'|'grid'>;confirmed:Stroke[];preview?:Stroke|null;turned:boolean;paused:boolean}){
 const enabled=usePlayHapticsEnabled(),live=useRef({enabled,paused});live.current={enabled,paused};
 const ledger=useRef(wordFeedbackLedger(scope,confirmed.map(s=>s.id)));
 const work=useRef(new Map<string,()=>void>()),previousTurn=useRef(turned);
 const arrivals=useRef(new Map<HTMLElement,number>());
 const clear=()=>{for(const stop of [...work.current.values()])stop();};
 useEffect(()=>{
  const hide=()=>{if(document.hidden||!gameIsActive())clear();},blur=()=>clear();
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const preference=()=>{if(motion.matches||document.documentElement.dataset['reduceMotion']==='true')clear();};
  motion.addEventListener?.('change',preference);
  const observer=typeof MutationObserver==='function'?new MutationObserver(preference):null;
  observer?.observe(document.documentElement,{attributes:true,attributeFilter:['data-reduce-motion']});
  document.addEventListener('visibilitychange',hide);window.addEventListener('blur',blur);window.addEventListener('pagehide',blur);window.addEventListener('orientationchange',blur);window.addEventListener('resize',blur);
  return ()=>{clear();motion.removeEventListener?.('change',preference);observer?.disconnect();document.removeEventListener('visibilitychange',hide);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',blur);window.removeEventListener('orientationchange',blur);window.removeEventListener('resize',blur);};
 },[]);
 useLayoutEffect(()=>{
  const changedTurn=previousTurn.current!==turned;previousTurn.current=turned;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset['reduceMotion']==='true';
  const visible=!paused&&!changedTurn&&!document.hidden&&gameIsActive();
  const ids=confirmed.map(s=>s.id),valid=new Set([...ids,...(preview?[preview.id]:[])]);
  for(const [id,stop] of work.current)if(!valid.has(id))stop();
  const fresh=ledger.current.consume(scope,ids,visible,preview?.id);
  if(!visible||reduced){clear();return;}
  if(!fresh.length)return;
  const screen=root.current,letterBoard=screen?.querySelector<HTMLElement>('.letter-board');
  if(!screen||!letterBoard||typeof letterBoard.animate!=='function')return;
  const bounds=screen.getBoundingClientRect(),rect=letterBoard.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  // Read all destinations before appending effects; rapid confirmations share a layout.
  const candidates=Array.from(screen.querySelectorAll<HTMLElement>('[data-word-group]'));
  const measured=new Map<HTMLElement,DOMRect>();
  const measure=(element:HTMLElement)=>{let rect=measured.get(element);if(!rect){rect=element.getBoundingClientRect();measured.set(element,rect);}return rect;};
  const flights:{id:string;plan:NonNullable<ReturnType<typeof wordFlightPlan>>;destination:HTMLElement;color:string}[]=[];
  for(const id of fresh.filter(id=>!ink||ink.mine(id)).slice(-4)){
   const stroke=confirmed.find(s=>s.id===id)??(preview?.id===id?preview:undefined),target=board.targets.find(t=>t.id===id);if(!stroke||!target)continue;
   const bonusSink=screen.querySelector<HTMLElement>('[data-bonus-sink]');
   const destination=bonusSink??candidates.find(el=>el.dataset['wordGroup']===String(target.group)&&measure(el).width>0)
    ??screen.querySelector<HTMLElement>('.solo-found,.game-status,.duel-scorebar,.play-hud');
   if(!destination)continue;
   const label=Array.from(destination.querySelectorAll<HTMLElement>('[data-word-part]')).find(el=>el.dataset['wordPart']===id);
   const dest=measure(label??destination);
   const plan=wordFlightPlan(board,stroke,target,turned,rect,bounds,dest);
   if(plan)flights.push({id,plan,destination,color:inkColor(ink,id,board.targets.indexOf(target))});
  }
  if(flights.length)writeTogether(()=>{for(const {id,plan,destination,color} of flights){
   while(work.current.size>=4)work.current.values().next().value?.();
   arrivals.current.set(destination,(arrivals.current.get(destination)??0)+1);destination.dataset['wordArriving']='true';
   let arrived=false;
   const arrive=(landed=false)=>{if(arrived)return;arrived=true;
    if(landed&&destination.hasAttribute('data-word-group'))destination.dataset['wordLanding']='true';
    if(landed&&!stopped&&!live.current.paused&&!document.hidden&&gameIsActive()&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset['reduceMotion']!=='true')playHaptic('landing',live.current.enabled);const left=(arrivals.current.get(destination)??1)-1;if(left>0)arrivals.current.set(destination,left);else{arrivals.current.delete(destination);delete destination.dataset['wordArriving'];}};
   const spark=document.createElement('span');
   spark.className='word-flight-tile';spark.setAttribute('aria-hidden','true');
   spark.textContent=plan.text;spark.style.backgroundColor=color;screen.appendChild(spark);
   const animations:Animation[]=[];let timer:ReturnType<typeof setTimeout>|undefined,stopped=false;
   const stop=()=>{if(stopped)return;stopped=true;clearTimeout(timer);arrive();if(!arrivals.current.has(destination))delete destination.dataset['wordLanding'];for(const animation of animations)animation.cancel();spark.remove();work.current.delete(id);};
   work.current.set(id,stop);
   try{
    const animation=spark.animate(wordFlightFrames(plan,.72),{duration:WORD_FLIGHT_MS,easing:'linear',fill:'both'});
    animation.onfinish=()=>arrive(true);animations.push(animation);
    if(destination.hasAttribute('data-word-group')||destination.hasAttribute('data-bonus-sink'))animations.push(destination.animate([{transform:'scale(1)'},{transform:'scale(1.07)',offset:.35},{transform:'scale(1)'}],{delay:WORD_FLIGHT_MS,duration:WORD_LANDING_MS,easing:'ease-out'}));
    timer=setTimeout(stop,WORD_RESULT_DELAY_MS+60);
   }catch{stop();}
  }});
 },[scope,confirmed,preview,turned,paused,board]);
 return null;
}
