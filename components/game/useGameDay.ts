'use client';
import {useEffect,useState} from 'react';
import {istanbulDay} from '@/lib/game/engine';
/** Today in the game's time zone. Moves on by itself at midnight and when the app comes back to the front. */
export function useGameDay(){
 const [day,setDay]=useState(()=>istanbulDay());
 useEffect(()=>{
  const look=()=>{if(!document.hidden)setDay(istanbulDay());},timer=setInterval(look,30000);
  document.addEventListener('visibilitychange',look);window.addEventListener('focus',look);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',look);window.removeEventListener('focus',look);};
 },[]);
 return day;
}
