import type {RoomView} from './server.ts';
import type {RoomCard} from '../platform/phone.ts';
import {SHARED_BOARD_MAX} from './arena-lobby.ts';

/** What the Lock Screen shows of a private room. Quick matches are over before one looks at the phone again. */
export function phoneRoom(room:RoomView|null,since:number,offset=0):RoomCard|null{
 if(!room||room.kind!=='friend'||!['waiting','ready','active'].includes(room.phase))return null;
 const you=room.you.id,people=(room.players??[{...room.you,left:false}]).filter(p=>!p.left).map(p=>({name:p.name,ready:p.ready,you:p.id===you})).sort((a,b)=>Number(b.you)-Number(a.you));
 const active=room.phase==='active';
 return {id:room.id,code:room.code,phase:room.phase as RoomCard['phase'],seats:people.slice(0,12),open:active?0:Math.max(0,SHARED_BOARD_MAX-people.length),since,
  // The server's clock and the phone's own can differ; the Lock Screen counts with the phone's. The
  // difference is measured again with every message, so whole seconds keep the card from being redrawn each time.
  ...(active&&room.ends!==null?{ends:Math.round((room.ends-offset)/1000)*1000}:{})};
}
