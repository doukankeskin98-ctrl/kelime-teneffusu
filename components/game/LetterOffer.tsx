'use client';
import {useEffect,useRef,useState} from 'react';
import {Button,Window} from '../ui/GameUI';
import {Bird} from './GameArt';
import {dismissReminderOffer,reminderStatus,setDailyReminder} from '@/lib/platform/engagement';
import {LETTER_TITLE,swallowLetters} from '@/lib/game/today';
import type {Progress} from '@/lib/game/progress';

/** Asked once, on the way home from a finished chapter, when the first stickers are already in the album. Never at launch. */
export const LETTER_AFTER=3;
/** `before` is the number of finished chapters when the player left home; null right after launch. */
export const letterMoment=(before:number|null,completed:number)=>before!==null&&completed>before&&completed>=LETTER_AFTER;
export function LetterOffer({progress,completed,home}:{progress:Progress;completed:number;/** The home screen with nothing open over it. */home:boolean}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[sentence,setSentence]=useState('');
 const away=useRef<number|null>(null),asked=useRef(false),latest=useRef(progress);
 useEffect(()=>{latest.current=progress;},[progress]);
 useEffect(()=>{
  if(!home){away.current??=completed;return;}
  const before=away.current;away.current=null;
  if(asked.current||!letterMoment(before,completed))return;
  asked.current=true;let live=true;
  void reminderStatus().then(state=>{
   if(!live||!state.available||state.offered||state.enabled||state.permission!=='unknown')return;
   setSentence(swallowLetters(latest.current)[0]?.body??'');setOpen(true);
  });
  return ()=>{live=false;};
 },[home,completed]);
 if(!open)return null;
 const later=()=>{setOpen(false);void dismissReminderOffer();};
 const yes=async()=>{setBusy(true);try{await setDailyReminder(true);}catch{/* The same choice waits in Settings. */}setBusy(false);setOpen(false);};
 return <Window compact title={LETTER_TITLE} className="travel-window letter-offer" onClose={later} footer={<><Button kind="play" disabled={busy} onClick={()=>void yes()}>Olur, yaz</Button><Button kind="text" disabled={busy} onClick={later}>Şimdi değil</Button></>}>
  <Bird pose="fly"/>
  {sentence&&<blockquote className="travel-paper letter-sample"><b>{LETTER_TITLE}</b><p>{sentence}</p></blockquote>}
  <p className="travel-line">Yeni bir çıkartma ya da sandık yaklaşınca akşamüstü kısa bir mektup bırakırım. Sessiz gelir, en çok üç tane.</p>
 </Window>;
}
