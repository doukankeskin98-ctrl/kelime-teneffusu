'use client';
import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import {memberFetch} from '@/lib/auth/firebase-client';
import {furthestWorld,LAST_WORLD,needsFullCatalogue,worldReach} from '@/lib/game/progress-catalogue';
import {COMPACT_PROGRESS_WRITES} from '@/lib/game/progress-rollout';
import {readProgress} from '@/lib/game/progress';
import {encodeProgress} from '@/lib/game/progress-codec';
import type {Progress} from '@/lib/game/progress';
import {languageCloud} from '@/lib/game/language-sync';
import {LANGUAGE} from '@/lib/i18n/language';
import {PILOT} from '@/lib/i18n/pilot';
import {ProgressSync,ProgressOwnerChangedError,ProgressUpdateRequiredError,type ProgressSaveStatus} from '@/lib/game/progress-sync';

export function useCloudProgress(userId:string|undefined,progress:Progress,setProgress:Dispatch<SetStateAction<Progress>>,ready:boolean){
 const [status,setStatus]=useState<ProgressSaveStatus>('local'),current=useRef(progress),session=useRef<ProgressSync|null>(null),liveOwner=useRef(userId);current.current=progress;liveOwner.current=userId;
 useEffect(()=>{
  if(!ready||!userId){session.current=null;setStatus('local');return;}
  let supportsCompact=false,supportsCatalogue=false,serverReach=52,recheckAt=0;
  // Capabilities are read with the save. If the server was behind, look again now and then instead of waiting for a restart.
  const read=async(signal:AbortSignal)=>{const response=await memberFetch('/api/progress?format=3&catalogue=2&worlds=1&lastWorld='+LAST_WORLD+'&expectedOwnerId='+encodeURIComponent(userId),{cache:'no-store',signal});await checkProgressResponse(response);const body=await response.json() as {progress:unknown;capabilities?:{progress:number;catalogue?:number;worlds?:number;lastWorld?:number}};serverReach=worldReach(body.capabilities?.worlds===1,body.capabilities?.lastWorld);supportsCatalogue=body.capabilities?.catalogue===2;supportsCompact=body.capabilities?.progress===3;return readProgress(JSON.stringify(body.progress));};
  const behind=(value:Progress)=>needsFullCatalogue(value)&&!supportsCatalogue||furthestWorld(value)>serverReach;
  const cloud=LANGUAGE!=='tr'&&PILOT?languageCloud({language:LANGUAGE,owner:userId,worlds:PILOT.worlds.length,fetcher:memberFetch}):null;
  const sync:ProgressSync=new ProgressSync({owner:userId,isCurrent:()=>liveOwner.current===userId&&session.current===sync,storage:{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)},online:()=>navigator.onLine,read:()=>current.current,write:value=>{current.current=value;setProgress(value);},status:setStatus,
   load:cloud?.load??read,
   save:cloud?.save??(async(value,signal,keepalive)=>{if(behind(value)&&Date.now()>=recheckAt){recheckAt=Date.now()+60000;await read(signal);}if(behind(value))throw new Error('Progress server update required');const modern=!!value.revisionSaves||Object.values(value.saves).some(s=>(s.revision??1)>1);if(modern&&!supportsCompact)throw new Error('Progress server update required');const format=supportsCompact&&(COMPACT_PROGRESS_WRITES||modern)?3:2;const response=await memberFetch('/api/progress',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({progress:JSON.parse(encodeProgress(value,format)),format,catalogue:2,worlds:1,lastWorld:LAST_WORLD,expectedOwnerId:userId}),signal,keepalive});await checkProgressResponse(response);return readProgress(JSON.stringify((await response.json() as {progress:unknown}).progress));}),
  });session.current=sync;
  const cycle=async()=>{await sync.connect();await sync.flush();};void cycle();
  const interval=setInterval(()=>void cycle(),8000),online=()=>void cycle(),flush=()=>{void cycle();},hide=()=>{if(document.hidden)void sync.flush(true);},pagehide=()=>{void sync.flush(true);};
  window.addEventListener('online',online);window.addEventListener('kt-sync-now',flush);window.addEventListener('pagehide',pagehide);document.addEventListener('visibilitychange',hide);
  return ()=>{sync.dispose();session.current=null;clearInterval(interval);window.removeEventListener('online',online);window.removeEventListener('kt-sync-now',flush);window.removeEventListener('pagehide',pagehide);document.removeEventListener('visibilitychange',hide);};
 },[userId,ready,setProgress]);
 useEffect(()=>{if(ready&&userId)session.current?.changed(current.current);},[progress,userId,ready]);
 return status;
}

async function checkProgressResponse(response:Response){
 if(response.ok)return;
 if(response.status===409){try{const body=await response.json() as {code?:string};if(body.code==='PROGRESS_OWNER_CHANGED')throw new ProgressOwnerChangedError();if(body.code==='PROGRESS_UPGRADE_REQUIRED')throw new ProgressUpdateRequiredError();}catch(e){if(e instanceof ProgressOwnerChangedError||e instanceof ProgressUpdateRequiredError)throw e;}}
 throw new Error('Progress request failed');
}
