import type {TrialLanguage} from '../i18n/language.ts';
import {encodeProgress} from './progress-codec.ts';
import {ProgressOwnerChangedError,ProgressUpdateRequiredError} from './progress-sync.ts';
import {emptyProgress,mergeProgress,readProgress,type Progress} from './progress.ts';

type Fetcher=(path:string,init:RequestInit)=>Promise<Response>;
interface Answer {language?:string;data?:{worlds?:unknown;progress?:unknown}|null;revision?:unknown;code?:string}
const PATH='/api/progress/language';
/** The cloud copy of one language's journey. Only the phone knows the boards of that language, so it merges here and
 * tells the server which revision it merged with; a save from another device in between comes back and is merged first.
 * `worlds` is how many worlds this build knows: a save that has more was written by a newer game and is left alone. */
export function languageCloud({language,owner,worlds,fetcher}:{language:TrialLanguage;owner:string;worlds:number;fetcher:Fetcher}){
 let revision=0;
 const accept=(answer:Answer):Progress=>{
  // An older server answers other addresses, never this one; a wrong language must never be merged.
  if(answer.language!==language||typeof answer.revision!=='number')throw new Error('Progress request failed');
  if(answer.data&&(typeof answer.data.worlds!=='number'||answer.data.worlds>worlds))throw new ProgressUpdateRequiredError();
  const progress=answer.data?readProgress(JSON.stringify(answer.data.progress)):emptyProgress();
  revision=answer.revision;return progress;
 };
 const refused=(answer:Answer)=>{if(answer.code==='PROGRESS_OWNER_CHANGED')throw new ProgressOwnerChangedError();};
 return {
  load:async(signal:AbortSignal):Promise<Progress>=>{
   const response=await fetcher(`${PATH}?language=${language}&expectedOwnerId=${encodeURIComponent(owner)}`,{cache:'no-store',signal}),answer=await response.json() as Answer;
   if(!response.ok){refused(answer);throw new Error('Progress request failed');}
   return accept(answer);
  },
  save:async(value:Progress,signal:AbortSignal,keepalive:boolean):Promise<Progress>=>{
   let next=value;
   for(let attempt=0;attempt<4;attempt++){
    const response=await fetcher(PATH,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({language,revision,progress:{worlds,progress:JSON.parse(encodeProgress(next,3))},expectedOwnerId:owner}),signal,keepalive}),answer=await response.json() as Answer;
    if(response.ok){if(answer.language!==language||typeof answer.revision!=='number')throw new Error('Progress request failed');revision=answer.revision;return next;}
    refused(answer);if(answer.code!=='PROGRESS_STALE')throw new Error('Progress request failed');
    next=mergeProgress(accept(answer),next);
   }
   throw new Error('Progress request failed');
  },
 };
}
