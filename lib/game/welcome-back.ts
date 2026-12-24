import {collectionKey} from './collection-owner.ts';
import type {RewardCalendar} from './reward-calendar.ts';
/** Days without a finished chapter after which the swallow greets the player again. */
export const AWAY_DAYS=3;
/** How many days the player has been away, or 0 when there is nothing to greet: no play day yet, a short break, or a clock set back. */
export function daysAway(calendar:RewardCalendar|undefined,today:string):number{
 const last=calendar?.days.at(-1);if(!last)return 0;
 const days=Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(last+'T12:00:00Z'))/86_400_000);
 return days>=AWAY_DAYS?days:0;
}
/** One greeting for one break: the day the player had stopped is remembered, on this phone only. */
const KEY='kt-karsilama-v1';
export function greetedFor(last:string|undefined):boolean{try{return !!last&&localStorage.getItem(collectionKey(KEY))===last;}catch{return false;}}
export function rememberGreeting(last:string):void{try{localStorage.setItem(collectionKey(KEY),last);}catch{/* private mode: greeted again next time */}}
