import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {ARENA_TOPICS} from '../lib/game/arena-topics.ts';
import {isTopicRound,topicArenaPuzzle,type WordHistory} from '../lib/game/arena-fresh.ts';
import {AUTHORED_JOURNEY,isAuthoredOnly} from '../lib/game/authored-journey.ts';
import {match} from '../lib/game/engine.ts';
import {fixture} from './fixtures.ts';

describe('Arena rounds about one topic of the newer worlds',()=>{
 it('offers every chapter of the newer worlds once, by title and short words only',()=>{
  assert.equal(ARENA_TOPICS.length,Object.keys(AUTHORED_JOURNEY).filter(isAuthoredOnly).length);
  assert.equal(new Set(ARENA_TOPICS.map(t=>t.title)).size,ARENA_TOPICS.length);
  assert(!ARENA_TOPICS.some(t=>/bilmece/iu.test(t.title)),'a topic round lists its words, so it is not called a riddle');
  // 'Güneşin bilmecesi' must become 'Güneş', not the half title 'Güneşin'. Add new ones to RIDDLE_TOPIC.
  for(const t of ARENA_TOPICS)if(/ bilmecesi$/u.test(AUTHORED_JOURNEY[t.id]!.band))assert(!/[ıiuü]n$/u.test(t.title),t.title);
  for(const t of ARENA_TOPICS){assert(t.words.length>=7,t.title);assert.equal(new Set(t.words).size,t.words.length);for(const w of t.words)assert(/^[A-ZÇĞİÖŞÜ]{3,8}$/u.test(w),w);}
 });
 it('lays every topic out for a duel and for a group: whole words of that topic, each found once, never the chapter board',()=>{
  const missed:string[]=[];
  for(const group of [true,false]){const shown=new Set<string>(),history:WordHistory[]=[];
   for(let n=0;n<ARENA_TOPICS.length;n++){
    const round=topicArenaPuzzle(n*2+1,{group,safety:'wide-v1',history});if(!round){missed.push(`${group}:${n}`);continue;}
    const topic=ARENA_TOPICS.find(t=>t.title===round.topic)!;shown.add(topic.id);
    assert.equal(round.board.size,group?9:8);assert.equal(round.words.length,group?7:6);assert(round.words.every(w=>topic.words.includes(w)));
    for(const p of round.board.placements)assert.equal(match(round.board,p.a,p.b)?.id,p.id);
    assert.notDeepEqual(round.board.grid.map(r=>[...r].join('')),AUTHORED_JOURNEY[topic.id]!.grid);
    for(const w of round.words){const h=history.find(h=>h.word===w);if(h){h.uses++;h.lastSeen=n;}else history.push({word:w,uses:1,lastSeen:n,recent:0});}
   }
   assert(shown.size>=ARENA_TOPICS.length*.6,`variety before repeats: ${shown.size}`);
  }
  assert.deepEqual(missed,[]);
 });
 it('never repeats a word from a recent round, prefers topics nobody has met, and is the same on a retry',()=>{
  const first=topicArenaPuzzle(1,{group:true})!,topic=ARENA_TOPICS.find(t=>t.title===first.topic)!;
  assert.deepEqual(topicArenaPuzzle(1,{group:true}),first);
  const recent=topic.words.map(word=>({word,uses:1,lastSeen:9,recent:1})),next=topicArenaPuzzle(1,{group:true,history:recent})!;
  assert.notEqual(next.topic,first.topic);assert(next.words.every(w=>!topic.words.includes(w)));
  const met=topic.words.map(word=>({word,uses:3,lastSeen:1,recent:0}));assert.notEqual(topicArenaPuzzle(1,{group:true,history:met})!.topic,first.topic);
  const all=ARENA_TOPICS.flatMap(t=>t.words.map(word=>({word,uses:1,lastSeen:1,recent:1})));assert.equal(topicArenaPuzzle(1,{group:true,history:all}),null,'then the library mix takes over');
  assert.equal(topicArenaPuzzle(-1,{group:true}),null);assert.equal(topicArenaPuzzle(1.5,{group:true}),null);
 });
 it('alternates with the library mix on the server; the topic is named only while its board is open',async()=>{
  const f=fixture();try{
   const room=(await f.game.enter('a','friend',undefined,true))!;await f.game.enter('b','friend',room.code);const seen:(string|undefined)[]=[];
   for(let round=1;round<=4;round++){
    if(round>1){f.advance(1000);const lobby=await f.game.state('a');assert.equal(lobby!.topic,undefined,'a new lobby does not give the next topic away');}
    const stored=f.room(room.id);stored.roundKind='words';stored.roundPolicy='words';f.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(stored),room.id);
    for(const u of ['a','b'])await f.game.ready(u,room.id,round);
    const active=await f.game.start('a',room.id,round);const previous=stored.topical,topical=isTopicRound(active.contentOrdinal!,previous);assert(round===1||typeof previous==='boolean');seen.push(active.topic);
    assert.equal(!!active.topic,topical);
    const words=active.board!.targets.map(t=>t.text);
    if(topical)assert(words.every(w=>ARENA_TOPICS.find(t=>t.title===active.topic)!.words.includes(w)));
    else assert.equal(words.length,7);
    assert.equal((await f.game.state('b'))!.topic,active.topic,'both players read the same title');
    if(topical){const other=f.room(room.id);other.contentOrdinal!++;f.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(other),room.id);assert.equal((await f.game.state('b'))!.topic,undefined,'a title left over from another board is not shown');other.contentOrdinal!--;f.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(other),room.id);}
    // Another room takes the next place in the shared pool; this room still alternates.
    f.sqlite.exec('UPDATE arena_pool SET next=next+1');
    f.advance(active.starts!-f.clock());for(const p of f.puzzle(room.id).placements){f.advance(900);await f.game.claim('a',room.id,p.a,p.b,round);}
    const done=await f.game.state('a');assert.equal(done!.phase,'finished');assert.equal(done!.topic,active.topic,'kept for the review');
    await f.game.nextGame('a',room.id,round);
   }
   assert.equal(seen.filter(Boolean).length,2);assert(seen.every((topic,i)=>i===0||!!topic!==!!seen[i-1]),'every second round of the room');
  }finally{f.sqlite.close();}
 });
});
