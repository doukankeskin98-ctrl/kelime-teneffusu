/** Game Center can move this phone from its guest profile to the player's own one. The language that is open then takes
 * its journey along; this note lets every other language do the same when it is opened next. */
const KEY='kt-adopted-profiles-v1',LIMIT=20;
type Store=Pick<Storage,'getItem'|'setItem'>;
function read(storage:Store):[string,string][]{
 try{const value=JSON.parse(storage.getItem(KEY)??'[]') as unknown;return Array.isArray(value)?value.filter((p):p is [string,string]=>Array.isArray(p)&&p.length===2&&p.every(id=>typeof id==='string'&&id.length>0&&id.length<=256)):[];}catch{return [];}
}
export function rememberAdopted(from:string,to:string,storage:Store=localStorage):void{
 if(!from||!to||from===to)return;
 try{storage.setItem(KEY,JSON.stringify([...read(storage).filter(p=>p[0]!==from),[from,to]].slice(-LIMIT)));}catch{/* The cloud copy of that language still has its journey. */}
}
/** True when `from` became `to`, directly or by way of another profile. */
export function wasAdopted(from:string,to:string,storage:Store=localStorage):boolean{
 const notes=new Map(read(storage));
 for(let at=from,i=0;i<LIMIT;i++){const next=notes.get(at);if(!next)return false;if(next===to)return true;at=next;}
 return false;
}
