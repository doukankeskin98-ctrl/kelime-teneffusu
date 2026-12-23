import {collectionKey} from './collection-owner.ts';
import {LOCALE} from '../i18n/language.ts';
import {worldPlace} from './world-places.ts';
/** A finished world becomes a dated postcard. The date is only written on the card: it is kept on
 * this device, is never part of the saved progress, and a card without one simply says "TAMAM". */
type Dates=Record<string,string>;
const DAY=/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export function parsePostcards(raw:string|null):Dates{
 try{const v:unknown=JSON.parse(raw??'{}');if(!v||typeof v!=='object'||Array.isArray(v))return {};
  return Object.fromEntries(Object.entries(v).filter(([id,day])=>/^[a-z0-9-]{1,40}$/.test(id)&&typeof day==='string'&&DAY.test(day)));
 }catch{return {};}
}
export function readPostcards():Dates{try{return parsePostcards(localStorage.getItem(collectionKey('kt-kartpostal-v1')));}catch{return {};}}
/** The first finish is the one that counts: playing the world again never re-dates the card. */
export function datePostcard(worldId:string,day:string):string{
 const all=readPostcards();
 if(all[worldId])return all[worldId]!;
 try{localStorage.setItem(collectionKey('kt-kartpostal-v1'),JSON.stringify({...all,[worldId]:day}));}catch{/* private mode: the card is still shown with today's date */}
 return day;
}
/** Two balanced lines at most: "Amsterdam'da" / "Bahar". */
export function postcardLines(title:string,always=false):string[]{
 const words=title.split(' ');if(words.length<2||!always&&title.length<=11)return [title];
 let best=[title],score=Infinity;
 for(let i=1;i<words.length;i++){const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')],gap=Math.max(...pair.map(l=>l.length));if(gap<score){score=gap;best=pair;}}
 return best;
}
/** The name on the postmark: the place, or the whole title of a world that is not a real place. */
export const postmarkName=(worldId:string,title:string)=>(worldPlace(worldId)?.name??title).toLocaleUpperCase(LOCALE);
export const postmarkDay=(day?:string)=>day&&DAY.test(day)?`${Number(day.slice(8))}.${day.slice(5,7)}.${day.slice(2,4)}`:'TAMAM';
