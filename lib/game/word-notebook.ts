import {WORD_CARDS as TURKISH_CARDS} from './word-cards.ts';
import {PILOT} from '../i18n/pilot.ts';
import {EXPEDITIONS,expeditionForChapter} from './discovery.ts';
import {MAIN_JOURNEY} from './main-journey.ts';
import {AUTHORED_JOURNEY} from './authored-journey.ts';
import {chapterCredit} from './original-content.ts';
import {savedRevision} from './journey-revisions.ts';
import {progressBoard,type Progress} from './progress.ts';

/** The word notebook. Nothing here is saved: which cards are in it follows from the finished chapters. */
export interface WordCard{word:string;meaning:string;fact:string;worldId:string;/** Number of the chapter that brings it. */chapter:number;chapterId:string}
const WORD_CARDS=PILOT?PILOT.cards??{}:TURKISH_CARDS;
export const WORD_CARD_TOTAL=Object.values(WORD_CARDS).reduce((sum,cards)=>sum+Object.keys(cards).length,0);

let index:Map<string,WordCard[]>|undefined;
/** Every card at the first chapter of its world whose board has the word: the board a new game of it gets
 * today, read as a list. Laying the old puzzles out just to know their words froze the first result screen. */
function cards(){
 if(index)return index;
 index=new Map();const placed=new Set<string>();
 for(const {chapter,number} of MAIN_JOURNEY){
  const world=expeditionForChapter(chapter.id),own=world&&WORD_CARDS[world.id];if(!world||!own)continue;
  for(const label of AUTHORED_JOURNEY[chapter.id]?.placements.map(p=>p[0])??chapter.words){
   const text=own[label];if(!text||placed.has(world.id+label))continue;
   placed.add(world.id+label);
   index.set(world.id,[...(index.get(world.id)??[]),{word:label,meaning:text[0],fact:text[1],worldId:world.id,chapter:number,chapterId:chapter.id}]);
  }
 }
 return index;
}
export const worldCards=(worldId:string):readonly WordCard[]=>cards().get(worldId)??[];
/** The card a chapter brings when it is finished; most chapters bring none. */
export function chapterCard(chapterId:string):WordCard|undefined{
 const world=expeditionForChapter(chapterId);return world&&worldCards(world.id).find(card=>card.chapterId===chapterId);
}
/** A finished chapter gives its card even when it was finished on an older board without that word. */
export const cardFound=(saves:Progress['saves'],card:WordCard)=>!!chapterCredit({saves},card.chapterId)?.complete;

export interface NotebookPage{worldId:string;title:string;cards:readonly (WordCard&{found:boolean})[];found:number}
/** One page for every world the player has finished a chapter in. */
export function notebookPages(saves:Progress['saves']):NotebookPage[]{
 return EXPEDITIONS.flatMap(world=>{
  const page=worldCards(world.id).map(card=>({...card,found:cardFound(saves,card)})),found=page.filter(card=>card.found).length;
  const started=found>0||world.chapterIds.some(id=>chapterCredit({saves},id)?.complete);
  return started&&page.length?[{worldId:world.id,title:world.title,cards:page,found}]:[];
 });
}
/** All words found in one world, in the order they were found, without repeats. */
export function wordsOfWorld(saves:Progress['saves'],worldId:string):string[]{
 const words=new Set<string>();
 for(const {chapter} of MAIN_JOURNEY){
  if(expeditionForChapter(chapter.id)?.id!==worldId)continue;
  const save=chapterCredit({saves},chapter.id);if(!save?.strokes.length)continue;
  const key=saves['route:'+chapter.id]===save?'route:'+chapter.id:Object.keys(saves).find(k=>saves[k]===save);
  const board=key?progressBoard(key,savedRevision(save)):null;if(!board)continue;
  for(const stroke of save.strokes){
   const target=board.targets.find(t=>t.id===stroke.id);if(!target)continue;
   if(board.targets.filter(t=>t.group===target.group).every(t=>save.strokes.some(s=>s.id===t.id)))words.add(target.label);
  }
 }
 return [...words];
}

/** How many cards the player had seen when the notebook was last open. Kept on this device only. */
const SEEN_KEY='kt-defter-v1';
export function readSeenCards():number{try{const n=Number(localStorage.getItem(SEEN_KEY));return Number.isInteger(n)&&n>=0?n:0;}catch{return 0;}}
export function writeSeenCards(count:number):void{try{localStorage.setItem(SEEN_KEY,String(count));}catch{/* private mode: the badge simply stays */}}
