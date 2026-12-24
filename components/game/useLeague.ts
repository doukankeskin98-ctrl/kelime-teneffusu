'use client';
import {useEffect,useState} from 'react';
import {isLeagueView,type LeagueView} from '@/lib/game/league-rules';
import {LANGUAGE_QUERY} from '@/lib/i18n/play-language';
import {getApi} from './common';

const REFRESH_MS=20000;
/** This week's race and how many players are waiting, read again every few seconds while the entrance is on screen. */
export function useLeague(enabled:boolean){
 const [league,setLeague]=useState<LeagueView|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!enabled)return;
  const c=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  const read=async()=>{
   if(!document.hidden)try{const next=await getApi<unknown>('?action=league'+LANGUAGE_QUERY,c.signal);if(c.signal.aborted)return;if(!isLeagueView(next))throw new Error('Not a league');setLeague(next);setFailed(false);}catch{if(c.signal.aborted)return;setFailed(true);}
   timer=setTimeout(()=>void read(),REFRESH_MS);
  };
  void read();
  return ()=>{c.abort();clearTimeout(timer);};
 },[enabled,attempt]);
 return {league,failed,retry:()=>{setFailed(false);setAttempt(n=>n+1);}};
}
