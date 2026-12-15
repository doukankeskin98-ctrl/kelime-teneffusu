/** Web stays silent; the native shell registers optional, non-blocking feedback. */
export type HapticCue='selection'|'menu'|'word'|'landing'|'complete';
/** What was found, so the native ripple matches the on-screen letter wave. Presentation only. */
export interface HapticDetail {letters?:number;accent?:boolean}
export type HapticsAdapter=((cue:HapticCue,detail?:HapticDetail)=>void|Promise<void>)&{stopSelection?:()=>void};
let adapter:HapticsAdapter|null=null;
export function stopHapticSelection(){try{adapter?.stopSelection?.();}catch{/* Optional cleanup never blocks play. */}}
export function setHapticsAdapter(next:HapticsAdapter|null){stopHapticSelection();adapter=next;}
export function hapticsAvailable(){return adapter!==null;}
export function playHaptic(cue:HapticCue,enabled:boolean,detail?:HapticDetail){
 if(!enabled||!adapter)return;
 try{void Promise.resolve(detail?adapter(cue,detail):adapter(cue)).catch(()=>{});}catch{/* Optional feedback never blocks play. */}
}
