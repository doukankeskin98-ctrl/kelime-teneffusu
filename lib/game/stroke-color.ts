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
/** A seat's color together with its pattern; the pattern only exists while "Desenli çizgiler" is on. */
export const seatStyle=(seat:number)=>({'--seat':seatColor(seat),'--seat-pattern':`var(--pat-${seat%SEAT_COLORS.length})`});
/** The same eight patterns for words and seats, so an owner looks alike on the board and in the score. */
export function inkPattern(color:string){
 const word=/--word-(\d)/.exec(color);
 return word?Number(word[1]):Math.max(0,(SEAT_COLORS as readonly string[]).indexOf(color));
}
/** When present, words are inked by their owner instead of by word, and only the player's own
 * words fly to the list (no landing haptic for an opponent's word). Plain data, passed as props. */
export interface WordInk {color:(id:string)=>string|undefined;mine:(id:string)=>boolean}
export const inkColor=(ink:WordInk|undefined,id:string,index?:number)=>ink?.color(id)??strokeColor(id,index);
