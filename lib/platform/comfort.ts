import {useSyncExternalStore} from 'react';
import {NO_PHONE_COMFORT,parsePhoneComfort,type PhoneComfort} from '@/lib/game/comfort';
/** The phone's accessibility choices, kept live while the game is open. The web build never sets them. */
let now:PhoneComfort=NO_PHONE_COMFORT;
const listeners=new Set<()=>void>();
export function setPhoneComfort(value:unknown){
 const next=parsePhoneComfort(value);
 if(next.reader===now.reader&&next.patterns===now.patterns&&next.text===now.text)return;
 now=next;for(const listener of listeners)listener();
}
const subscribe=(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener);};};
const read=()=>now,none=()=>NO_PHONE_COMFORT;
export const usePhoneComfort=()=>useSyncExternalStore(subscribe,read,none);
