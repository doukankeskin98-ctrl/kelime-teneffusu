import {collectionKey} from './collection-owner.ts';
/** Which medals the player has picked up. Only the "TOPLA" button depends on it: it is kept on this
 * device and is never part of the saved progress. */
type Claims=Record<string,number>;
export function parseClaims(raw:string|null):Claims{
 try{const v:unknown=JSON.parse(raw??'{}');if(!v||typeof v!=='object'||Array.isArray(v))return {};
  return Object.fromEntries(Object.entries(v).filter(([id,n])=>/^[a-z]{2,12}$/.test(id)&&Number.isInteger(n)&&(n as number)>=0&&(n as number)<=3)) as Claims;
 }catch{return {};}
}
export const readyDeltas=(tier:number,claimed=0)=>Math.max(0,tier-claimed);
export function readClaims():Claims{try{return parseClaims(localStorage.getItem(collectionKey('kt-madalya-v1')));}catch{return {};}}
export function writeClaims(claims:Claims):void{try{localStorage.setItem(collectionKey('kt-madalya-v1'),JSON.stringify(claims));}catch{/* private mode: the medal simply waits again */}}

/** The bird on the passport photo, chosen by the player. */
export const PASSPORT_BIRDS=['wave','fly','cheer','spyglass','sleep'] as const;
export type PassportBird=typeof PASSPORT_BIRDS[number];
const BIRD_KEY='kt-pasaport-kus-v1';
export function readBird():PassportBird{try{const v=localStorage.getItem(BIRD_KEY);return PASSPORT_BIRDS.find(b=>b===v)??'wave';}catch{return 'wave';}}
export function writeBird(bird:PassportBird):void{try{localStorage.setItem(BIRD_KEY,bird);}catch{/* private mode */}}
