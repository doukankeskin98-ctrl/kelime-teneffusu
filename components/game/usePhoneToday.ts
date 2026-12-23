'use client';
import {useEffect,useRef} from 'react';
import {hasPhone,sharePhoneToday} from '@/lib/platform/phone';
import {swallowLetters,todayCard} from '@/lib/game/today';
import type {Progress} from '@/lib/game/progress';

/** Keeps the Home Screen card and the waiting letters true. Quiet while a board is open; leaving the app always sends the latest. */
export function usePhoneToday(progress:Progress,ready:boolean,playing:boolean){
 const latest=useRef({progress,ready});
 useEffect(()=>{latest.current={progress,ready};},[progress,ready]);
 useEffect(()=>{
  const send=()=>{const now=latest.current;if(hasPhone()&&now.ready)void sharePhoneToday(todayCard(now.progress),swallowLetters(now.progress));};
  window.addEventListener('kt-progress-flush',send);window.addEventListener('kt-app-resume',send);
  return ()=>{window.removeEventListener('kt-progress-flush',send);window.removeEventListener('kt-app-resume',send);};
 },[]);
 useEffect(()=>{
  if(!ready||playing||!hasPhone())return;
  const timer=setTimeout(()=>void sharePhoneToday(todayCard(progress),swallowLetters(progress)),900);
  return ()=>clearTimeout(timer);
 },[progress,ready,playing]);
}
