/** When a player looks stuck, the hint button lights up for a moment, then leaves them alone.
 * It never opens anything, spends a hint or touches the board. */
export const NUDGE_AFTER_MS=25_000,NUDGE_SHOW_MS=3_000,NUDGE_AGAIN_MS=22_000;
interface NudgeClock {set:(work:()=>void,ms:number)=>unknown;clear:(id:unknown)=>void}
const clock:NudgeClock={set:(work,ms)=>setTimeout(work,ms),clear:id=>clearTimeout(id as ReturnType<typeof setTimeout>)};
/** Starts waiting; the answer stops it and puts the light out. */
export function startNudge(show:(on:boolean)=>void,time:NudgeClock=clock){
 let id:unknown;
 const on=()=>{show(true);id=time.set(off,NUDGE_SHOW_MS);},off=()=>{show(false);id=time.set(on,NUDGE_AGAIN_MS);};
 id=time.set(on,NUDGE_AFTER_MS);
 return ()=>{time.clear(id);show(false);};
}
/** What the wait belongs to: a found word or a used hint starts it again, and with no hint left there is nothing to point at. */
export const nudgeKey=({quiet,hints,found}:{quiet:boolean;hints:number;found:number})=>quiet||hints<1?null:`${found}:${hints}`;
