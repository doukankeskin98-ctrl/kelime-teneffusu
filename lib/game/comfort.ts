export const COMFORT_KEY='kt-comfort-v1';
/** `patterns` and `largeText` stay empty until the player touches them: the phone's own accessibility choice decides. */
export interface Comfort {leftHanded:boolean;reduceMotion:boolean;patterns?:boolean;largeText?:boolean}
export const DEFAULT_COMFORT:Comfort={leftHanded:false,reduceMotion:false};
export function parseComfort(raw:string|null):Comfort{
 try{
  const value=JSON.parse(raw??'null');
  return {leftHanded:value?.leftHanded===true,reduceMotion:value?.reduceMotion===true,
   ...(typeof value?.patterns==='boolean'?{patterns:value.patterns}:{}),...(typeof value?.largeText==='boolean'?{largeText:value.largeText}:{})};
 }catch{return {...DEFAULT_COMFORT};}
}
/** What the phone itself reports (iOS only): VoiceOver, "Differentiate Without Color", and how much bigger its text is. */
export interface PhoneComfort {reader:boolean;patterns:boolean;text:number}
export const NO_PHONE_COMFORT:PhoneComfort={reader:false,patterns:false,text:1};
export function parsePhoneComfort(value:unknown):PhoneComfort{
 const raw=(value??{}) as Partial<Record<keyof PhoneComfort,unknown>>,text=Number(raw.text);
 return {reader:raw.reader===true,patterns:raw.patterns===true,text:Number.isFinite(text)&&text>0?Math.min(4,text):1};
}
/** iOS's two largest ordinary steps begin at 1.12; below that the game's own sizes already match. */
export const LARGE_TEXT_FROM=1.12;
export const effectiveComfort=(own:Comfort,phone:PhoneComfort)=>({
 leftHanded:own.leftHanded,reduceMotion:own.reduceMotion,
 patterns:own.patterns??phone.patterns,largeText:own.largeText??phone.text>=LARGE_TEXT_FROM,
});
