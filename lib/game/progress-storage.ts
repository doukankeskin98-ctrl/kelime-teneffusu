import {emptyProgress,mergeProgress,readProgress,normalizeProgress,type Progress,PROGRESS_KEY} from './progress.ts';
import {encodeProgress,sameProgress,progressBytes,ProgressFormatError} from './progress-codec.ts';
import {PROGRESS_MAX_BYTES} from './progress-limits.ts';
import {COMPACT_PROGRESS_WRITES} from './progress-rollout.ts';
import {needsLaterWorlds} from './progress-catalogue.ts';
const validated=new WeakMap<object,Map<string,string>>();
function validateStored(storage:object,key:string,raw:string|null){if(!raw)return;let known=validated.get(storage);if(!known){known=new Map();validated.set(storage,known);}if(known.get(key)!==raw){readProgress(raw);known.set(key,raw);}}
export interface ProgressStorage {getItem(key:string):string|null;setItem(key:string,value:string):void;removeItem?(key:string):void}
let backupWriter:((owner:string,progress:Progress)=>void)|undefined;
export function setProgressBackupWriter(writer:(owner:string,progress:Progress)=>void){backupWriter=writer;}
export function progressStorageKeys(owner=''){
 const suffix=owner?':'+owner:'',compact='kelime-teneffusu-v3'+suffix;
 return {legacy:PROGRESS_KEY+suffix,compact,pending:compact+':pending',shadow:compact+':shadow',backup:compact+':pre-v3'};
}
export function readStoredProgress(storage:Pick<ProgressStorage,'getItem'>,owner=''):Progress{
 const keys=progressStorageKeys(owner),old=storage.getItem(keys.legacy),compact=storage.getItem(keys.compact);
 // A partial staging write is never authoritative. A corrupt authoritative key
 // throws instead of turning into empty progress that a later effect overwrites.
 const legacy=old?readProgress(old):emptyProgress();
 return compact?mergeProgress(legacy,readProgress(compact)):legacy;
}
let proven:{raw:string;progress:Progress}|undefined;
/** Every text is decoded and compared once before it is stored. The second copy usually carries the very
 * same text for the very same progress; comparing the two values then proves it without decoding again. */
export function verifyProgressText(raw:string,expected:Progress):Progress{
 if(proven?.raw===raw&&sameProgress(proven.progress,expected))return proven.progress;
 const decoded=readProgress(raw);
 if(!sameProgress(decoded,expected)&&!sameProgress(decoded,normalizeProgress(expected)))throw new ProgressFormatError('Kayıt dönüşümü doğrulanamadı.');
 proven={raw,progress:decoded};return decoded;
}
/** The text was proven before writing; reading back the identical text proves the write. */
function confirmStored(storage:ProgressStorage,key:string,raw:string){if(storage.getItem(key)!==raw)throw new ProgressFormatError('Kayıt dönüşümü doğrulanamadı.');}
export function shadowProgress(storage:ProgressStorage,owner:string,progress:Progress){
 const key=progressStorageKeys(owner).shadow,raw=encodeProgress(progress);verifyProgressText(raw,progress);
 if(storage.getItem(key)===raw)return raw;
 storage.setItem(key,raw);confirmStored(storage,key,raw);return raw;
}
export function writeStoredProgress(storage:ProgressStorage,owner:string,progress:Progress,activate=COMPACT_PROGRESS_WRITES){
 try{writeLocalProgress(storage,owner,progress,activate);}finally{backupWriter?.(owner,progress);}
}
function writeLocalProgress(storage:ProgressStorage,owner:string,progress:Progress,activate:boolean){
 // A full authored pilot exceeds the verbose envelope's existing byte cap.
 // Use the already supported lossless format without widening the storage limit.
 if(Object.values(progress.saves).some(s=>s.revision)&&progressBytes(JSON.stringify(progress))>PROGRESS_MAX_BYTES)activate=true;
 // An older build drops chapters it does not know from v2 and saves the rest; it cannot read or replace v3.
 if(needsLaterWorlds(progress))activate=true;
 const keys=progressStorageKeys(owner),compact=storage.getItem(keys.compact),legacy=storage.getItem(keys.legacy);
 // Never overwrite an unreadable original, even after a failed app boot.
 validateStored(storage,keys.legacy,legacy);validateStored(storage,keys.compact,compact);
 if(!activate&&!compact){const raw=encodeProgress(progress,2);storage.setItem(keys.legacy,raw);validated.get(storage)?.set(keys.legacy,raw);return;}
 const raw=encodeProgress(progress);verifyProgressText(raw,progress);
 storage.setItem(keys.pending,raw);confirmStored(storage,keys.pending,raw);
 if(!storage.getItem(keys.backup)&&legacy){storage.setItem(keys.backup,legacy);if(storage.getItem(keys.backup)!==legacy)throw new ProgressFormatError('Kayıt yedeği doğrulanamadı.');}
 // Atomic authoritative replacement is last; v2 and its exact backup stay intact.
 try{storage.setItem(keys.compact,raw);confirmStored(storage,keys.compact,raw);}catch(error){if(compact)storage.setItem(keys.compact,compact);else storage.removeItem?.(keys.compact);throw error;}
 validated.get(storage)?.set(keys.compact,raw);storage.removeItem?.(keys.pending);
}
