import {AUTHORED_JOURNEY} from './authored-journey.ts';
import {WAVE_HIDDEN} from './difficulty-wave-data.ts';
import {expeditionForChapter} from './discovery.ts';
import {PILOT} from '../i18n/pilot.ts';

/** The journey rises and falls instead of climbing in one line: a world opens easily, a hard chapter is
 * followed by a breather, the finale is the peak, and later worlds peak higher. Only two things carry
 * the wave, and neither is saved: how many words show just their first letter, and which chapters are
 * announced as hard. Boards, answers, stars and saves are the published ones. */
export const hiddenWords=(id:string):readonly string[]=>(PILOT?undefined:WAVE_HIDDEN[id])??AUTHORED_JOURNEY[id]?.hiddenIds??[];

/** The closing chapter is kept apart from the list, so a twenty-chapter world lists nineteen. */
const TWENTY=19;
/** Places (from one) of the hard chapters in a twenty-chapter world; the nineteenth is the finale. */
const HARD_PLACES=new Set([8,13,15,16,18]);
export function chapterTier(id:string|undefined){
 const level=id?AUTHORED_JOURNEY[id]:undefined;if(!level)return undefined;
 const world=expeditionForChapter(id!);if(!world||world.chapterIds.length<TWENTY||level.tier==='final'||level.tier==='kutlama')return level.tier;
 return HARD_PLACES.has(world.chapterIds.indexOf(id!)+1)&&!level.clues?'zor':level.tier==='zor'?'orta':level.tier;
}
