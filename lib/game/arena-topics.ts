import {AUTHORED_JOURNEY,isAuthoredOnly} from './authored-journey.ts';
import {MAIN_JOURNEY} from './main-journey.ts';

/** Chapter topics of the newer worlds, for Arena rounds: the title and the words, never the board.
 * Words are three to eight letters so any set fits the smaller duel board. */
export interface ArenaTopic {id:string;title:string;themeId:string;words:readonly string[]}
export const ARENA_TOPICS:readonly ArenaTopic[]=MAIN_JOURNEY.filter(x=>isAuthoredOnly(x.chapter.id)).map(({chapter})=>{
 const level=AUTHORED_JOURNEY[chapter.id]!;
 return {id:chapter.id,title:level.band,themeId:chapter.themeId,words:level.placements.map(p=>p[0]).filter(w=>{const n=[...w].length;return n>=3&&n<=8;})};
}).filter(topic=>topic.words.length>=7);
