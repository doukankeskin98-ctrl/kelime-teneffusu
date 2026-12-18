import type {ArenaParticipant} from './server.ts';
import {seatColor,SEAT_COLORS} from './stroke-color.ts';
/** Same limit as the server's SHARED_BOARD_MAX: one ink color per seat. Kept here so the
 * client does not import the server module. */
export const SHARED_BOARD_MAX=SEAT_COLORS.length;
export type SeatSlot={player:ArenaParticipant;color?:string}|{player:null;color?:string};
/** Seats in match order. A shared-board group whose players all have a server seat shows its four
 * seats, empty ones in the color they would get; a duel shows two; any other room shows its players
 * in at least four seats. Without server seats (older server) nothing is colored, so the lobby
 * never promises an ink color the match will not use. */
export function lobbySeats(members:ArenaParticipant[],{group,shared}:{group:boolean;shared:boolean}):SeatSlot[]{
 const seated=[...members].sort((a,b)=>(a.seat??99)-(b.seat??99));
 const colored=shared&&members.length<=SHARED_BOARD_MAX&&members.every(p=>p.seat!==undefined&&p.seat<SHARED_BOARD_MAX);
 const total=!group?2:colored?SHARED_BOARD_MAX:Math.max(members.length,SHARED_BOARD_MAX);
 const taken=new Set(seated.flatMap(p=>p.seat===undefined?[]:[p.seat]));
 const free=colored?SEAT_COLORS.map((_,i)=>i).filter(i=>!taken.has(i)):[];
 const slots:SeatSlot[]=seated.map(p=>({player:p,color:colored&&p.seat!==undefined?seatColor(p.seat):undefined}));
 for(let i=0;slots.length<total;i++)slots.push({player:null,color:colored&&free[i]!==undefined?seatColor(free[i]!):undefined});
 return slots;
}

