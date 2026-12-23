import {istanbulDay} from './engine.ts';
import {journeyGoal} from './achievement-view.ts';
import {EXPEDITIONS,expeditionTheme} from './discovery.ts';
import {mainJourneyState} from './main-journey.ts';
import {CALENDAR_CHESTS,monthKey,type RewardCalendar} from './reward-calendar.ts';
import {sceneFocus,sceneForRoute} from './scene.ts';
import type {Progress} from './progress.ts';

/** What the phone may show while the game is closed: the Home Screen widget and the swallow's letters.
 * Everything is read from the save the home screen itself uses, so the two can never disagree.
 * It holds no name, no account and no word of a puzzle. */
export interface TodayCard {
 v:1;world:string;scene:string;focus:number;number:number|null;
 /** The next sticker of this world and how many chapters away it is; null once all six are in the album. */
 piece:string|null;left:number;done:number;total:number;line:string;
 /** Stamped days (Istanbul) of this month and the last one: the widget turns the page at midnight by itself. */
 days:string[];opened:string[];/** The day counts that open a chest, so the widget never keeps its own copy of the rule. */chests:number[];
}
export interface Letter {/** Local wall-clock time, ms. */at:number;title:string;body:string}
export const LETTER_TITLE='Kırlangıçtan mektup',LETTER_HOUR=19;
/** At most three letters after the last visit, each further apart, then silence until the player is back. */
export const LETTER_GAPS=[0,2,6] as const;

const addDays=(day:string,n:number)=>new Date(Date.parse(day+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const monthStamps=(calendar:RewardCalendar|undefined,day:string)=>(calendar?.days??[]).filter(d=>monthKey(d)===monthKey(day)).length;

export function todayCard(progress:Progress,now=Date.now()):TodayCard{
 const current=mainJourneyState(progress).current,goal=journeyGoal(progress,current?.chapter.id);
 const world=goal?.state.expedition??EXPEDITIONS[current?0:EXPEDITIONS.length-1]!,scene=sceneForRoute(world.id,expeditionTheme(world));
 const day=istanbulDay(now),since=addDays(day.slice(0,8)+'01',-1).slice(0,8)+'01';
 const waiting=!!goal&&!goal.earned,left=waiting?Math.max(1,world.pieceSteps?goal.untilPiece:1):0;
 const total=goal?.state.total??world.chapterIds.length+1,done=goal?.state.completed??(current?0:total);
 return {v:1,world:world.title,scene,focus:sceneFocus(scene),number:current?.number??null,piece:waiting?goal.piece:null,left,done,total,
  line:waiting?`${goal.piece} için ${left} bölüm kaldı`:current?`${done}/${total} bölüm bitti`:'Bütün dünyaları gezdin',
  days:(progress.calendar?.days??[]).filter(d=>d>=since&&d<=day),opened:(progress.calendar?.opened??[]).filter(id=>id.slice(0,7)>=since.slice(0,7)),chests:CALENDAR_CHESTS.map(c=>c.at)};
}
/** One sentence that is true on the day it arrives. A chest or a sticker is named only when it really is that close. */
function sentence(progress:Progress,card:TodayCard,day:string,turn:number):string|null{
 const stamps=monthStamps(progress.calendar,day),opened=progress.calendar?.opened??[];
 const ready=CALENDAR_CHESTS.some(c=>stamps>=c.at&&!opened.includes(`${monthKey(day)}:${c.at}`)),chest=CALENDAR_CHESTS.some(c=>c.at===stamps+1);
 const sticker=card.piece&&(card.left===1?`${card.piece} seni bekliyor. Bir bölüm yeter.`:card.left<=3?`${card.piece} için ${card.left} bölüm kaldı.`:null);
 const chapter=card.number?`${card.world}: ${card.number}. bölüm hazır, kaldığın yerden devam edebilirsin.`:null;
 if(turn===0)return ready?'Yol sandığın açılmayı bekliyor.':chest?'Bugün bir bölüm bitirirsen yol sandığın açılır.':sticker||chapter;
 if(turn===1)return sticker||chapter;
 return card.number?`${card.world} yerinde duruyor. Uğramak istersen buradayım.`:null;
}
export function swallowLetters(progress:Progress,now=Date.now()):Letter[]{
 const card=todayCard(progress,now),today=istanbulDay(now),played=!!progress.calendar?.days.includes(today);
 const evening=(n:number)=>{const d=new Date(now);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,LETTER_HOUR).getTime();};
 // Tonight only when it is still well ahead and today has no stamp yet; never on top of a day already played.
 const first=!played&&evening(0)-now>=36e5?0:1,out:Letter[]=[];
 LETTER_GAPS.forEach((gap,turn)=>{const at=evening(first+gap),body=sentence(progress,card,istanbulDay(at),turn);if(body&&!out.some(l=>l.body===body))out.push({at,title:LETTER_TITLE,body});});
 return out;
}
