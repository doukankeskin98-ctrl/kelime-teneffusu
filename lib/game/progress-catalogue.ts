import type {Progress,SavedLevel} from './progress.ts';
import {MAIN_JOURNEY_ORDER} from './main-journey.ts';
import {LEGACY_REVISION_TWO_IDS,isAuthoredOnly} from './authored-journey.ts';
import {AUTHORED_WORLDS} from './authored-worlds-data.ts';
const firstPilotIds=new Set([...MAIN_JOURNEY_ORDER.slice(0,18),...LEGACY_REVISION_TWO_IDS]);
export function needsFullCatalogue(progress:Progress){
 const unsupported=(key:string,save:SavedLevel)=>save.revision===3||save.revision===2&&!firstPilotIds.has(key.slice(6));
 return Object.entries(progress.saves).some(([key,save])=>unsupported(key,save))||Object.entries(progress.revisionSaves??{}).some(([key,versions])=>Object.values(versions).some(save=>unsupported(key,save)));
}
/** Worlds from 53 on are unknown to 0.9.x readers, which reject the whole save. The server
 * must refuse those readers instead, and a new client must not write to an older server. */
export function needsLaterWorlds(progress:Pick<Progress,'saves'|'revisionSaves'>){
 return [...Object.keys(progress.saves),...Object.keys(progress.revisionSaves??{})].some(key=>key.startsWith('route:')&&isAuthoredOnly(key.slice(6)));
}
/** Every batch of worlds is new to the builds before it, so both sides say how far they reach.
 * 0.9.x says nothing (52 worlds). 0.10.0 only says worlds=1, which has always meant 59. */
export const LAST_WORLD=AUTHORED_WORLDS.at(-1)!.number;
export function worldReach(worlds:boolean,lastWorld?:unknown):number{
 const last=typeof lastWorld==='string'&&/^\d{1,4}$/.test(lastWorld)?Number(lastWorld):lastWorld;
 return Number.isInteger(last)&&(last as number)>=52&&(last as number)<=9999?last as number:worlds?59:52;
}
const WORLD_NUMBER=new Map(AUTHORED_WORLDS.map(w=>[w.id,w.number]));
/** The furthest world with a saved chapter; 52 while only the first catalogue is used. */
export function furthestWorld(progress:Pick<Progress,'saves'|'revisionSaves'>){
 let last=52;
 for(const key of [...Object.keys(progress.saves),...Object.keys(progress.revisionSaves??{})])if(key.startsWith('route:'))last=Math.max(last,WORLD_NUMBER.get(key.slice(6).replace(/-\d+$/,''))??0);
 return last;
}
