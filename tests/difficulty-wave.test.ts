import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTHORED_JOURNEY} from '../lib/game/authored-journey.ts';
import {chapterTier,hiddenWords} from '../lib/game/difficulty-wave.ts';
import {WAVE_HIDDEN} from '../lib/game/difficulty-wave-data.ts';
import {EXPEDITIONS,expeditionBonusId} from '../lib/game/discovery.ts';
// The same score the boards were made with.
import {bolumPuani} from '../scripts/journey-content/dalga/puan.mts';
import {ILK} from '../scripts/journey-content/dalga/dalga-tablosu.mjs';

const score=(id:string)=>bolumPuani(id,hiddenWords(id).length);
const worlds=EXPEDITIONS.map(w=>({id:w.id,chapterIds:[...w.chapterIds,expeditionBonusId(w)]})),travel=worlds.filter(w=>w.chapterIds.length===20),mean=(list:number[])=>list.reduce((a,b)=>a+b,0)/list.length;

test('the wave only names words of its own chapter, never of a riddle, and leaves enough of the list readable',()=>{
 for(const [id,ids] of Object.entries(WAVE_HIDDEN)){
  const level=AUTHORED_JOURNEY[id]!;assert.ok(level&&!level.clues,id);
  assert.equal(new Set(ids).size,ids.length,id);
  for(const x of ids)assert.ok(level.placements[Number(x.split('.')[0])]&&x.endsWith('.0'),id+' '+x);
  assert.ok(ids.length<=level.placements.length*.6,`${id}: ${ids.length}/${level.placements.length}`);
  // No newly hidden word is given away by the title.
  const title=level.band.toLocaleUpperCase('tr-TR').split(/[^\p{L}]+/u).filter(w=>[...w].length>2).map(w=>[...w].slice(0,3).join(''));
  for(const x of ids.filter(x=>!level.hiddenIds.includes(x))){const word=level.placements[Number(x.split('.')[0])]![0];assert.ok(!title.includes([...word].slice(0,3).join('')),`${level.band}: ${word}`);}
 }
});
test('the measured worlds are the whole journey',()=>{
 assert.equal(travel.length,28);assert.equal(worlds.length-travel.length,52);assert.ok(worlds.every(w=>w.chapterIds.length===20||w.chapterIds.length===6));
});
test('every twenty-chapter world opens easily, breathes after its hard chapters and peaks at the finale',()=>{
 for(const world of travel){
  const ids=world.chapterIds,at=(place:number)=>score(ids[place-1]!);
  const plain=ids.slice(0,19).filter(id=>!AUTHORED_JOURNEY[id]!.clues).map(score);
  assert.equal(Math.max(...plain),at(19),`${world.id}: the finale is not the peak`);
  assert.ok(mean([at(1),at(2)])<mean(plain)-20,`${world.id}: the opening is not easy`);
  for(const [hard,after] of [[8,10],[13,15],[16,17]])assert.ok(at(after!)<at(hard!)+3,`${world.id}: no breather after ${hard} (${at(hard!)} → ${at(after!)})`);
  assert.ok(at(17)<=at(16)-4,`${world.id}: ${at(16)} → ${at(17)}`);
 }
});
const plainMean=(w:{chapterIds:string[]})=>mean(w.chapterIds.filter((id,i)=>!AUTHORED_JOURNEY[id]!.clues&&!(w.chapterIds.length===20&&i===19)).map(score));
test('the whole journey climbs: every stretch of ten worlds is harder than the one before',()=>{
 const stretch=(from:number,to:number)=>mean(worlds.slice(from-1,to).map(plainMean));
 const early=[[1,3],[4,12],[13,22],[23,32],[33,42],[43,52]].map(([a,b])=>stretch(a!,b!)),late=[[53,59],[60,66],[67,73]].map(([a,b])=>stretch(a!,b!));
 const say=[...early,...late].map(n=>n.toFixed(1)).join(' ');
 for(const list of [early,late])list.forEach((n,i)=>{if(i)assert.ok(n>list[i-1]!+.5,say);});
 // The first twenty-chapter worlds ease off by a step, never back to where the boards stopped growing.
 assert.ok(late[0]!>early[1]!+10&&late[2]!>=early[5]!-1.5,say);
 const top=(from:number,to:number)=>mean(worlds.slice(from-1,to).map(w=>Math.max(...w.chapterIds.filter(id=>!AUTHORED_JOURNEY[id]!.clues).map(score))));
 assert.ok(top(67,73)>top(43,52)+4&&top(43,52)>top(4,12)+15,`${top(4,12)} ${top(43,52)} ${top(67,73)}`);
});
test('every six-chapter world after the teaching ones opens as its easiest and never eases a published chapter otherwise',()=>{
 for(const world of worlds.slice(ILK-1,52)){
  const plain=world.chapterIds.filter(id=>!AUTHORED_JOURNEY[id]!.clues);
  assert.equal(Math.min(...plain.map(score)),score(plain[0]!),world.id);
  for(const id of plain.slice(1))assert.ok(hiddenWords(id).length>=AUTHORED_JOURNEY[id]!.hiddenIds.length,id);
 }
 for(const world of worlds.slice(0,ILK-1))for(const id of world.chapterIds)assert.equal(WAVE_HIDDEN[id],undefined,id);
});
test('a chapter is announced as hard only when it is one, and never a riddle or a breather',()=>{
 for(const world of travel){
  const tiers=world.chapterIds.map(chapterTier);
  assert.equal(tiers[18],'final');assert.equal(tiers[19],'kutlama');assert.notEqual(tiers[16],'zor');
  for(const [i,id] of world.chapterIds.entries())if(tiers[i]==='zor'){assert.ok(!AUTHORED_JOURNEY[id]!.clues,id);assert.ok(score(id)>=118,`${id} ${score(id)}`);}
  assert.ok(tiers.filter(t=>t==='zor').length>=4,world.id);
 }
 assert.equal(chapterTier('uzay-5'),AUTHORED_JOURNEY['uzay-5']!.tier);assert.equal(chapterTier('yok'),undefined);
});
