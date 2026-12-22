/** Which stickers the player has already looked at, one bit for each piece. Presentation only: it
 * decides where the "YENİ" ribbon shows and is never part of the saved progress. */
export const ALBUM_SEEN_KEY='kt-album-seen-v1';
type Seen=Record<string,number>;
export function parseSeen(raw:string|null):Seen|null{
 if(!raw)return null;
 try{const v:unknown=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v))return null;
  return Object.fromEntries(Object.entries(v).filter(([,n])=>Number.isInteger(n)&&(n as number)>=0&&(n as number)<64)) as Seen;
 }catch{return null;}
}
export const earnedMask=(earned:readonly boolean[])=>earned.reduce((m,on,i)=>on?m|1<<i:m,0);
/** A player who had albums before this list existed has seen them all: no wall of ribbons. */
export const firstSeen=(albums:readonly {id:string;earned:readonly boolean[]}[]):Seen=>Object.fromEntries(albums.filter(a=>a.earned.some(Boolean)).map(a=>[a.id,earnedMask(a.earned)]));
export const freshPieces=(seen:Seen|null,id:string,earned:readonly boolean[]):boolean[]=>earned.map((on,i)=>on&&seen!==null&&!((seen[id]??0)&1<<i));
export function readSeen():Seen|null{try{return parseSeen(localStorage.getItem(ALBUM_SEEN_KEY));}catch{return null;}}
export function writeSeen(seen:Seen):void{try{localStorage.setItem(ALBUM_SEEN_KEY,JSON.stringify(seen));}catch{/* private mode: the ribbon simply shows again */}}
