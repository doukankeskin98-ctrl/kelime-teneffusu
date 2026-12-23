import test from 'node:test';
import assert from 'node:assert/strict';
import {iceCells,iceLeft,risingBoard,specialBoard,specialChapterIds} from '../lib/game/special-boards.ts';
import {authoredBoard} from '../lib/game/authored-journey.ts';
import {MAIN_JOURNEY,mainChapter} from '../lib/game/main-journey.ts';
import {PRESENTATION_RULES} from '../lib/game/board-quality.ts';
import {exactLine,type Cell,type Puzzle} from '../lib/game/engine.ts';
import {cleanSave} from '../lib/game/progress.ts';
import {chapterVeils} from '../lib/game/world-presentation.ts';
import {MECHANIC_GUIDES} from '../lib/game/journey-flow.ts';
import {hintMoment} from '../lib/game/word-card.ts';
import {titleWidth} from '../lib/game/rack-rows.ts';

const boardOf=(kind:string)=>{const id=specialChapterIds.find(x=>specialBoard(x)===kind)!;return authoredBoard(id)! as Puzzle;};
/** The same shuffle every run, so a failure can be repeated. */
const shuffled=<T,>(list:readonly T[],seed:number)=>{let x=seed*7919+13;const copy=[...list];for(let i=copy.length-1;i>0;i--){x=(x*1103515245+12345)%2147483648;const j=x%(i+1);[copy[i],copy[j]]=[copy[j]!,copy[i]!];}return copy;};
const straight=(cells:Cell[])=>{const dr=Math.sign(cells.at(-1)![0]-cells[0]![0]),dc=Math.sign(cells.at(-1)![1]-cells[0]![1]);return cells.every(([r,c],i)=>r===cells[0]![0]+dr*i&&c===cells[0]![1]+dc*i);};

