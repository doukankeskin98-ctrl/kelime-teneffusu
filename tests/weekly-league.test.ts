import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixtures.ts';
import {LeagueService} from '../lib/game/league.ts';
import {ErasureService} from '../lib/auth/erasure.ts';
import {GameError} from '../lib/game/server.ts';
import {LEAGUE_GROUP,LEAGUE_OPENS_AT,LEAGUE_WEEK_MS,TOP_TIER,leaguePoints,leagueWeek,nearbyPlayers,promotedPlaces,timeLeft} from '../lib/game/league-rules.ts';

/** A smaller opening size than the real one keeps these stories readable; the rule is the same. */
const OPENS=10;
const MONDAY=Date.parse('2026-12-20T21:00:00Z');
type F=ReturnType<typeof fixture>;
const setup=(at=MONDAY+3600000)=>{const f=fixture(at);return {...f,league:new LeagueService(f.db,f.clock,OPENS)};};
const player=async(f:F,id:string)=>{await f.game.profile(id);f.sqlite.prepare('UPDATE players SET nickname=? WHERE id=?').run(id,id);};
let receipt=0;
const score=async(f:F,id:string,points:number,at=f.clock())=>{await player(f,id);f.sqlite.prepare('INSERT INTO league_points(match_id,user_id,points,created) VALUES(?,?,?,?)').run('m'+receipt++,id,points,at);};
const tierOf=(f:F,id:string,week:number)=>(f.sqlite.prepare('SELECT tier FROM league_seats WHERE user_id=? AND week=?').get(id,week) as {tier:number}|undefined)?.tier;

