import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {crackLines,finaleDelays,sheetPieces,shardPose,wordShards,FINALE_SPAN_MS,FINALE_START_MS,MAX_WORD_SHARDS,SHARD_LIFE_MS,type Point} from '../lib/game/shatter.ts';
import {LAST_STAR_FLIGHT_MS,starsLandAt,thunkAt} from '../lib/game/word-celebration.ts';
import {BOARD_FINALE_EXTRA_MS,RESULT_EXIT_MS,WORD_RESULT_DELAY_MS} from '../lib/game/word-feedback.ts';

const line=(n:number,dx=40,dy=0):Point[]=>Array.from({length:n},(_,i)=>[100+i*dx,200+i*dy]);
const area=(shape:readonly Point[])=>Math.abs(shape.reduce((sum,[x,y],i)=>{const [a,b]=shape[(i+1)%shape.length]!;return sum+x*b-a*y;},0))/2;

describe('candy shell that breaks over a found word',()=>{
 it('breaks every letter of every word length, always within the piece budget',()=>{
  for(let n=2;n<=13;n++)for(const tier of [1,2,3,4] as const)for(const special of [false,true]){
   const shards=wordShards({cells:line(n),cell:40,tier,special,seed:'k'});
   assert(shards.length>=n&&shards.length<=MAX_WORD_SHARDS,`${n}/${tier}: ${shards.length}`);
   for(let i=0;i<n;i++)assert(shards.some(s=>Math.abs(s.x-(100+i*40))<=40*.45),'letter '+i+' has a piece');
   for(const s of shards)assert(s.shape.length>=3&&[s.x,s.y,s.vx,s.vy,s.spin,s.life].every(Number.isFinite));
  }
 });
 it('grows with the chain and with a long or hidden word, and is identical on a replay',()=>{
  const of=(tier:1|2|3|4,special=false)=>wordShards({cells:line(5),cell:40,tier,special,seed:'k'});
  assert(of(2).length>of(1).length&&of(3).length>of(2).length&&of(4).length>of(3).length&&of(1,true).length>of(1).length);
  assert(!of(1).some(s=>s.tone==='gold')&&of(1,true).some(s=>s.tone==='gold')&&of(3).some(s=>s.tone==='gold'));
  assert.deepEqual(of(2),of(2));
  assert.notDeepEqual(wordShards({cells:line(5),cell:40,seed:'a'}),wordShards({cells:line(5),cell:40,seed:'b'}));
 });
 it('refuses nonsense instead of drawing it',()=>{
  assert.deepEqual(wordShards({cells:line(1),cell:40,seed:'k'}),[]);assert.deepEqual(wordShards({cells:line(5),cell:0,seed:'k'}),[]);
  assert.deepEqual(wordShards({cells:line(5),cell:Number.NaN,seed:'k'}),[]);assert.deepEqual(wordShards({cells:line(5),cell:40,limit:0,seed:'k'}),[]);
  assert.deepEqual(sheetPieces(0,10,4,5,'k'),[]);assert.deepEqual(finaleDelays(Number.NaN),[]);assert.deepEqual(finaleDelays(-2),[]);
 });
 it('throws pieces out on both sides, then lets them fall and fade away for good',()=>{
  const shards=wordShards({cells:line(6),cell:40,seed:'k'});
  assert(shards.some(s=>s.vy<-80)&&shards.some(s=>s.vy>0));
  for(const s of shards){
   assert(s.life>=SHARD_LIFE_MS[0]&&s.life<=SHARD_LIFE_MS[1]);
   assert.deepEqual([shardPose(s,0,40)!.x,shardPose(s,0,40)!.y],[s.x,s.y]);
   const a=shardPose(s,s.life*.5,40)!,b=shardPose(s,s.life*.9,40)!;assert(b.y>a.y,'falling by the end');assert(b.alpha<a.alpha);
   assert.equal(shardPose(s,s.life,40),null);assert.equal(shardPose(s,-1,40),null);
  }
 });
 it('cracks the bar between the letters and never strikes one through',()=>{
  // Letters sit one square apart (√2 on a diagonal) and a glyph fills about ±.25 of its square.
  for(let i=0;i<200;i++){const lines=crackLines(40,'s'+i);assert.equal(lines.length,3);
   for(const [x,y] of lines.flat()){assert(Math.abs(y)<=40*.42+.001&&Math.abs(x)<=40*.25+.001);if(Math.abs(y)<40*.27)assert(Math.abs(x)<=40*.14,`${x},${y}`);}
   assert(lines[0]![0]![1]<0&&lines[0]!.at(-1)![1]>0,'crosses the whole bar');}
 });
});
describe('how a chapter closes',()=>{
 it('breaks the earlier words one after another in the same short time, however many there are',()=>{
  assert.deepEqual(finaleDelays(1),[FINALE_START_MS]);
  for(let n=2;n<=12;n++){const d=finaleDelays(n);assert.equal(d.length,n);assert(d.every((v,i)=>!i||v>d[i-1]!));assert(d.at(-1)!<=FINALE_START_MS+FINALE_SPAN_MS+1);}
 });
 it('cuts the board into pieces that cover it exactly, with no gap and no overlap',()=>{
  for(const seed of ['x','y','z']){const pieces=sheetPieces(360,405,4,5,seed);assert.equal(pieces.length,40);
   const total=pieces.reduce((s,p)=>s+area(p),0);assert(Math.abs(total-360*405)<1,String(total));
   for(const [x,y] of pieces.flat())assert(x>=0&&x<=360&&y>=0&&y<=405);}
 });
 it('fills the word counter and breaks the board before the result covers them',()=>{
  // Longest word in the game is 13 letters: its last star still lands before the result opens.
  for(let n=2;n<=13;n++)assert(starsLandAt(n,true)<=WORD_RESULT_DELAY_MS,`${n}: ${starsLandAt(n,true)}`);
  assert(starsLandAt(8,true)<starsLandAt(8));assert(LAST_STAR_FLIGHT_MS>=300);
  // 150 ms after the last bar the sheet goes; it is seen falling for a while before the window.
  for(let words=3;words<=12;words++){const sheet=thunkAt(9)+finaleDelays(words-1).at(-1)!+150;assert(WORD_RESULT_DELAY_MS+BOARD_FINALE_EXTRA_MS+RESULT_EXIT_MS-sheet>=380,`${words}: ${sheet}`);}
 });
});
