import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTHORED_JOURNEY} from '../lib/game/authored-journey.ts';
import {chapterTier,hiddenWords} from '../lib/game/difficulty-wave.ts';
import {WAVE_HIDDEN} from '../lib/game/difficulty-wave-data.ts';
import {EXPEDITIONS,expeditionBonusId} from '../lib/game/discovery.ts';
// The same score the boards were made with.
import {puan} from '../scripts/journey-content/araclar/zorluk-tablosu.mjs';

const score=(id:string)=>{
 const level=AUTHORED_JOURNEY[id]!,met=new Map<string,number>();let diag=0,rev=0;
 for(const [text,r,c,y,x] of level.placements){const dr=Math.sign(y-r),dc=Math.sign(x-c);if(dr&&dc)diag++;if(dr<0||dr===0&&dc<0)rev++;for(let i=0;i<[...text].length;i++){const cell=(r+dr*i)+','+(c+dc*i);met.set(cell,(met.get(cell)??0)+1);}}
 const words=level.placements.map(p=>[...p[0]].length);
 return puan({words:words.length,letters:words.reduce((a,b)=>a+b,0),diag,rev,crossings:[...met.values()].filter(n=>n>1).length,R:level.grid.length,C:level.grid[0]!.length,long:words.filter(n=>n>=8).length,hidden:hiddenWords(id).length}) as number;
};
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
 assert.equal(travel.length,21);assert.equal(worlds.length-travel.length,52);assert.ok(worlds.every(w=>w.chapterIds.length===20||w.chapterIds.length===6));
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
test('later worlds are harder than earlier ones',()=>{
 const batches=[travel.slice(0,7),travel.slice(7,14),travel.slice(14,21)].map(list=>mean(list.flatMap(w=>w.chapterIds.slice(0,19).filter(id=>!AUTHORED_JOURNEY[id]!.clues).map(score))));
 assert.ok(batches[1]!>batches[0]!&&batches[2]!>batches[1]!+1,batches.map(n=>n.toFixed(1)).join(' '));
 const old=worlds.slice(2,52),finals=[old.slice(12,24),old.slice(24,34),old.slice(42,50)].map(list=>mean(list.map(w=>score(w.chapterIds[4]!))));
 assert.ok(finals[2]!>finals[0]!+4,finals.map(n=>n.toFixed(1)).join(' '));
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
