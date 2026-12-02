// Local synthetic states for chapters 295–300. Never read an account or device save.
import {MAIN_JOURNEY} from '../../lib/game/main-journey.ts';
import {authoredRevision} from '../../lib/game/authored-journey.ts';
import {progressBoard,cleanSave,emptyProgress} from '../../lib/game/progress.ts';

const fixtures=MAIN_JOURNEY.slice(294,300).flatMap(({chapter:{id}})=>{
 const key='route:'+id,rev=authoredRevision(id),board=progressBoard(key,rev)!;
 if(rev!==3)throw Error('Expected revision three for '+id);
 return ['fresh','in-progress','completed'].map(state=>{
  const progress=emptyProgress();
  if(state!=='fresh'){
   const complete=state==='completed';
   const strokes=board.placements.slice(0,complete?undefined:2).map(s=>({id:s.id,a:s.b,b:s.a}));
   progress.saves[key]=cleanSave({revision:rev,elapsed:42,hints:1,stars:complete?2:0,complete,strokes},board);
  }
  return {id,state,grid:board.grid.flat().join(''),progress};
 });
});
process.stdout.write(JSON.stringify(fixtures));
