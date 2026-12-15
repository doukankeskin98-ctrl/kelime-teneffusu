import type {HapticsAdapter,HapticCue,HapticDetail} from '../game/haptics.ts';

export interface NativeHapticDriver {
 menu?:()=>Promise<void>;
 landing?:()=>Promise<void>;
 selectionStart:()=>Promise<void>;
 selectionChanged:()=>Promise<void>;
 selectionEnd:()=>Promise<void>;
 /** letters: ripple length (same rhythm as the letter wave); accent: long or hidden word crackle. */
 word:(options?:{level:number;letters?:number;accent?:boolean})=>Promise<void>;
 complete:(options?:{letters?:number})=>Promise<void>;
}
type Selection={busy:boolean;closed:boolean;ending:boolean;last:number};
/** Words found close together escalate the reward: 0 = Güm-güm, 1 and 2 add a spark. */
export const WORD_STREAK_MS=4000;

/** One live native selection, no pulse queue. Late preparation cannot replay input. */
export function nativeHaptics(driver:NativeHapticDriver,active:()=>boolean,now:()=>number=()=>performance.now()):HapticsAdapter {
 let selection:Selection|null=null,menuBusy=false,lastMenu=-Infinity,landingBusy=false,lastLanding=-Infinity,lastWord=-Infinity,streak=0;
 const end=async(s:Selection)=>{
  if(s.ending)return;s.ending=true;
  try{await driver.selectionEnd();}catch{/* Haptics may be unavailable. */}
  finally{if(selection===s)selection=null;}
 };
 const stop=()=>{const s=selection;if(!s)return;s.closed=true;if(!s.busy)void end(s);};
 const tick=async(s:Selection,start:boolean)=>{
  s.busy=true;
  try{
   if(start)await driver.selectionStart();
   if(s.closed||!active()){s.closed=true;return;}
   s.last=now();
   await driver.selectionChanged();
  }catch{s.closed=true;}
  finally{s.busy=false;if(s.closed)void end(s);}
 };
 const play=(cue:HapticCue,detail?:HapticDetail)=>{
  if(!active()){stop();return;}
  // A previous word can land while the next drag is active. Never end that drag.
  if(cue==='landing'){
   const at=now();if(landingBusy||at-lastLanding<80||!driver.landing)return;lastLanding=at;landingBusy=true;
   try{void driver.landing().catch(()=>{}).finally(()=>{landingBusy=false;});}catch{landingBusy=false;}return;
  }
  if(cue==='menu'){
   const at=now();if(menuBusy||at-lastMenu<65||!driver.menu)return;lastMenu=at;menuBusy=true;
   try{void driver.menu().catch(()=>{}).finally(()=>{menuBusy=false;});}catch{menuBusy=false;}return;
  }
  if(cue!=='selection'){
   stop();
   const at=now();
   if(cue==='word'){streak=at-lastWord<=WORD_STREAK_MS?streak+1:0;lastWord=at;}else{streak=0;lastWord=-Infinity;}
   const level=Math.min(2,streak);
   const letters=Number.isFinite(detail?.letters)?Math.max(0,Math.min(13,Math.floor(detail!.letters!))):0;
   try{void (cue==='word'?driver.word({level,...(letters?{letters}:{}),...(detail?.accent?{accent:true}:{})}):letters?driver.complete({letters}):driver.complete()).catch(()=>{});}catch{/* Feedback never owns game state. */}
   return;
  }
  const at=now();
  if(selection&&(selection.closed||selection.busy||at-selection.last<50))return;
  const start=!selection;
  const s=selection??={busy:false,closed:false,ending:false,last:at};s.last=at;
  void tick(s,start);
 };
 return Object.assign(play,{stopSelection:stop});
}
