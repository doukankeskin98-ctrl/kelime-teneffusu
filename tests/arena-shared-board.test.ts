import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixtures.ts';
import {GameError,type RoomView} from '../lib/game/server.ts';

type Lobby=Awaited<ReturnType<typeof lobby>>;
async function lobby(n:number){
 const s=fixture(),users=Array.from({length:n},(_,i)=>'shared-'+i),first=(await s.game.enter(users[0]!,'friend',undefined,true))!;
 for(const u of users.slice(1))await s.game.enter(u,'friend',first.code);
 const room=s.room(first.id);room.roundKind='words';s.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(room),first.id);
 return {...s,users,id:first.id};
}
/** `capable[i]` false = an older client that never asks for the shared board. */
async function start(s:Lobby,capable:boolean[]=s.users.map(()=>true),round=1){
 for(const [i,u] of s.users.entries())await s.game.ready(u,s.id,round,capable[i]);
 const view=await s.game.start(s.users[0]!,s.id,round);s.advance(4000);return view;
}
async function duel(){
 const s=await lobby(2),r=s.room(s.id);delete r.mode;delete r.roundKind;r.kind='quick';
 s.sqlite.prepare("UPDATE rooms SET kind='quick',data=? WHERE id=?").run(JSON.stringify(r),s.id);return s;
}
/** The message names the owner exactly as the room shows them. */
const taken=(s:Lobby,owner:string)=>(e:unknown)=>e instanceof GameError&&e.code==='ARENA_WORD_TAKEN'&&e.message===`Bu kelimeyi ${s.room(s.id).players.find(x=>x.id===owner)!.name} kaptı.`;

