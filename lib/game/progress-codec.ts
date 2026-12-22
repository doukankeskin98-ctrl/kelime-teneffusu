import type {Progress,SavedLevel} from './progress.ts';
import {PROGRESS_MAX_BOARDS,PROGRESS_MAX_BYTES} from './progress-limits.ts';
import {furthestWorld} from './progress-catalogue.ts';
import {progressBoard} from './progress.ts';

/** In-memory rules stay v2. v3 is only a lossless storage/transport envelope. */
export class ProgressFormatError extends Error {}
export const progressBytes=(raw:string)=>new TextEncoder().encode(raw).length;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const fail=():never=>{throw new ProgressFormatError('İlerleme biçimi desteklenmiyor veya kayıt bozuk.');};
const packSave=(s:SavedLevel)=>[s.strokes.map(t=>[t.id,...t.a,...t.b]) as unknown,s.elapsed,s.hints,s.complete?1:0,s.stars,s.revision??1];
/** A finished chapter needs no coordinates: one character per word keeps the order it was found in and
 * the direction it was drawn. Only saves that builds up to 0.10.0 cannot open anyway (world 60 on) use it. */
const SHORT='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SHORT_FROM_WORLD=60;
const at=(a:readonly number[],b:readonly number[])=>a[0]===b[0]&&a[1]===b[1];
function packFinished(key:string,s:SavedLevel){
 const full=packSave(s),board=s.complete?progressBoard(key,s.revision??1):null;if(!board)return full;
 let text='';
 for(const t of s.strokes){
  const i=board.placements.findIndex(p=>p.id===t.id),p=board.placements[i];
  // The same word can also be found along another path; those keep their coordinates.
  const turn=!p?-1:at(p.a,t.a)&&at(p.b,t.b)?0:at(p.a,t.b)&&at(p.b,t.a)?1:-1,letter=SHORT[i*2+turn];
  if(turn<0||!letter)return full;text+=letter;
 }
 return [text,...full.slice(1)];
}
function unpackFinished(key:string,text:string,revision:number){
 const board=progressBoard(key,revision);if(!board||text.length!==board.targets.length)return fail();
 return [...text].map(letter=>{const n=SHORT.indexOf(letter),p=board.placements[n>>1];if(n<0||!p)return fail();return n%2?[p.id,...p.b,...p.a]:[p.id,...p.a,...p.b];});
}
function unpackSave(value:unknown,key:string){
 if(!Array.isArray(value)||value.length!==6)return fail();
 const [stored,elapsed,hints,complete,stars,revision]=value;
 if(typeof stored==='string'&&(complete!==1||![1,2,3].includes(revision)))return fail();
 const paths:unknown=typeof stored==='string'?unpackFinished(key,stored,revision):stored;
 if(!Array.isArray(paths)||paths.length>30||!Number.isInteger(elapsed)||elapsed<0||elapsed>604800||!Number.isInteger(hints)||hints<0||hints>3||![0,1].includes(complete)||!Number.isInteger(stars)||stars<0||stars>3||![1,2,3].includes(revision))return fail();
 const strokes=paths.map(path=>{if(!Array.isArray(path)||path.length!==5||typeof path[0]!=='string'||path[0].length>64||path.slice(1).some(n=>!Number.isInteger(n)||n<0||n>31))return fail();return {id:path[0],a:[path[1],path[2]],b:[path[3],path[4]]};});
 return {strokes,elapsed,hints,complete:complete===1,stars,...((revision===2||revision===3)?{revision:revision as 2|3}:{})};
}
export const parseProgressEnvelope=(raw:string)=>openProgressEnvelope(raw).data;
/** `compact` tells the caller which envelope it was, so the text is parsed once and not twice. */
export function openProgressEnvelope(raw:string):{data:Record<string,unknown>;compact:boolean}{
 if(progressBytes(raw)>PROGRESS_MAX_BYTES)return fail();
 let data:unknown;try{data=JSON.parse(raw);}catch{return fail();}
 if(!object(data)||![2,3].includes(data['v'] as number)||!object(data['saves']))return fail();
 if(Object.keys(data['saves']).length>PROGRESS_MAX_BOARDS)return fail();
 if(data['v']===2)return {data,compact:false};
 const saves=Object.fromEntries(Object.entries(data['saves']).map(([key,value])=>[key,unpackSave(value,key)]));
 let revisionSaves:Record<string,unknown>|undefined;
 if(data['revisionSaves']!==undefined){
  if(!object(data['revisionSaves'])||Object.keys(data['revisionSaves']).length>PROGRESS_MAX_BOARDS)return fail();
  revisionSaves=Object.fromEntries(Object.entries(data['revisionSaves']).map(([key,versions])=>{
   if(!object(versions)||Object.keys(versions).some(v=>!['1','2','3'].includes(v)))return fail();
   return [key,Object.fromEntries(Object.entries(versions).map(([version,save])=>[version,unpackSave(save,key)]))];
  }));
 }
 return {data:{...data,v:2,saves,...(revisionSaves?{revisionSaves}:{})},compact:true};
}
export function encodeProgress(progress:Progress,format:2|3=3):string{
 const pack=format===3&&furthestWorld(progress)>=SHORT_FROM_WORLD?packFinished:(_key:string,save:SavedLevel)=>packSave(save);
 const data=format===2?progress:{...progress,v:3,saves:Object.fromEntries(Object.entries(progress.saves).map(([key,save])=>[key,pack(key,save)])),
  ...(progress.revisionSaves?{revisionSaves:Object.fromEntries(Object.entries(progress.revisionSaves).map(([key,versions])=>[key,Object.fromEntries(Object.entries(versions).map(([revision,save])=>[revision,pack(key,save)]))]))}:{})};
 const raw=JSON.stringify(data);if(progressBytes(raw)>PROGRESS_MAX_BYTES)throw new ProgressFormatError('Kayıt kapasitesi aşıldı; mevcut kayıt korunuyor.');return raw;
}
/** Key order is irrelevant; every value, including alternate accepted paths, matters. */
export function sameProgress(a:unknown,b:unknown):boolean{
 if(a===b)return true;
 if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((value,i)=>sameProgress(value,b[i]));
 if(!object(a)||!object(b))return false;
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&sameProgress(a[key],b[key]));
}
