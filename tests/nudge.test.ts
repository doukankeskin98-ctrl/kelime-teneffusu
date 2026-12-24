import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {NUDGE_AFTER_MS,NUDGE_AGAIN_MS,NUDGE_SHOW_MS,nudgeKey,startNudge} from '../lib/game/nudge.ts';

function watch(){
 let now=0,next=1;const waiting=new Map<number,{at:number;work:()=>void}>(),seen:[number,boolean][]=[];
 const stop=startNudge(on=>seen.push([now,on]),{set:(work,ms)=>{waiting.set(next,{at:now+ms,work});return next++;},clear:id=>{waiting.delete(id as number);}});
 return {seen,waiting,stop,to(end:number){for(;;){const due=[...waiting].sort((a,b)=>a[1].at-b[1].at)[0];if(!due||due[1].at>end)break;waiting.delete(due[0]);now=due[1].at;due[1].work();}now=end;}};
}
describe('hint button for a stuck player',()=>{
 it('waits, lights up briefly and comes back only after a quiet while',()=>{
  const w=watch();w.to(NUDGE_AFTER_MS-1);assert.deepEqual(w.seen,[]);
  w.to(NUDGE_AFTER_MS+NUDGE_SHOW_MS+NUDGE_AGAIN_MS);
  assert.deepEqual(w.seen,[[NUDGE_AFTER_MS,true],[NUDGE_AFTER_MS+NUDGE_SHOW_MS,false],[NUDGE_AFTER_MS+NUDGE_SHOW_MS+NUDGE_AGAIN_MS,true]]);
 });
 it('stops for good and puts the light out',()=>{const w=watch();w.to(NUDGE_AFTER_MS);w.stop();assert.equal(w.seen.at(-1)![1],false);assert.equal(w.waiting.size,0);});
 it('starts again on progress and stays away when it could not help',()=>{
  const base={quiet:false,hints:2,found:3};
  assert.notEqual(nudgeKey(base),nudgeKey({...base,found:4}));assert.notEqual(nudgeKey(base),nudgeKey({...base,hints:1}));
  assert.equal(nudgeKey({...base,hints:0}),null);assert.equal(nudgeKey({...base,quiet:true}),null);
 });
});
