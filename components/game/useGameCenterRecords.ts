'use client';
import {useEffect,useState} from 'react';
import {onGameCenterLinked,reportToGameCenter} from '@/lib/platform/game-center';
import {gameCenterRecords} from '@/lib/game/game-center-records';
import {parseSprintBest,sprintBestKey} from '@/lib/game/sprint';
import type {Progress} from '@/lib/game/progress';

/** Medals and records reach Apple's Games app between boards, never while one is open. */
export function useGameCenterRecords(progress:Progress,ready:boolean,playing:boolean,owner:string|undefined){
 const [linked,setLinked]=useState(0);
 useEffect(()=>onGameCenterLinked(()=>setLinked(n=>n+1)),[]);
 useEffect(()=>{
  if(!ready||playing||!owner)return;
  const timer=setTimeout(()=>{let best=0;try{best=parseSprintBest(localStorage.getItem(sprintBestKey(owner)));}catch{/* The record stays on this phone. */}void reportToGameCenter(owner,gameCenterRecords(progress,best));},1500);
  return ()=>clearTimeout(timer);
 },[progress,ready,playing,owner,linked]);
}
