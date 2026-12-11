/** Existing numeric groups retain their color. Bonus paths use the stable target order. */
export function strokeColor(id:string,index?:number){
 const group=Number(id.split('.')[0]);
 const fallback=index!==undefined&&index>=0?index:Array.from(id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
 return `var(--word-${Math.abs(Number.isFinite(group)?group:fallback)%8})`;
}

/** Arena shared board: one color per seat, the same on every device. Mid-tone like the word
 * colors so the black letters keep their contrast (6.5:1 or more on each). */
export const SEAT_COLORS=['#a385ff','#ffa23d','#33c6b3','#ff78ad'] as const;
export const seatColor=(seat:number)=>SEAT_COLORS[seat%SEAT_COLORS.length]!;
/** When present, words are inked by their owner instead of by word, and only the player's own
 * words fly to the list (no landing haptic for an opponent's word). Plain data, passed as props. */
export interface WordInk {color:(id:string)=>string|undefined;mine:(id:string)=>boolean}
export const inkColor=(ink:WordInk|undefined,id:string,index?:number)=>ink?.color(id)??strokeColor(id,index);
