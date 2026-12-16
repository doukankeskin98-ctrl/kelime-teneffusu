import type {Cell} from './engine.ts';

/** Presentation only: nothing here grants a word, points, stars or rewards.
 * One rhythm drives both the letter wave on screen and the native haptic ripple,
 * so what the player sees and what they feel land on the same beat. */

export {LONG_WORD,wordAccent,type WordAccent} from './engine.ts';
/** The wave spends about 280 ms on a word, never faster than 40 ms or slower than 70 ms per letter. */
export const WAVE_STEP_MIN_MS=40,WAVE_STEP_MAX_MS=70,WAVE_SPAN_MS=280;
/** Each letter pops for this long; the ink settles (and the haptic thunk lands) right after the last pop starts. */
export const LETTER_POP_MS=300,THUNK_AFTER_WAVE_MS=50;
/** Final-word ripple across the rest of the board. It starts with the word and every letter has
 * settled by CHAPTER_FADE_MS, when the chapter's own letter fade begins (interactions.css). */
export const BOARD_WAVE_CELL_MS=30,BOARD_WAVE_MAX_DELAY_MS=180,BOARD_WAVE_POP_MS=240,CHAPTER_FADE_MS=420;
export const MAX_SPARKS=18;
const letterCount=(letters:number)=>Number.isFinite(letters)?Math.max(0,Math.min(13,Math.floor(letters))):0;

/** Same formula on the native side (GameHapticsPlugin.waveStep). */
export function waveStep(letters:number){
 const n=letterCount(letters);
 if(n<2)return 0;
 return Math.min(WAVE_STEP_MAX_MS,Math.max(WAVE_STEP_MIN_MS,Math.round(WAVE_SPAN_MS/n)));
}

/** When the ink pulses: the moment the haptic "güm" lands. */
export function thunkAt(letters:number){
 const n=letterCount(letters);
 return n<2?0:(n-1)*waveStep(n)+THUNK_AFTER_WAVE_MS;
}

/** A short lift and settle; scale only, so it never fights the board's own opacity fades. */
export const letterPopFrames=[
 {transform:'translateY(0) scale(1)',offset:0},
 {transform:'translateY(-7%) scale(1.22)',offset:.42,easing:'cubic-bezier(.3,.7,.4,1)'},
 {transform:'translateY(0) scale(.96)',offset:.74},
 {transform:'translateY(0) scale(1)',offset:1},
];
export const boardPopFrames=[
 {transform:'scale(1)',offset:0},
 {transform:'scale(1.12)',offset:.4},
 {transform:'scale(1)',offset:1},
];

/** Final word: the rest of the board answers in a ring spreading from the word's middle. */
export function boardWaveDelay(cell:Cell,center:readonly [number,number]){
 const distance=Math.hypot(cell[0]-center[0],cell[1]-center[1]);
 return Math.min(BOARD_WAVE_MAX_DELAY_MS,Math.round(distance*BOARD_WAVE_CELL_MS));
}

/** A small, deterministic spread of diamond sparks above a word (no Math.random: replays look the same). */
export function sparkPlan(letters:number,seed:string){
 const n=letterCount(letters);if(!n)return [];
 const perLetter=Math.max(1,Math.min(3,Math.floor(MAX_SPARKS/n)));
 let h=0;for(const c of seed)h=(h*31+c.charCodeAt(0))>>>0;
 const next=()=>{h=(h*1103515245+12345)>>>0;return (h>>>8)/0xffffff;};
 const sparks:{letter:number;angle:number;distance:number;duration:number;gold:boolean}[]=[];
 for(let letter=0;letter<n;letter++)for(let k=0;k<perLetter&&sparks.length<MAX_SPARKS;k++){
  sparks.push({letter,angle:-150+next()*120,distance:22+Math.round(next()*22),duration:520+Math.round(next()*160),gold:k%2===0});
 }
 return sparks;
}

/** Stars fly from the word into the word counter: at most five, launched on the thunk one after another. */
export const STAR_MAX=5,STAR_STAGGER_MS=70,STAR_FLIGHT_MS=640;
export const starCount=(letters:number)=>Math.min(STAR_MAX,letterCount(letters));
/** Which letters launch a star: spread evenly from the first letter to the last. */
export function starLetters(letters:number){
 const n=letterCount(letters),k=starCount(n);
 if(k<=1)return k?[0]:[];
 return Array.from({length:k},(_,i)=>Math.round(i*(n-1)/(k-1)));
}
/** When the last star has landed in the counter (ms from the word's confirmation). */
export const starsLandAt=(letters:number)=>{const k=starCount(letters);return k?thunkAt(letters)+(k-1)*STAR_STAGGER_MS+STAR_FLIGHT_MS:0;};