describe('weekly league rules',()=>{
 it('a week runs from Monday to Monday in Istanbul',()=>{
  assert.equal(leagueWeek(MONDAY),MONDAY);assert.equal(leagueWeek(MONDAY-1),MONDAY-LEAGUE_WEEK_MS);assert.equal(leagueWeek(MONDAY+LEAGUE_WEEK_MS-1),MONDAY);
 });
 it('counts a duel in full, a quick group by half, and never a private room or somebody who left',()=>{
  assert.equal(leaguePoints({kind:'quick'},640),640);assert.equal(leaguePoints({kind:'quick',mode:'group'},645),323);
  assert.equal(leaguePoints({kind:'friend',mode:'group'},900),0);assert.equal(leaguePoints({kind:'friend'},900),0);assert.equal(leaguePoints({kind:'quick'},640,true),0);
 });
 it('promotes three at most, half of a small group, and nobody from the top',()=>{
  assert.deepEqual([1,2,3,5,6,30].map(n=>promotedPlaces(n,0)),[0,1,1,2,3,3]);assert.equal(promotedPlaces(30,TOP_TIER),0);assert(LEAGUE_OPENS_AT>=LEAGUE_GROUP,'one full group before any badge is promised');
 });
 it('shows the row ahead, you and the row behind, whole rows at both ends',()=>{
  const list=Array.from({length:6},(_,i)=>({name:'p'+i,points:60-i,rank:i+1,you:false})),at=(i:number)=>nearbyPlayers(list.map((p,k)=>({...p,you:k===i}))).map(p=>p.rank);
  assert.deepEqual(at(0),[1,2,3]);assert.deepEqual(at(3),[3,4,5]);assert.deepEqual(at(5),[4,5,6]);assert.deepEqual(nearbyPlayers(list).map(p=>p.rank),[1,2,3]);assert.deepEqual(nearbyPlayers([]),[]);
 });
 it('says the time left as people do',()=>{
  assert.equal(timeLeft(2*86400000+6*3600000),'2 gün 6 saat');assert.equal(timeLeft(5*3600000),'5 saat');assert.equal(timeLeft(1),'1 dakika');assert.equal(timeLeft(86400000),'1 gün');
 });
});
describe('weekly league on the server',()=>{
 it('real finished matches write one receipt each, a private room none, and the finished view says what was added',async()=>{
  const f=setup();const first=(await f.game.enter('ada','quick',undefined,true))!;await f.game.enter('bora','quick',undefined,true);
  await f.game.ready('ada',first.id,1,true);await f.game.ready('bora',first.id,1,true);f.advance(5000);
  let view;for(const p of f.puzzle(first.id).placements)view=await f.game.claim('ada',first.id,p.a,p.b,1);
  assert.equal(view!.phase,'finished');assert.equal(view!.weekly,Math.round(view!.you.score/2));
  await f.game.state('bora',first.id);await f.game.state('ada',first.id);
  assert.deepEqual(f.sqlite.prepare('SELECT user_id,points FROM league_points').all().map(r=>({...r})),[{user_id:'ada',points:view!.weekly}]);
  const g=setup(),room=(await g.game.enter('ada','friend',undefined,true))!;await g.game.enter('bora','friend',room.code);
  await g.game.ready('ada',room.id,1,true);await g.game.ready('bora',room.id,1,true);await g.game.start('ada',room.id,1);g.advance(4000);
  let end;for(const p of g.puzzle(room.id).placements)end=await g.game.claim('ada',room.id,p.a,p.b,1);
  assert.equal(end!.phase,'finished');assert.equal(end!.weekly,undefined);assert.equal((g.sqlite.prepare('SELECT COUNT(*) AS n FROM league_points').get() as {n:number}).n,0);
 });
 it('stays one plain list until enough players race in a week, then opens for good',async()=>{
  const f=setup();for(let i=0;i<OPENS-1;i++)await score(f,'o'+i,100+i);
  const before=await f.league.view('o0');assert.equal(before.open,false);assert.equal(before.promotes,0);assert.equal(before.active,9);assert.equal(before.opensAt,OPENS);assert.deepEqual(before.me,{rank:9,points:100});assert.equal(before.players.length,9);
  assert.equal((f.sqlite.prepare('SELECT COUNT(*) AS n FROM league_seats').get() as {n:number}).n,0);
  await score(f,'son',50);const after=await f.league.view('o0');assert.equal(after.open,true);assert.equal(after.tier,0);assert.equal(after.promotes,3);assert.equal(after.players.length,10);
  f.advance(LEAGUE_WEEK_MS);const next=await f.league.view('yeni');assert.equal(next.open,true,'a quiet Monday does not close the league again');assert.equal(next.me,null);assert.deepEqual(next.players,[]);
 });
 it('moves exactly the first three up, keeps everybody else, and tells each player what happened',async()=>{
  const f=setup();for(let i=0;i<12;i++)await score(f,'o'+i,1000-i*10);await f.league.view('o0');
  f.advance(LEAGUE_WEEK_MS);for(let i=0;i<12;i++)await score(f,'o'+i,10);
  const winner=await f.league.view('o2'),fourth=await f.league.view('o3'),week=leagueWeek(f.clock());
  assert.equal(winner.tier,1);assert.deepEqual(winner.last,{week:week-LEAGUE_WEEK_MS,tier:0,rank:3,promoted:true});assert.equal(winner.players.length,3);
  assert.equal(fourth.tier,0);assert.deepEqual(fourth.last,{week:week-LEAGUE_WEEK_MS,tier:0,rank:4,promoted:false});assert.equal(fourth.players.length,9);
  for(let i=0;i<12;i++)assert.equal(tierOf(f,'o'+i,week),i<3?1:0);
 });
 it('keeps a league through a missed week and never climbs past the top',async()=>{
  const f=setup();for(let i=0;i<10;i++)await score(f,'o'+i,100-i);await f.league.view('o0');
  f.advance(3*LEAGUE_WEEK_MS);await score(f,'o0',5);const back=await f.league.view('o0');assert.equal(back.tier,1);assert.equal(back.last,null,'old news is not announced');
  const g=setup();for(let i=0;i<10;i++)await score(g,'o'+i,100-i);await g.league.view('o0');g.sqlite.prepare('UPDATE league_seats SET tier=?').run(TOP_TIER);
  g.advance(LEAGUE_WEEK_MS);await score(g,'o0',5);const top=await g.league.view('o0');assert.equal(top.tier,TOP_TIER);assert.equal(top.promotes,0);assert.equal(top.last!.promoted,false);
 });
 it('somebody who took a seat but scored nothing is never promoted',async()=>{
  const f=setup();for(let i=0;i<10;i++)await score(f,'o'+i,100-i);await f.league.view('o0');f.sqlite.prepare("DELETE FROM league_points WHERE user_id<>'o0'").run();
  f.advance(LEAGUE_WEEK_MS);await score(f,'o1',5);assert.equal((await f.league.view('o1')).tier,0);
 });
 it('fills groups of thirty and seats simultaneous lookers once',async()=>{
  const f=setup();for(let i=0;i<LEAGUE_GROUP+5;i++)await score(f,'o'+String(i).padStart(2,'0'),500-i,f.clock()+i);
  await Promise.all([f.league.view('o00'),f.league.view('o34'),f.league.view('o10')]);
  const sizes=f.sqlite.prepare('SELECT bracket,COUNT(*) AS n FROM league_seats GROUP BY bracket ORDER BY bracket').all().map(r=>({...r}));
  assert.deepEqual(sizes,[{bracket:0,n:30},{bracket:1,n:5}]);assert.deepEqual((await f.league.view('o34')).me,{rank:5,points:466});
 });
 it('a tie goes to whoever got there first; last week never leaks into this one',async()=>{
  const f=setup();for(let i=0;i<9;i++)await score(f,'o'+i,1);await score(f,'gec',300,f.clock()+5000);await score(f,'erken',300,f.clock()+1000);await score(f,'dun',9999,MONDAY-1);
  const view=await f.league.view('gec');assert.deepEqual(view.players.slice(0,2).map(p=>p.name),['erken','gec']);assert.equal(view.players.some(p=>p.name==='dun'),false);
 });
 it('hides a moderated name and somebody the viewer has blocked, and erasing a profile leaves no league trace',async()=>{
  const f=setup();for(let i=0;i<10;i++)await score(f,'o'+i,100-i);
  f.sqlite.prepare('INSERT INTO player_restrictions(user_id,name_locked,created) VALUES(?,1,0)').run('o3');f.sqlite.prepare('INSERT INTO player_blocks(user_id,blocked_id,created) VALUES(?,?,0)').run('o0','o4');
  const mine=await f.league.view('o0'),other=await f.league.view('o1');assert.deepEqual(mine.players.slice(3,5).map(p=>p.name),['Oyuncu','Oyuncu']);assert.deepEqual(other.players.slice(3,5).map(p=>p.name),['Oyuncu','o4']);
  await new ErasureService(f.db,f.clock).erase('o2',null,'a'.repeat(64));
  for(const table of ['league_points','league_seats'])assert.equal((f.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id='o2'`).get() as {n:number}).n,0);
  assert.throws(()=>f.sqlite.prepare("INSERT INTO league_points(match_id,user_id,points,created) VALUES('x','o2',1,1)").run(),/PLAYER_ERASED/);
  assert.equal((await f.league.view('o1')).players.length,9);
 });
});
describe('match reactions',()=>{
 it('everybody sees the face for a few seconds; a second one sent at once is dropped; it never touches the score',async()=>{
  const f=setup(),room=(await f.game.enter('ada','friend',undefined,true))!;await f.game.enter('bora','friend',room.code);
  await assert.rejects(()=>f.game.react('ada',room.id,0,1),(e:unknown)=>e instanceof GameError&&e.status===409);
  await f.game.ready('ada',room.id,1,true);await f.game.ready('bora',room.id,1,true);await f.game.start('ada',room.id,1);f.advance(4000);
  await f.game.react('ada',room.id,2,1);const seen=(await f.game.state('bora',room.id))!.players!.find(p=>p.id==='ada')!;assert.equal(seen.react?.kind,2);assert.equal(seen.score,0);
  f.advance(500);await f.game.react('ada',room.id,3,1);assert.equal((await f.game.state('bora',room.id))!.players!.find(p=>p.id==='ada')!.react?.kind,2);
  f.advance(1600);await f.game.react('ada',room.id,3,1);assert.equal((await f.game.state('bora',room.id))!.players!.find(p=>p.id==='ada')!.react?.kind,3);
  f.advance(8000);assert.equal((await f.game.state('bora',room.id))!.players!.find(p=>p.id==='ada')!.react,undefined);
  for(const bad of [4,-1,1.5,'0',null])await assert.rejects(()=>f.game.react('ada',room.id,bad,1),GameError);
  await assert.rejects(()=>f.game.react('ada',room.id,0,2),(e:unknown)=>e instanceof GameError&&e.code==='ARENA_ROUND_CHANGED');
 });
 it('counts the players who stand in a quick lobby now, not private rooms or people who are long gone',async()=>{
  const f=setup();assert.equal(await f.game.waitingPlayers(),0);await f.game.enter('ada','friend',undefined,true);assert.equal(await f.game.waitingPlayers(),0);
  await f.game.enter('bora','quick',undefined,true);assert.equal(await f.game.waitingPlayers(),1);f.advance(16000);assert.equal(await f.game.waitingPlayers(),0);
 });
});
