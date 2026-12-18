import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {lobbySeats,SHARED_BOARD_MAX} from '../lib/game/arena-lobby.ts';
import {SEAT_COLORS} from '../lib/game/stroke-color.ts';
import {SHARED_BOARD_MAX as SERVER_MAX,type ArenaParticipant} from '../lib/game/server.ts';

const p=(id:string,seat?:number):ArenaParticipant=>({id,name:id,ready:false,count:0,score:0,online:true,rematch:false,left:false,rank:1,...(seat===undefined?{}:{seat})});
const view=(slots:ReturnType<typeof lobbySeats>)=>slots.map(s=>[s.player?.id??null,s.color??null]);

describe('Arena lobby seats',()=>{
 it('uses the server limit',()=>assert.equal(SHARED_BOARD_MAX,SERVER_MAX));
 it('shared group: four seats in seat order; open seats keep the colors still free',()=>{
  assert.deepEqual(view(lobbySeats([p('b',2),p('a',0)],{group:true,shared:true})),
   [['a',SEAT_COLORS[0]],['b',SEAT_COLORS[2]],[null,SEAT_COLORS[1]],[null,SEAT_COLORS[3]]]);
 });
 it('never colors anything when a seat is missing (older server) or out of range',()=>{
  for(const members of [[p('a',0),p('b')],[p('a'),p('b')],[p('a',0),p('b',7)]]){
   const slots=lobbySeats(members,{group:true,shared:true});
   assert.equal(slots.length,4);assert(slots.every(s=>s.color===undefined),JSON.stringify(view(slots)));
  }
 });
 it('duel shows two seats; separate boards and crowded rooms are uncolored',()=>{
  assert.deepEqual(view(lobbySeats([p('a')],{group:false,shared:false})),[['a',null],[null,null]]);
  assert.equal(lobbySeats([p('a',0),p('b',1)],{group:true,shared:false}).every(s=>s.color===undefined),true);
  const crowd=Array.from({length:6},(_,i)=>p('x'+i,i));
  const slots=lobbySeats(crowd,{group:true,shared:true});
  assert.equal(slots.length,6,'no trailing open seat past four players');assert(slots.every(s=>s.player&&s.color===undefined));
 });
 it('every player appears exactly once whatever the input order',()=>{
  for(let n=0;n<=12;n++){const members=Array.from({length:n},(_,i)=>p('m'+i,n<=4?(i*3)%Math.max(n,1):undefined));
   for(const shared of [true,false])for(const group of [true,false]){if(!group&&n>2)continue;
    const ids=lobbySeats(members,{group,shared}).flatMap(s=>s.player?[s.player.id]:[]);
    assert.deepEqual([...ids].sort(),members.map(m=>m.id).sort(),`${n} ${shared} ${group}`);}}
 });
});
