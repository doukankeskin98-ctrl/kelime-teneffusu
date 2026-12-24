import type {AuthoredLevel} from '../game/authored-journey-data.ts';
import type {WordCardText} from '../game/word-cards.ts';

/** The worlds of a trial language. They keep the ids of the Turkish worlds they mirror, so scenes, stickers,
 * the map and the special boards are the same; the words are chosen in that language, never translated. */
export interface PilotDetail {/** Six album pieces, in the order of the painted ones. */pieces:readonly string[];notes:readonly string[];bonus:string}
export interface Pilot {
 worlds:readonly {number:number;id:string;title:string}[];levels:Readonly<Record<string,AuthoredLevel>>;
 details:Readonly<Record<string,PilotDetail>>;/** Loose letters for the bonus round. */alphabet:string;
 /** What may never be read on a board of this language, in any direction. */blocked:readonly string[];
 /** Word notebook, by world and word. Only the phone carries them. */cards?:Readonly<Record<string,Readonly<Record<string,WordCardText>>>>;
}
/** The web game is Turkish only. The phone build puts `pilot-worlds.ts` in this place. */
export const PILOT:Pilot|null=null as Pilot|null;
