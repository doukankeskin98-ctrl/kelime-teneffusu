import {LOCALE,TRIAL} from '../i18n/language.ts';
import {discoveryState} from './discovery.ts';
import {MAIN_JOURNEY} from './main-journey.ts';
import {collectionStats,foundWordCount,type Progress} from './progress.ts';
import {worldPlace} from './world-places.ts';
import {readyDeltas} from './medal-claims.ts';

/** Six medals, each struck three times. Every number is read from the saves that already exist:
 * a medal can never be lost, bought or missed, and it gives nothing but itself. */
export interface MedalFamily {id:string;art:number;title:string;at:readonly [number,number,number];unit:(n:number)=>string}
/** The goals App Store Connect knows. Game Center always counts towards these, in every language, so its texts stay true. */
export const OFFICIAL_MEDALS:readonly MedalFamily[]=[
 {id:'kasif',art:1,title:'Kâşif',at:[3,25,60],unit:n=>`${n} dünya bitir`},
 {id:'yildiz',art:3,title:'Yıldız avcısı',at:[50,500,1500],unit:n=>`${n.toLocaleString(LOCALE)} yıldız topla`},
 {id:'defter',art:2,title:'Kelime defteri',at:[100,1000,4000],unit:n=>`${n.toLocaleString(LOCALE)} kelime bul`},
 {id:'uzak',art:5,title:'Uzak yolcu',at:[1,7,21],unit:n=>n===1?'Dünya turunda ilk şehrini bitir':`Dünya turunda ${n} yer bitir`},
 {id:'bilmece',art:4,title:'Bilmece ustası',at:[3,30,100],unit:n=>`${n} bilmece bölümü bitir`},
 {id:'hafta',art:6,title:'Yol arkadaşı',at:[1,5,20],unit:n=>`${n} haftanın kartpostalını kazan`},
];
/** A trial journey ends after ten worlds and 200 chapters. Its goals are set so that every medal can be struck. */
const TRIAL_GOALS:Readonly<Record<string,MedalFamily['at']>>={kasif:[3,6,10],yildiz:[50,250,500],defter:[100,750,1500],uzak:[1,4,8],bilmece:[3,10,20],hafta:[1,5,20]};
export const MEDALS:readonly MedalFamily[]=TRIAL?OFFICIAL_MEDALS.map(family=>({...family,at:TRIAL_GOALS[family.id]!})):OFFICIAL_MEDALS;
export interface MedalState {family:MedalFamily;value:number;/** 0–3 struck so far. */tier:number;/** Tiers struck but not yet picked up. */waiting:number;next:number|null}
const RIDDLES=MAIN_JOURNEY.filter(item=>item.chapter.clues).map(item=>'route:'+item.chapter.id);
export function medalValues(progress:Progress):Record<string,number>{
 const states=discoveryState(progress),stats=collectionStats(progress);
 return {kasif:states.filter(s=>s.complete).length,yildiz:stats.stars,defter:foundWordCount(progress),
  uzak:states.filter(s=>s.complete&&worldPlace(s.expedition.id)).length,
  bilmece:RIDDLES.filter(key=>progress.saves[key]?.complete).length,hafta:progress.weekly?.earned.length??0};
}
export function medalStates(progress:Progress,claimed:Readonly<Record<string,number>>={}):MedalState[]{
 const values=medalValues(progress);
 return MEDALS.map(family=>{const value=values[family.id]??0,tier=family.at.filter(at=>value>=at).length;
  return {family,value,tier,waiting:readyDeltas(tier,claimed[family.id]),next:family.at[tier]??null};});
}
export const medalTotal=(states:readonly MedalState[])=>states.reduce((sum,s)=>sum+s.tier,0);