test('the three special boards are the last hard chapters of three worlds and have their own first explanation',()=>{
 assert.deepEqual(specialChapterIds.map(id=>specialBoard(id)).sort(),['balon','buz','fener']);
 for(const id of specialChapterIds){assert.ok(mainChapter(id),id);assert.ok(MECHANIC_GUIDES.includes(specialBoard(id)!),id);assert.ok(authoredBoard(id),id);}
 assert.equal(MAIN_JOURNEY.filter(m=>specialBoard(m.chapter.id)).length,3);
});
test('a rising board keeps every remaining word in one straight line, in any order and on a turned board',()=>{
 const board=boardOf('balon'),blocked=PRESENTATION_RULES.blocked;
 for(const turned of [false,true])for(let seed=0;seed<60;seed++){
  const order=shuffled(board.placements,seed);
  for(let n=1;n<order.length;n++){
   const gone=order.slice(0,n).map(p=>p.id),view=risingBoard(board,gone,turned);
   for(const word of order.slice(n)){
    const cells=exactLine(word.a,word.b,board.size)!.map(c=>view.toView(c));
    assert.ok(cells.every(c=>c),`${word.text} lost a letter`);assert.ok(straight(cells as Cell[]),`${word.text} broke after ${gone}`);
    assert.equal(cells.map(c=>view.grid[c![0]]![c![1]]).join(''),word.text);
   }
   const lines=[...view.grid.map(r=>r.map(c=>c||' ').join('')),...view.grid[0]!.map((_,c)=>view.grid.map(r=>r[c]||' ').join(''))];
   for(const line of lines)for(const text of [line,[...line].reverse().join('')])assert.ok(!blocked.some((b:string)=>text.includes(b)),`${text} after ${gone}`);
  }
 }
});
test('letters on a rising board can be traced back and only ever come down',()=>{
 const board=boardOf('balon'),gone=board.placements.slice(0,5).map(p=>p.id),view=risingBoard(board,gone);
 for(let r=0;r<board.grid.length;r++)for(let c=0;c<board.grid[r]!.length;c++){
  const now=view.toView([r,c]);if(!now)continue;
  assert.deepEqual(view.fromView(now),[r,c]);assert.ok(now[0]>=r,'a letter went up');assert.equal(now[1],c,'a letter changed column');
 }
 assert.ok([...view.fell.values()].every(n=>n>0));
 assert.deepEqual(risingBoard(board,[]).grid,board.grid.map(r=>[...r]));
});
test('ice never hides a word whose letters are already kept back, can always be reached and is gone at the end',()=>{
 const board=boardOf('buz'),kept=new Set(board.placements.slice(0,3).map(p=>p.id)),ice=iceCells(board,kept);
 assert.ok(ice.size>=12&&ice.size<=26,String(ice.size));
 for(const p of board.placements.filter(p=>kept.has(p.id)))for(const cell of exactLine(p.a,p.b,board.size)!)assert.ok(!ice.has(cell.join(',')),p.text);
 // Whatever words are found first, the board never needs a word that lies wholly under ice to go on.
 for(let seed=0;seed<40;seed++){
  const found:string[]=[];
  for(;;){
   const left=iceLeft(board,ice,found),open=board.placements.filter(p=>!found.includes(p.id)&&!exactLine(p.a,p.b,board.size)!.some(c=>left.has(c.join(','))));
   if(!open.length)break;found.push(shuffled(open,seed+found.length)[0]!.id);
  }
  assert.equal(found.length,board.placements.length,`stuck after ${found}`);
 }
 assert.equal(iceLeft(board,ice,board.placements.map(p=>p.id)).size,0);
});
test('finding what lies beside a frozen word frees all of it: nothing stays under ice until the last word',()=>{
 const id=specialChapterIds.find(x=>specialBoard(x)==='buz')!,board=boardOf('buz'),veils=chapterVeils(id,board.targets,mainChapter(id)!.chapter.revision);
 const ice=iceCells(board,new Set(board.targets.filter(t=>(veils[t.group]??'open')!=='open').map(t=>t.id)));
 for(let seed=0;seed<200;seed++){
  const order=shuffled(board.placements,seed);
  for(let n=1;n<order.length;n++){
   const left=iceLeft(board,ice,order.slice(0,n).map(p=>p.id));
   for(const word of order.slice(n)){const cells=exactLine(word.a,word.b,board.size)!.map(c=>c.join(',')).filter(c=>ice.has(c)),under=cells.filter(c=>left.has(c)).length;assert.ok(!under||under===cells.length,`${word.text} is half free`);}
  }
  assert.equal(iceLeft(board,ice,order.slice(0,-1).map(p=>p.id)).size&&exactLine(order.at(-1)!.a,order.at(-1)!.b,board.size)!.filter(c=>iceLeft(board,ice,order.slice(0,-1).map(p=>p.id)).has(c.join(','))).length,0,order.at(-1)!.text);
 }
});
test('a special chapter is saved exactly like any other chapter',()=>{
 for(const id of specialChapterIds){
  const board=authoredBoard(id)! as Puzzle,save=cleanSave({strokes:board.placements,hints:1,elapsed:80,complete:true,stars:3},board);
  assert.equal(save.strokes.length,board.placements.length,id);assert.equal(save.complete,true,id);
 }
});
test('the hint tells a little more each time and never names a word that is kept back',()=>{
 assert.deepEqual(hintMoment({word:'Sincap',used:1}),{title:'Sincap burada başlıyor!',detail:'Gerisini sen çiz.',rest:'2 ipucun kaldı.'});
 assert.equal(hintMoment({word:'Sincap',used:2}).title,'Sincap bu yöne gidiyor!');
 assert.equal(hintMoment({word:'Sincap',used:3}).rest,'Son ipucundu.');
 assert.equal(hintMoment({word:null,used:1}).title,'Kelimen burada başlıyor!');
 assert.equal(hintMoment({word:null,used:2,clue:true}).title,'Sıradaki harf burada!');
 assert.equal(hintMoment({word:'Top',used:4,gift:true,gifts:2}).rest,'Hediye ipucu: 2 tane daha var.');
 assert.equal(hintMoment({word:'Top',used:4,gift:true,gifts:0}).rest,'Son hediye ipucundu.');
});
test('long chapter titles are known to be long',()=>{
 assert.ok(titleWidth('Parkta öğleden sonra')>titleWidth('Bin yıldızın altında')*.9);
 assert.ok(titleWidth('iiii')<titleWidth('mmmm'));
});
