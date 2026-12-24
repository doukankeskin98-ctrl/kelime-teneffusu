/** Small notes that belong to a player but not to the saved progress: medals picked up and postcard dates.
 * Two players on one phone each keep their own. */
const KEYS=['kt-madalya-v1','kt-kartpostal-v1','kt-kavanoz-v1','kt-karsilama-v1'] as const;
let owner='';
export const collectionKey=(key:typeof KEYS[number],id=owner)=>id?key+':'+id:key;
/** `adopt`: this device's own progress moves into the profile, so its notes move with it. A profile that
 * already has notes keeps them. */
export function setCollectionOwner(next:string,adopt=false,storage:()=>Pick<Storage,'getItem'|'setItem'|'removeItem'>=()=>localStorage){
 if(next===owner)return;
 const from=owner;owner=next;
 if(!adopt)return;
 try{
  const store=storage();
  for(const key of KEYS){
   const old=store.getItem(collectionKey(key,from)),to=collectionKey(key,next);
   if(old===null)continue;
   if(store.getItem(to)===null)store.setItem(to,old);
   store.removeItem(collectionKey(key,from));
  }
 }catch{/* Without storage there are no notes to move. */}
}
export function forgetCollections(id:string,storage:Pick<Storage,'removeItem'>){for(const key of KEYS)storage.removeItem(collectionKey(key,id));}
