import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {ROAD_ROW,roadHeight,roadPath,roadPlace} from '../lib/game/home-road.ts';

describe('road of the opening worlds',()=>{
 it('walks each row back the way it came, so neighbours are always next to each other',()=>{
  const seen=new Set<string>();
  for(let i=0;i<60;i++){
   const a=roadPlace(i);seen.add(a.row+':'+a.column);
   assert(a.x>0&&a.x<100&&a.y>0&&a.y<roadHeight(i+1));
   if(!i)continue;const b=roadPlace(i-1);
   assert(a.row===b.row?Math.abs(a.column-b.column)===1:a.column===b.column&&a.row===b.row+1,`${i-1} → ${i}`);
  }
  assert.equal(seen.size,60);
 });
 it('draws one piece per step and nothing before the first',()=>{
  assert.equal(roadPath(0),'');assert.equal(roadPath(-1),'');
  assert.equal(roadPath(7).match(/[QC]/g)!.length,7);
  assert(roadPath(7).startsWith(roadPath(6)),'the walked part lies on the whole road');
  assert.equal(roadHeight(53),18*ROAD_ROW);
 });
});
