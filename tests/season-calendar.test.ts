import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {cleanSeasons,albumSeasons,homeSeason,mergeSeasons,recordSeason,seasonChapter,seasonDate,seasonLevel,seasonState,SEASON_EVENTS,SEASON_GRACE_DAYS,SEASON_WINDOWS,type SeasonProgress} from '../lib/game/season.ts';
import {SEASON_LEVELS} from '../lib/game/season-data.ts';
import {emptyProgress,mergeProgress,normalizeProgress} from '../lib/game/progress.ts';
import {match} from '../lib/game/engine.ts';
import {sceneImage} from '../lib/game/scene.ts';

const event=SEASON_EVENTS[0]!,size=(n:number)=>seasonChapter(event,n)!.board.targets.length;
const all=(n:number)=>Array.from({length:size(n)},(_,i)=>i);
const finished=(...windows:number[]):SeasonProgress=>({[event.id]:Object.fromEntries(windows.map(n=>[n,{f:all(n),h:0,e:60}]))});
const every=finished(...Array.from({length:SEASON_WINDOWS},(_,i)=>i+1));

describe('season calendar: content',()=>{
 it('has sixteen windows, each with its own chapter, sticker and picture',()=>{
  for(const e of SEASON_EVENTS){
   assert.equal(e.stickers.length,SEASON_WINDOWS);assert.equal(SEASON_LEVELS[e.set]!.length,SEASON_WINDOWS);
   const pictures=[...e.stickers,e.special].map(s=>s.art);assert.equal(new Set(pictures).size,SEASON_WINDOWS+1);
   for(const file of [...pictures,sceneImage(e.scene)])assert.ok(existsSync('public'+file),file);
   assert.equal(new Set([...e.stickers,e.special].map(s=>s.name)).size,SEASON_WINDOWS+1);
  }
 });
 it('every word can be drawn where the board says it is',()=>{
  for(const e of SEASON_EVENTS)for(let n=1;n<=SEASON_WINDOWS;n++){
   const {board,clues,hidden}=seasonChapter(e,n)!;
   for(const p of board.placements)assert.equal(match(board,p.a,p.b)?.id,p.id,`${n}: ${p.text}`);
   assert.ok(board.targets.length<=12&&board.size<=9);
   for(const id of hidden)assert.ok(board.targets.some(t=>t.id===id));
   if(clues)for(const t of board.targets)assert.ok(clues[t.text],t.text);
  }
 });
 it('a published calendar never changes: saves name words by their position',()=>{
  const sha=createHash('sha256').update(JSON.stringify(SEASON_LEVELS['bahar'])).digest('hex');
  assert.equal(sha,'6e084ec5ee888368a2e30d5206f8c6b35d2abd96761eaaff6fa76b50f23fbedf');
 });
});
describe('season calendar: days',()=>{
 it('ends on the day of Hıdırellez',()=>assert.equal(seasonDate(event,SEASON_WINDOWS),'2027-05-06'));
 it('opens one window a day and stays invisible before the first',()=>{
  assert.equal(homeSeason(undefined,'2027-04-20'),undefined);assert.deepEqual(albumSeasons(undefined,'2027-04-20'),[]);
  for(const [day,opened,left] of [['2027-04-21',1,16],['2027-04-28',8,9],['2027-05-06',16,1]] as const){
   const state=homeSeason(undefined,day)!;assert.deepEqual([state.opened,state.daysLeft,state.phase,state.next],[opened,left,'running',opened]);
   assert.equal(state.windows.filter(w=>w.state==='closed').length,SEASON_WINDOWS-opened);
  }
 });
 it('a missed window stays open: today first, then the oldest',()=>{
  const day='2027-04-24';
  assert.equal(seasonState(event,finished(1),day).next,4);
  assert.equal(seasonState(event,finished(1,4),day).next,2);
  assert.equal(seasonState(event,finished(1,2,3,4),day).next,null);
  assert.equal(seasonState(event,{[event.id]:{2:{f:[0],h:0,e:9}}},day).next,2,'a window left halfway comes first');
 });
 it('waits two more weeks for whoever is behind, then lives on in the album',()=>{
  assert.equal(homeSeason(finished(1),'2027-05-07')?.phase,'after');assert.equal(homeSeason(every,'2027-05-07'),undefined);
  assert.equal(SEASON_GRACE_DAYS,14);assert.ok(homeSeason(undefined,'2027-05-20'));assert.equal(homeSeason(finished(1),'2027-05-21'),undefined);
  const kept=albumSeasons(finished(1),'2027-09-01');assert.equal(kept.length,1);assert.equal(kept[0]!.next,2,'still playable');
  assert.deepEqual(albumSeasons(undefined,'2027-09-01'),[]);
 });
});
describe('season calendar: saves',()=>{
 it('keeps only which words were found, and gives back strokes that match',()=>{
  const {board}=seasonChapter(event,3)!,level=seasonLevel(event,3,{f:[0,2],h:1,e:30});
  assert.deepEqual(level.strokes.map(s=>s.id),[board.targets[0]!.id,board.targets[2]!.id]);assert.equal(level.complete,false);
  for(const s of level.strokes)assert.equal(match(board,s.a,s.b)?.id,s.id);
  const saved=recordSeason(undefined,event.id,3,level)!;assert.deepEqual(saved[event.id]![3],{f:[0,2],h:1,e:30});
  assert.equal(recordSeason(saved,event.id,3,seasonLevel(event,3,undefined))![event.id]![3]!.f.length,2,'opening a window empty never clears it');
  assert.ok(JSON.stringify(every).length<1200);
 });
 it('a finished window is only replaced by a better one, and playing again never reopens it',()=>{
  const once={[event.id]:{1:{f:all(1),h:1,e:50}}};
  assert.deepEqual(recordSeason(once,event.id,1,{...seasonLevel(event,1,{f:[0],h:0,e:3})}),once);
  assert.equal(recordSeason(once,event.id,1,seasonLevel(event,1,{f:all(1),h:0,e:90}))![event.id]![1]!.h,0);
  assert.equal(recordSeason(once,event.id,1,seasonLevel(event,1,{f:all(1),h:3,e:5}))![event.id]![1]!.e,50);
 });
 it('two devices add up, in either order',()=>{
  const a={[event.id]:{1:{f:[0,1],h:1,e:40},2:{f:all(2),h:0,e:80}}},b={[event.id]:{1:{f:[1,3],h:0,e:55},4:{f:[0],h:0,e:5}}};
  assert.deepEqual(mergeSeasons(a,b),mergeSeasons(b,a));assert.deepEqual(mergeSeasons(a,b)![event.id]![1],{f:[0,1,3],h:1,e:55});assert.deepEqual(mergeSeasons(a,a),a);
 });
 it('drops what it does not know and never throws',()=>{
  for(const bad of [null,1,[],'x',{},{[event.id]:[]},{[event.id]:{0:{f:[0]},17:{f:[0]},x:1}},{baska:{1:{f:[0],h:0,e:1}}},{[event.id]:{1:{f:['0',99,-1,1.5],h:-2,e:NaN}}}])assert.equal(cleanSeasons(bad),undefined);
  assert.deepEqual(cleanSeasons({[event.id]:{1:{f:[2,2,0,99],h:9,e:1e12}}}),{[event.id]:{1:{f:[0,2],h:3,e:604800}}});
  assert.equal(cleanSeasons(JSON.parse('{"__proto__":{"1":{"f":[0]}}}')),undefined);
 });
 it('travels with the progress and leaves everything else alone',()=>{
  const base=emptyProgress(),played={...base,seasons:finished(1,2)};
  assert.deepEqual(normalizeProgress(played)!.seasons,played.seasons);assert.equal(normalizeProgress(JSON.parse(JSON.stringify(played)),true).seasons?.[event.id]?.[1]?.h,0);
  assert.deepEqual(mergeProgress(base,played).seasons,played.seasons);assert.deepEqual(mergeProgress(played,base).seasons,played.seasons);
  assert.equal('seasons' in normalizeProgress(base)!,false);assert.deepEqual(mergeProgress(played,base).saves,{});
 });
});