describe('Arena shared board: first to draw a word owns it',()=>{
 it('two to four capable players share one board; the owner and seat reach every device',async()=>{
  for(const n of [2,3,4]){
   const s=await lobby(n);const started=await start(s);assert.equal(started.shared,true,`${n} players`);
   const p=s.puzzle(s.id).placements[0]!;
   const mine=await s.game.claim(s.users[1]!,s.id,p.a,p.b,1);
   assert.deepEqual(mine.claims?.map(c=>[c.id,c.by,c.seat]),[[p.id,s.users[1],1]]);
   await assert.rejects(()=>s.game.claim(s.users[0]!,s.id,p.a,p.b,1),taken(s,s.users[1]!));
   await assert.rejects(()=>s.game.claim(s.users[0]!,s.id,p.b,p.a,1),taken(s,s.users[1]!),'reverse drawing is the same word');
   const other=(await s.game.state(s.users[0]!,s.id))!;
   assert.equal(other.you.strokes.length,0);assert.equal(other.claims?.length,1);assert.equal(other.claims?.[0]?.by,s.users[1]);
   assert.deepEqual(other.players?.map(x=>x.seat).sort(),[...Array(n).keys()]);
  }
 });
 it('exactly one of two simultaneous claims for the same word commits',async()=>{
  const s=await lobby(3);await start(s);const p=s.puzzle(s.id).placements[2]!;
  const results=await Promise.allSettled(s.users.map(u=>s.game.claim(u,s.id,p.a,p.b,1)));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert(results.filter(r=>r.status==='rejected').every(r=>(r as PromiseRejectedResult).reason?.code==='ARENA_WORD_TAKEN'));
  const room=s.room(s.id);assert.equal(room.players.reduce((n,x)=>n+x.strokes.length,0),1);
  assert.equal(room.players.filter(x=>x.score>0).length,1,'only the owner scores');
 });
 it('ends when every word is claimed and the top score wins (a tie at the top is a draw)',async()=>{
  const s=await lobby(3);await start(s);const places=s.puzzle(s.id).placements;let last:RoomView|undefined;
  for(const [i,p] of places.entries())last=await s.game.claim(s.users[i===0?0:1]!,s.id,p.a,p.b,1);
  assert.equal(last!.phase,'finished');assert.equal(last!.reason,'Tüm kelimeler kapıldı');
  const room=s.room(s.id),top=[...room.players].sort((a,b)=>b.score-a.score);
  assert.equal(last!.winner,top[0]!.score>top[1]!.score?top[0]!.id:null);
  assert.equal(last!.players?.find(x=>x.id===s.users[2])?.count,0);
 });
 it('keeps separate boards with an older client, or with five or more players',async()=>{
  const mixed=await lobby(3);const v=await start(mixed,[true,false,true]);assert.equal(v.shared,undefined);assert.equal(v.claims,undefined);
  const p=mixed.puzzle(mixed.id).placements[0]!;for(const u of mixed.users)await mixed.game.claim(u,mixed.id,p.a,p.b,1);
  assert(mixed.room(mixed.id).players.every(x=>x.strokes.length===1),'everyone may find the same word');
  const five=await lobby(5);assert.equal((await start(five)).shared,undefined);
 });
 it('applies to a ranked duel and is decided again every round',async()=>{
  const s=await duel();for(const u of s.users)await s.game.ready(u,s.id,1,true);s.advance(4000);
  assert.equal((await s.game.state(s.users[0]!,s.id))!.shared,true);
  const p=s.puzzle(s.id).placements[0]!;await s.game.claim(s.users[0]!,s.id,p.a,p.b,1);
  await assert.rejects(()=>s.game.claim(s.users[1]!,s.id,p.a,p.b,1),taken(s,s.users[0]!));
  s.advance(120000);await s.game.state(s.users[0]!,s.id);
  for(const u of s.users)await s.game.rematch(u,s.id,1);
  const lobbyView=(await s.game.state(s.users[0]!,s.id))!;assert.equal(lobbyView.round,2);assert.equal(lobbyView.shared,undefined);
  await s.game.ready(s.users[0]!,s.id,2,true);const second=await s.game.ready(s.users[1]!,s.id,2,false);
  assert.equal(second.phase,'active');assert.equal(second.shared,undefined,'an older client in round 2 turns it off');
 });
 it('a room created with separate boards never shares, even with 2–4 capable players',async()=>{
  const s=fixture(),users=['own-0','own-1','own-2'];
  const first=(await s.game.enter(users[0]!,'friend',undefined,true,'words','separate'))!;
  assert.equal(first.boardMode,'separate');assert.equal(s.room(first.id).board,'separate');
  const joined=(await s.game.enter(users[1]!,'friend',first.code))!;assert.equal(joined.boardMode,'separate','the host decides; joining by code keeps it');
  await s.game.enter(users[2]!,'friend',first.code);
  for(const u of users)await s.game.ready(u,first.id,1,true);
  const started=await s.game.start(users[0]!,first.id,1);s.advance(4000);assert.equal(started.shared,undefined);assert.equal(started.claims,undefined);
  const p=s.puzzle(first.id).placements[0]!;for(const u of users)await s.game.claim(u,first.id,p.a,p.b,1);
  assert(s.room(first.id).players.every(x=>x.strokes.length===1),'everyone may find the same word');
 });
 it('a default room reports the shared board, and rooms saved before the choice stay shared',async()=>{
  const s=await lobby(2);const view=(await s.game.state(s.users[0]!,s.id))!;assert.equal(view.boardMode,'shared');assert.equal(s.room(s.id).board,undefined);
  assert.equal((await start(s)).shared,true);
 });
 it('quick match keeps shared and separate players apart; older clients join the shared pool',async()=>{
  const s=fixture();
  const sep=(await s.game.enter('q-sep','quick',undefined,true,'words','separate'))!;
  const shr=(await s.game.enter('q-shr','quick',undefined,true,'words','shared'))!;
  assert.notEqual(sep.id,shr.id,'different choices never meet');
  const old=(await s.game.enter('q-old','quick',undefined,true,'words'))!;assert.equal(old.id,shr.id,'no choice sent = shared pool');
  const sep2=(await s.game.enter('q-sep2','quick',undefined,true,'words','separate'))!;assert.equal(sep2.id,sep.id);
  assert.equal(sep2.boardMode,'separate');assert.equal(old.boardMode,'shared');
 });
 it('reveals a riddle answer once anyone claims it',async()=>{
  const s=await lobby(2);await start(s);const room=s.room(s.id),word=s.puzzle(s.id).placements[0]!;
  const text=s.puzzle(s.id).targets.find(t=>t.id===word.id)!.text;room.roundKind='clue';room.clues={[text]:'Gizli tanım'};
  s.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(room),s.id);
  const hidden=(await s.game.state(s.users[1]!,s.id))!.board!.targets.find(t=>t.id===word.id)!;assert.equal(hidden.label,'Gizli tanım');
  await s.game.claim(s.users[0]!,s.id,word.a,word.b,1);
  const shown=(await s.game.state(s.users[1]!,s.id))!.board!.targets.find(t=>t.id===word.id)!;assert.notEqual(shown.label,'Gizli tanım');
 });
 it('lobby seats preview the match seat, so a seat shows its ink color before the start (18 Dec 2026)',async()=>{
  const s=await lobby(3);
  const before=(await s.game.state(s.users[2]!,s.id))!;
  const seats=new Map(before.players!.map(x=>[x.id,x.seat]));
  assert.deepEqual(s.users.map(u=>seats.get(u)),[0,1,2],'join order is the seat order in the lobby');
  await s.game.leave(s.users[1]!,s.id,1);
  const after=(await s.game.state(s.users[0]!,s.id))!;
  assert.deepEqual(after.players!.filter(x=>!x.left).map(x=>[x.id,x.seat]).sort(),[[s.users[0],0],[s.users[2],1]].sort(),'a leaver frees the seat and the rest close up');
  assert.equal(after.players!.find(x=>x.left)?.seat,undefined,'a player who left has no seat');
  const started=await start({...s,users:[s.users[0]!,s.users[2]!]});
  assert.equal(started.shared,true);
  const p=s.puzzle(s.id).placements[0]!;const claimed=await s.game.claim(s.users[2]!,s.id,p.a,p.b,1);
  assert.equal(claimed.claims?.[0]?.seat,after.players!.find(x=>x.id===s.users[2])!.seat,'the match ink is the lobby seat');
 });
 it('lobby seats stay off for separate boards, duels and five or more players',async()=>{
  const sep=fixture(),first=(await sep.game.enter('ls-0','friend',undefined,true,'words','separate'))!;await sep.game.enter('ls-1','friend',first.code);
  assert((await sep.game.state('ls-0',first.id))!.players!.every(x=>x.seat===undefined),'separate');
  const d=await duel();assert((await d.game.state(d.users[0]!,d.id))!.players!.every(x=>x.seat===undefined),'duel');
  const five=await lobby(5);assert((await five.game.state(five.users[0]!,five.id))!.players!.every(x=>x.seat===undefined),'five');
 });
 it('lobby seats are withdrawn when a ready player runs a client without the shared board',async()=>{
  const s=await lobby(3),look=async()=>(await s.game.state(s.users[0]!,s.id))!.players!;
  assert((await look()).every(x=>x.seat!==undefined),'all seated before anyone readies');
  await s.game.ready(s.users[1]!,s.id,1,true);
  assert((await look()).every(x=>x.seat!==undefined),'a shared-capable ready keeps the seats');
  await s.game.ready(s.users[2]!,s.id,1,false);
  assert((await look()).every(x=>x.seat===undefined),'an older client readied: separate boards, no ink color promised');
 });
});
