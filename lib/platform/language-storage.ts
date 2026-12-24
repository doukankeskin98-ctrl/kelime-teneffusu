import type {DurableStore} from '../game/progress-durable.ts';
import {LANGUAGE,LANGUAGE_KEY,TRIAL,type Language} from '../i18n/language.ts';

/** Every language but Turkish keeps its own saves: the same chapter has other words there, and the Turkish
 * journey must never see them. These few keys belong to the phone, not to a journey. */
export const SHARED_KEYS:ReadonlySet<string>=new Set([LANGUAGE_KEY,'kt-sound-level-v1','kt-comfort-v1','kt-language-asked-v1','kt-adopted-profiles-v1','kt-account-erasure-v1']);
export const languagePrefix=(language:Language)=>language==='tr'?'':`dil-${language}:`;
export type PlainStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'clear'>&{readonly length:number};
export function languageStorage(real:PlainStorage,language:Language):PlainStorage{
 const prefix=languagePrefix(language);if(!prefix)return real;
 const name=(key:string)=>SHARED_KEYS.has(key)?key:prefix+key;
 const own=()=>Array.from({length:real.length},(_,i)=>real.key(i)).flatMap(key=>key?.startsWith(prefix)?[key.slice(prefix.length)]:[]);
 return {getItem:key=>real.getItem(name(String(key))),setItem:(key,value)=>real.setItem(name(String(key)),value),removeItem:key=>real.removeItem(name(String(key))),
  key:index=>own()[index]??null,clear:()=>{for(const key of own())real.removeItem(prefix+key);},get length(){return own().length;}};
}
/** The second copy. The phone's store only takes `active-owner` and keys that start with `progress:`. */
export function languageStore(real:DurableStore,language:Language=LANGUAGE):DurableStore{
 const prefix=languagePrefix(language);if(!prefix)return real;
 const own=`progress:${prefix}`,out=<T,>(rows:Record<string,T>)=>Object.fromEntries(Object.entries(rows).map(([key,value])=>[own+key,value]));
 return {read:async keys=>{const rows=await real.read(keys.map(key=>own+key));return Object.fromEntries(keys.map(key=>[key,rows[own+key]??null]));},change:(expected,values)=>real.change(out(expected),out(values))};
}
const plain:Partial<Record<'localStorage'|'sessionStorage',PlainStorage>>={};
/** The storage of the phone as one language sees it, whichever language the game itself is in. */
export const storageOf=(kind:'localStorage'|'sessionStorage',language:Language):PlainStorage=>languageStorage(plain[kind]??window[kind],language);
/** Runs before any screen is loaded. If the browser refuses, the game goes back to Turkish instead of mixing two journeys. */
export function separateSaves(target:Window&typeof globalThis=window):boolean{
 if(!TRIAL)return true;
 try{
  for(const kind of ['localStorage','sessionStorage'] as const){
   const own=languageStorage(plain[kind]=target[kind],LANGUAGE);
   Object.defineProperty(target,kind,{configurable:true,get:()=>own});
   if(target[kind]!==own as unknown as Storage)throw new Error('storage');
  }
  return true;
 }catch{return false;}
}
/** The choice takes effect with a fresh start; the caller makes sure the open journey is written first. */
export function chooseLanguage(language:Language,storage:Pick<Storage,'setItem'|'removeItem'|'getItem'>=localStorage):boolean{
 try{if(language==='tr')storage.removeItem(LANGUAGE_KEY);else storage.setItem(LANGUAGE_KEY,language);return (storage.getItem(LANGUAGE_KEY)??'tr')===language;}catch{return false;}
}
/** The first-launch question is asked once, and never to someone who has already chosen a language in Settings. */
const ASKED='kt-language-asked-v1';
export function languageAsked(storage:Pick<Storage,'getItem'>=localStorage):boolean{try{return storage.getItem(ASKED)!==null;}catch{return true;}}
export function rememberLanguageAsked(storage:Pick<Storage,'setItem'>=localStorage):void{try{storage.setItem(ASKED,'1');}catch{/* Asked again next time at worst. */}}
