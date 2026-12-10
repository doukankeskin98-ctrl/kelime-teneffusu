import {istanbulDay} from './engine.ts';

/**
 * Monthly reward calendar. A day earns a stamp when a chapter is finished that day.
 * Chests open at 5, 10, 15 and 20 stamped days of the same Istanbul month, so a missed
 * day never breaks anything. Chests hold extra hints, usable once a chapter's three
 * hints are spent, so stars are never affected.
 * Every field merges by union: two devices can never lose a stamp, a chest or a spent hint.
 * A spent hint names the chest slot it used (`2026-12:15#2`), so old months are trimmed together
 * with their spends and the balance stays exact however long someone plays.
 */
export interface RewardCalendar {days:string[];opened:string[];spent:string[]}
export const CALENDAR_CHESTS=[{at:5,hints:1},{at:10,hints:1},{at:15,hints:2},{at:20,hints:3}] as const;
const KEEP_DAYS=120,KEEP_CHEST_MONTHS=24;

function calendarDay(value:unknown):value is string {
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const n=Date.parse(value+'T12:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value&&value>='2026-01-01'&&value<'2100-01-01';
}
export const monthKey=(day:string)=>day.slice(0,7);
const chestAt=(at:number)=>CALENDAR_CHESTS.find(c=>c.at===at);
function chestId(value:unknown):value is string {
 if(typeof value!=='string')return false;
 const m=/^(\d{4}-\d{2}):(\d{1,2})$/.exec(value);return !!m&&calendarDay(m[1]+'-01')&&!!chestAt(Number(m[2]));
}
/** A spend slot: `<chest id>#<n>`, n from 1 to the chest's hint count. */
function slotOf(value:unknown):{chest:string;n:number}|undefined {
 if(typeof value!=='string')return;
 const m=/^(\d{4}-\d{2}:\d{1,2})#(\d)$/.exec(value);if(!m||!chestId(m[1]))return;
 const n=Number(m[2]),hints=chestAt(Number(m[1].split(':')[1]))!.hints;return n>=1&&n<=hints?{chest:m[1],n}:undefined;
}
const chestOrder=(a:string,b:string)=>a.slice(0,7)===b.slice(0,7)?Number(a.slice(8))-Number(b.slice(8)):a<b?-1:1;

export function cleanCalendar(raw:unknown):RewardCalendar|undefined {
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
 const data=raw as Partial<RewardCalendar>;
 const days=[...new Set(Array.isArray(data.days)?data.days.filter(calendarDay):[])].sort().slice(-KEEP_DAYS);
 const allOpened=[...new Set(Array.isArray(data.opened)?data.opened.filter(chestId):[])].sort(chestOrder);
 const keptMonths=new Set([...new Set(allOpened.map(id=>id.slice(0,7)))].slice(-KEEP_CHEST_MONTHS));
 const opened=allOpened.filter(id=>keptMonths.has(id.slice(0,7))),openSet=new Set(opened);
 // A spend whose chest was trimmed or never opened is dropped with it.
 const spent=[...new Set(Array.isArray(data.spent)?data.spent.filter(id=>{const slot=slotOf(id);return !!slot&&openSet.has(slot.chest);}):[])].sort();
 if(!days.length&&!opened.length&&!spent.length)return;
 return {days,opened,spent};
}
export function mergeCalendar(a:RewardCalendar|undefined,b:RewardCalendar|undefined):RewardCalendar|undefined {
 if(!a&&!b)return;
 return cleanCalendar({days:[...(a?.days??[]),...(b?.days??[])],opened:[...(a?.opened??[]),...(b?.opened??[])],spent:[...(a?.spent??[]),...(b?.spent??[])]});
}
/** Only a real chapter completion calls this, never a restored save. */
export function recordPlayDay(current:RewardCalendar|undefined,day=istanbulDay()):RewardCalendar|undefined {
 if(!calendarDay(day)||current?.days.includes(day))return current;
 return cleanCalendar({days:[...(current?.days??[]),day],opened:current?.opened??[],spent:current?.spent??[]});
}
export function stampedDays(calendar:RewardCalendar|undefined,month:string):string[] {
 return (calendar?.days??[]).filter(day=>monthKey(day)===month);
}
export interface ChestView {id:string;at:number;hints:number;opened:boolean;ready:boolean}
export function monthChests(calendar:RewardCalendar|undefined,month:string):ChestView[] {
 const count=stampedDays(calendar,month).length;
 return CALENDAR_CHESTS.map(({at,hints})=>{const id=`${month}:${at}`,opened=!!calendar?.opened.includes(id);return {id,at,hints,opened,ready:!opened&&count>=at};});
}
export function readyChests(calendar:RewardCalendar|undefined,day=istanbulDay()):ChestView[] {
 return monthChests(calendar,monthKey(day)).filter(c=>c.ready);
}
/** Opens a chest only when this month's stamps reach it. Returns the same object when nothing changes. */
export function openChest(current:RewardCalendar|undefined,id:string,day=istanbulDay()):RewardCalendar|undefined {
 const chest=readyChests(current,day).find(c=>c.id===id);if(!chest||!current)return current;
 return cleanCalendar({...current,opened:[...current.opened,id]});
}
function freeSlots(calendar:RewardCalendar|undefined):string[] {
 if(!calendar)return [];
 const spent=new Set(calendar.spent);
 return calendar.opened.flatMap(id=>Array.from({length:chestAt(Number(id.split(':')[1]))?.hints??0},(_,i)=>`${id}#${i+1}`)).filter(slot=>!spent.has(slot));
}
export function giftHints(calendar:RewardCalendar|undefined):number {
 return freeSlots(calendar).length;
}
/** Uses the oldest free slot. Two offline devices using the same slot merge into one spend. */
export function spendGiftHint(current:RewardCalendar|undefined):RewardCalendar|undefined {
 const slot=freeSlots(current)[0];if(!current||!slot)return current;
 return cleanCalendar({...current,spent:[...current.spent,slot]});
}

/** Home and Oyunlar badges: this month's stamps and chests waiting to be opened. */
export function rewardStatus(progress:{calendar?:RewardCalendar},day=istanbulDay()){
 const month=monthKey(day),stamps=stampedDays(progress.calendar,month).length,chests=monthChests(progress.calendar,month);
 return {stamps,ready:chests.filter(c=>c.ready).length,stampedToday:!!progress.calendar?.days.includes(day)};
}
