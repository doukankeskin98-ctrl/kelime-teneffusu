/** Where a fault happened, and nothing else: the screen the player was on and the spot in our own shipped code.
 * No message, no address, no typed text, no player: a message could carry any of those. */
export const ERROR_SCREENS=['acilis','ana','oyunlar','arena','gunluk','profil','ayarlar','bolum','ogretici','hikaye','serbest','mevsim','gunluk-tahta','gizli','ek-bolum','hizli-tur','bonus','arena-mac'] as const;
export type ErrorScreen=typeof ERROR_SCREENS[number];
const known:ReadonlySet<string>=new Set(ERROR_SCREENS);
const PLACE='[A-Za-z][A-Za-z0-9_.-]{0,59}:\\d{1,6}:\\d{1,7}';
const BUCKET=new RegExp(`^([a-z-]{3,12})\\|(\\?|${PLACE})$`);
export function readErrorBucket(bucket:string):{screen:ErrorScreen;place:string|null}|null{
 const found=BUCKET.exec(bucket);if(!found||!known.has(found[1]!))return null;
 return {screen:found[1] as ErrorScreen,place:found[2]==='?'?null:found[2]!};
}
/** The first line of a stack that is one of our files: "Solo-abc123.js:12:3456". Works for Safari and Chrome stacks. */
export function codePlace(error:unknown,at?:{file?:string|undefined;line?:number|undefined;column?:number|undefined}):string|null{
 const stack=error instanceof Error&&typeof error.stack==='string'?error.stack:'';
 const own=at?.file?`${at.file}:${at.line??0}:${at.column??0}`:'';
 for(const text of [stack,own]){
  const found=/\/([A-Za-z][A-Za-z0-9_.-]{0,59}\.(?:js|mjs|tsx?))(?:\?[^\s:)]*)?:(\d{1,6}):(\d{1,7})(?!\d)/.exec(text);
  if(found)return `${found[1]}:${found[2]}:${found[3]}`;
 }
 return null;
}
export const errorBucket=(screen:ErrorScreen,place:string|null)=>`${screen}|${place??'?'}`;
/** The browser's own notice that a size observer needs one more frame. Nothing broke. */
export const harmlessNotice=(message:unknown)=>typeof message==='string'&&message.startsWith('ResizeObserver loop');
