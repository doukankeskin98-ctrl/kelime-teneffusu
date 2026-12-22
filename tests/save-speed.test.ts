import assert from 'node:assert/strict';
import {it} from 'node:test';
import {exactLine,isCell,istanbulDay,match,type Puzzle} from '../lib/game/engine.ts';
import {authoredBoard} from '../lib/game/authored-journey.ts';
import {MAIN_JOURNEY} from '../lib/game/main-journey.ts';
import {emptyProgress,cleanSave,progressBoard,readProgress,type Progress} from '../lib/game/progress.ts';
import {encodeProgress} from '../lib/game/progress-codec.ts';
import {progressStorageKeys,verifyProgressText,writeStoredProgress} from '../lib/game/progress-storage.ts';
import {boardIsHeld,setBoardDrawing} from '../lib/game/viewport.ts';

const store=()=>{const rows=new Map<string,string>();return {rows,getItem:(k:string)=>rows.get(k)??null,setItem:(k:string,v:string)=>{rows.set(k,v);},removeItem:(k:string)=>{rows.delete(k);}};};
/** The rule as it was written before it was made fast. */
const slowMatch=(puzzle:Puzzle,a:unknown,b:unknown)=>{
 const cells=exactLine(a,b,puzzle.size);if(!cells||cells.some(([r,c])=>!puzzle.grid[r]?.[c]))return null;
 const text=cells.map(([r,c])=>puzzle.grid[r]![c]).join(''),reversed=[...text].reverse().join('');
 return puzzle.targets.find(t=>t.text===text||t.text===reversed)??null;
};
it('the fast word check accepts and refuses exactly what the plain one does',()=>{
 let found=0;
 for(const chapter of [0,9,99,311,420,600,731]){
  const board=authoredBoard(MAIN_JOURNEY[chapter]!.chapter.id)! as Puzzle,n=board.size;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const got=match(board,[r,c],[y,x]);assert.equal(got,slowMatch(board,[r,c],[y,x]));if(got)found++;}
  for(const bad of [null,[],[0],[0,99],[-1,0],[.5,0],['0',0]]){assert.equal(isCell(bad,n),false);assert.equal(match(board,bad,[0,0]),null);assert.equal(match(board,[0,0],bad),null);}
 }
 assert(found>=7*3*2);
});
const played=():Progress=>{
 const p=emptyProgress();p.guideDone=true;
 for(const {chapter} of MAIN_JOURNEY.slice(0,600)){const key='route:'+chapter.id,revision=[3,2,1].find(v=>progressBoard(key,v))!,board=progressBoard(key,revision)!;p.saves[key]=cleanSave({...(revision>1?{revision:revision as 2|3}:{}),strokes:board.placements,hints:1,elapsed:40,complete:true,stars:2},board);}
 return p;
};
it('a store that hands back other bytes than it was given is still caught, and the old save returns',()=>{
 const good=store(),p=played();writeStoredProgress(good,'',p);const key=progressStorageKeys('').compact,before=good.rows.get(key)!;assert.deepEqual(readProgress(before),p);
 for(const target of ['pending','compact'] as const){
  const next={...p,days:['2026-12-23']},name=progressStorageKeys('')[target];
  const lying={...good,setItem:(k:string,v:string)=>{good.rows.set(k,k===name&&v!==before?v.slice(0,-2)+'}':v);}};
  assert.throws(()=>writeStoredProgress(lying,'',next));assert.equal(good.rows.get(key),before);
 }
});
it('text that does not carry the progress is refused, also right after the same text was accepted',()=>{
 const p=played(),raw=encodeProgress(p);assert.deepEqual(verifyProgressText(raw,p),p);
 assert.throws(()=>verifyProgressText(raw,{...p,days:['2026-12-23']}));
 assert.throws(()=>verifyProgressText(encodeProgress({...p,sound:!p.sound}),p));
 assert.deepEqual(verifyProgressText(raw,p),p);
});
it('knows when a finger is on a board, however often it is told',()=>{
 const view={Event,dispatchEvent:()=>true} as unknown as Window&typeof globalThis,a={} as HTMLElement,b={} as HTMLElement;
 assert.equal(boardIsHeld(),false);setBoardDrawing(a,true,view);setBoardDrawing(a,true,view);setBoardDrawing(b,true,view);assert(boardIsHeld());
 setBoardDrawing(a,false,view);setBoardDrawing(a,false,view);assert(boardIsHeld());setBoardDrawing(b,false,view);assert.equal(boardIsHeld(),false);
});
it('the shared calendar formatter still turns the day over at midnight in Istanbul',()=>{
 assert.equal(istanbulDay(Date.parse('2026-12-23T20:59:59Z')),'2026-12-23');assert.equal(istanbulDay(Date.parse('2026-12-23T21:00:00Z')),'2026-12-24');
});
