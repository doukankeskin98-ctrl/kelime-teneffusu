import type {AuthoredLevel} from '../game/authored-journey-data.ts';
import type {WordCardText} from '../game/word-cards.ts';

/** The worlds of a trial language. They keep the ids of the Turkish worlds they mirror, so scenes, stickers,
 * the map and the special boards are the same; the words are chosen in that language, never translated. */
export interface PilotDetail {/** Six album pieces, in the order of the painted ones. */pieces:readonly string[];notes:readonly string[];bonus:string}
/** One frozen board of the side games: rows of letters and where each word lies. */
export interface ModeBoard {grid:readonly string[];placements:readonly (readonly [string,number,number,number,number])[]}
/** The side games of a language: the practice board, free play, the five stories and the clue hunt. */
export interface PilotModes {
 tutorial:ModeBoard;
 themes:readonly {id:string;title:string;subtitle:string;words:readonly string[];boards:readonly ModeBoard[]}[];
 stories:readonly {id:string;title:string;tagline:string;ending:string;keepsake:string;steps:readonly {word:string;clue:string;reveal:string}[];board:ModeBoard}[];
 riddles:readonly {themeId:string;title:string;items:readonly (readonly [string,string])[];boards:readonly ModeBoard[]}[];
}
export interface Pilot {
 worlds:readonly {number:number;id:string;title:string}[];levels:Readonly<Record<string,AuthoredLevel>>;
 details:Readonly<Record<string,PilotDetail>>;/** Loose letters for the bonus round. */alphabet:string;
 /** What may never be read on a board of this language, in any direction. */blocked:readonly string[];
 /** Word notebook, by world and word. Only the phone carries them. */cards?:Readonly<Record<string,Readonly<Record<string,WordCardText>>>>;
 /** Practice board, free play, stories and clue hunt. */modes?:PilotModes;
}
/** The web game is Turkish only. The phone build puts `pilot-worlds.ts` in this place. */
export const PILOT:Pilot|null=null as Pilot|null;
