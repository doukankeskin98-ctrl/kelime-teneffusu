import {describe,it} from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './fixtures.ts';
import type {RoomView} from '../lib/game/server.ts';
import {ARENA_LANGUAGES,arenaBank,arenaLanguage,type ArenaLanguage} from '../lib/game/arena-languages.ts';
import {freshArenaPuzzle,hasFreshRiddles,topicArenaPuzzle,type WordHistory} from '../lib/game/arena-fresh.ts';
import {exactLine,match} from '../lib/game/engine.ts';
import {boardIssues} from '../lib/game/board-quality.ts';
const own=(words:readonly string[],language?:ArenaLanguage)=>{const known=new Set(arenaBank(language).library.map(e=>e.word));return words.every(w=>known.has(w));};
describe('Arena in five languages',()=>{
 it('an unknown or missing language is Turkish, so an older client keeps its rooms',()=>{for(const v of [undefined,null,'','tr','EN','xx',1])assert.equal(arenaLanguage(v),undefined);assert.equal(arenaLanguage('de'),'de');});
 for(const language of ARENA_LANGUAGES)it(`${language}: enough words, topics and riddles, and every board is clean, solvable and in its own letters`,()=>{
  const bank=arenaBank(language),letters=new Set(bank.rules.letters!);
  assert(bank.library.length>=1200);assert(bank.topics.length>=150);assert(bank.clues.length>=100);assert.equal(new Set(bank.clues.map(e=>e.riddleId)).size,bank.clues.length);
  assert(!bank.topics.some(t=>/riddle|rätsel|adivinanza|devinette/iu.test(t.title)));
  for(const e of bank.library){assert(e.word.length>=3&&e.word.length<=8,e.word);if(e.clue)assert(!e.clue.toLocaleUpperCase('en').split(/[^\p{L}]+/u).includes(e.word),`${e.word}: ${e.clue}`);}
  let topics=0,slowest=0;const met=new Map<string,number>();
  for(let ordinal=0;ordinal<60;ordinal++)for(const [group,clue] of [[true,false],[true,true],[false,false]] as const){
   const history:WordHistory[]=[...met].map(([word,uses])=>({word,uses,lastSeen:uses,recent:0})),options={safety:'wide-v1' as const,group,clue,language,history},at=performance.now();
   const topical=!clue&&ordinal%2===1?topicArenaPuzzle(ordinal,options):null,round:ReturnType<typeof freshArenaPuzzle>=topical??freshArenaPuzzle(ordinal,options);slowest=Math.max(slowest,performance.now()-at);
   if(topical)topics++;assert(round,`${language} ${ordinal} ${group} ${clue}`);if(!round)continue;
   assert.equal(round.board.size,group?9:8);assert.equal(round.board.targets.length,group?7:6);assert(own(round.words,language));
   assert.deepEqual(boardIssues(round.board,bank.rules),[]);
   for(const row of round.board.grid)for(const letter of row)assert(letters.has(letter),letter);
   for(const p of round.board.placements){assert.equal(match(round.board,p.a,p.b)?.id,p.id);assert.equal(exactLine(p.a,p.b,round.board.size)!.map(([r,c]):string=>round.board.grid[r]![c]!).join(''),p.text);}
   if(clue)assert(round.words.every(w=>round.clues?.[w]));
   for(const w of round.words)met.set(w,(met.get(w)??0)+1);
  }
  assert(topics>=50);assert(met.size>=500,'variety: '+met.size);assert(slowest<1500,'a round is laid out quickly: '+slowest);
 });
 it('quick lobbies and duels only ever meet players of the same language',async()=>{
  const f=fixture(),enter=(u:string,group:boolean,language?:ArenaLanguage):Promise<RoomView|null>=>f.game.enter(u,'quick',undefined,group,'words','shared',language);
  for(const group of [true,false]){
   const g=group?'g':'d',tr=(await enter(g+'tr1',group))!,en=(await enter(g+'en1',group,'en'))!,de=(await enter(g+'de1',group,'de'))!;
   assert.equal(new Set([tr.id,en.id,de.id]).size,3);assert.equal(tr.language,undefined);assert.equal(en.language,'en');
   const tr2=(await enter(g+'tr2',group))!,en2=(await enter(g+'en2',group,'en'))!;assert.equal(tr2.id,tr.id);assert.equal(en2.id,en.id);
   assert.equal((await f.game.state(g+'de1'))!.phase,'waiting','a lone player is never moved into another language');
  }
  assert.equal(await f.game.waitingPlayers(),2);assert.equal(await f.game.waitingPlayers('en'),2);assert.equal(await f.game.waitingPlayers('de'),1);assert.equal(await f.game.waitingPlayers('fr'),0);
  f.sqlite.close();
 });
 it('two lone lobbies of one language still find each other, those of two languages never do',async()=>{
  const f=fixture(),a=(await f.game.enter('a','quick',undefined,true,'words','shared','en'))!;const row=f.room(a.id);
  // A second lone room, as two simultaneous arrivals can leave behind.
  const make=(id:string,user:string,language?:string)=>{const room={...row,id,code:id.toUpperCase().padEnd(8,'X'),players:[{...row.players[0]!,id:user,name:user}]} as typeof row;if(language)room.language=language as ArenaLanguage;else delete room.language;f.sqlite.prepare('INSERT OR IGNORE INTO players(id,nickname,created) VALUES(?,?,?)').run(user,user,1);f.sqlite.prepare('INSERT INTO rooms(id,code,kind,phase,data,revision,expires,updated) VALUES(?,?,?,?,?,0,?,?)').run(id,room.code,'quick','waiting',JSON.stringify(room),f.clock()+60000,f.clock());f.sqlite.prepare('INSERT INTO members(room_id,user_id,active) VALUES(?,?,1)').run(id,user);};
  make('zz-tr','b');assert.equal((await f.game.state('a'))!.phase,'waiting');assert.equal((await f.game.state('b'))!.phase,'waiting');
  make('zz-en','c','en');const paired=(await f.game.state('a'))!;assert.equal(paired.players!.length,2);assert.equal(paired.language,'en');assert.equal((await f.game.state('b'))!.phase,'waiting');
  f.sqlite.close();
 });
 it('a room keeps its language round after round; a friend with the code joins it from any language',async()=>{
  const f=fixture(),host=(await f.game.enter('host','friend',undefined,true,'mixed','shared','fr'))!,guest=(await f.game.enter('guest','friend',host.code,false,'words','shared','es'))!;
  assert.equal(guest.id,host.id);assert.equal(guest.language,'fr');
  const used=new Set<string>();
  for(let round=1;round<=5;round++){
   for(const u of ['host','guest'])await f.game.ready(u,host.id,round,true);const active:RoomView=await f.game.start('host',host.id,round);
   const words=f.puzzle(host.id).targets.map(t=>t.text);assert(own(words,'fr'));assert.equal(active.language,'fr');for(const w of words){assert(!used.has(w));used.add(w);}
   if(active.topic)assert(arenaBank('fr').topics.some(t=>t.title===active.topic));
   if(active.roundKind==='clue'){assert.equal(Object.keys(active.clues!).length,7);assert(active.board!.targets.every(t=>!words.includes(t.label)),'the answer stays hidden');}
   f.advance(125000);await f.game.state('host');await f.game.nextGame('host',host.id,round);await f.game.state('guest');
  }
  assert.deepEqual(f.sqlite.prepare('SELECT id FROM arena_pool ORDER BY id').all().map(r=>String(r['id']).split(':')[1]),['fr','fr']);
  f.sqlite.close();
 });
 it('riddles run out per language',()=>{for(const language of ARENA_LANGUAGES){const ids=arenaBank(language).clues.map(e=>e.riddleId!);assert(hasFreshRiddles([],language));assert(!hasFreshRiddles(ids.slice(6),language));assert(hasFreshRiddles(ids,undefined));}});
});
