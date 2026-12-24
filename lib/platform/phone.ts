import type {Letter} from '@/lib/game/today';
import {LANGUAGE,type Language} from '../i18n/language.ts';

/** The phone outside the game: the Home Screen card and a private room on the Lock Screen (iOS only). */
export interface RoomSeat {name:string;ready:boolean;you:boolean}
export interface RoomCard {id:string;code:string;phase:'waiting'|'ready'|'active';seats:RoomSeat[];open:number;since:number;ends?:number}
export interface PhoneAdapter {
 today:(options:{card:string;language:Language})=>Promise<unknown>;clear:()=>Promise<unknown>;
 room:(options:RoomCard&{language:Language})=>Promise<unknown>;closeRoom:()=>Promise<unknown>;
 letters:(options:{letters:Letter[]})=>Promise<unknown>;
}
let adapter:PhoneAdapter|null=null,sent='',shownRoom='';
export function setPhoneAdapter(next:PhoneAdapter|null){adapter=next;sent='';shownRoom='';}
export const hasPhone=()=>adapter!==null;
/** Sends only what changed. The phone draws in the language the game is in. A phone without widgets never slows or breaks the game. */
export async function sharePhoneToday(card:object,letters:Letter[]):Promise<void>{
 const value=JSON.stringify([card,letters]);if(!adapter||value===sent)return;
 sent=value;const current=adapter;
 try{await Promise.all([current.today({card:JSON.stringify(card),language:LANGUAGE}),current.letters({letters})]);}catch{if(sent===value)sent='';}
}
export async function clearPhone():Promise<void>{sent='';shownRoom='';try{await Promise.all([adapter?.clear(),adapter?.letters({letters:[]})]);}catch{/* Older phones have nothing to clear. */}}
export async function showPhoneRoom(room:RoomCard|null):Promise<void>{
 const value=room?JSON.stringify(room):'';if(!adapter||value===shownRoom)return;
 shownRoom=value;try{await(room?adapter.room({...room,language:LANGUAGE}):adapter.closeRoom());}catch{if(shownRoom===value)shownRoom='';}
}
