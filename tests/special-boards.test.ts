import test from 'node:test';
import assert from 'node:assert/strict';
import {iceCells,iceLeft,risingBoard,specialBoard,specialChapterIds,windAxis,windCell,windGrid} from '../lib/game/special-boards.ts';
import {authoredBoard} from '../lib/game/authored-journey.ts';
import {MAIN_JOURNEY,mainChapter} from '../lib/game/main-journey.ts';
import {READING_BLOCKED} from '../lib/game/board-quality.ts';
import {TRIAL} from '../lib/i18n/language.ts';
import {exactLine,type Cell,type Puzzle} from '../lib/game/engine.ts';
import {cleanSave} from '../lib/game/progress.ts';
import {chapterVeils} from '../lib/game/world-presentation.ts';
import {MECHANIC_GUIDES} from '../lib/game/journey-flow.ts';
import {hintMoment} from '../lib/game/word-card.ts';
import {titleWidth} from '../lib/game/rack-rows.ts';

const allOf=(kind:string)=>specialChapterIds.filter(x=>specialBoard(x)===kind).map(id=>({id,board:authoredBoard(id)! as Puzzle}));
const keptIn=(id:string,board:Puzzle)=>{const veils=chapterVeils(id,board.targets,mainChapter(id)!.chapter.revision);return new Set(board.targets.filter(t=>(veils[t.group]??'open')!=='open').map(t=>t.id));};
/** The same shuffle every run, so a failure can be repeated. */
const shuffled=<T,>(list:readonly T[],seed:number)=>{let x=seed*7919+13;const copy=[...list];for(let i=copy.length-1;i>0;i--){x=(x*1103515245+12345)%2147483648;const j=x%(i+1);[copy[i],copy[j]]=[copy[j]!,copy[i]!];}return copy;};
const straight=(cells:Cell[])=>{const dr=Math.sign(cells.at(-1)![0]-cells[0]![0]),dc=Math.sign(cells.at(-1)![1]-cells[0]![1]);return cells.every(([r,c],i)=>r===cells[0]![0]+dr*i&&c===cells[0]![1]+dc*i);};

test('special boards are chapters of the journey, each kind comes back and has its own first explanation',()=>{
 const met=specialChapterIds.map(id=>({id,kind:specialBoard(id)!,number:mainChapter(id)?.number??0}));
 for(const {id,kind,number} of met){assert.ok(number,id);assert.ok(MECHANIC_GUIDES.includes(kind),id);assert.ok(authoredBoard(id),id);assert.equal(mainChapter(id)!.chapter.clues,undefined,id+' is a riddle');}
 for(const kind of ['fener','buz','balon','ruzgar'])assert.ok(met.filter(m=>m.kind===kind).length>=(TRIAL?2:12),kind);
 // In journey order, the first within the first worlds, never two of them close together, never a long wait and never the same one twice in a row.
 assert.deepEqual(met.map(m=>m.number),[...met.map(m=>m.number)].sort((a,b)=>a-b));
 assert.ok(met[0]!.number<=20);
 for(let i=1;i<met.length;i++){const gap=met[i]!.number-met[i-1]!.number;assert.ok(gap>=4&&gap<=15,`${met[i-1]!.id} → ${met[i]!.id}: ${gap}`);assert.notEqual(met[i]!.kind,met[i-1]!.kind,met[i]!.id);}
 assert.ok(met.length>=MAIN_JOURNEY.length/10,'about one in nine');
 assert.ok(MAIN_JOURNEY.at(-1)!.number-met.at(-1)!.number<=15);
});
test('a rising board keeps every remaining word in one straight line, in any order and on a turned board',()=>{
 for(const {id,board} of allOf('balon'))for(const turned of [false,true])for(let seed=0;seed<40;seed++){
  const order=shuffled(board.placements,seed);
  for(let n=1;n<order.length;n++){
   const gone=order.slice(0,n).map(p=>p.id),view=risingBoard(board,gone,turned);
   for(const word of order.slice(n)){
    const cells=exactLine(word.a,word.b,board.size)!.map(c=>view.toView(c));
    assert.ok(cells.every(c=>c),`${id}: ${word.text} lost a letter`);assert.ok(straight(cells as Cell[]),`${id}: ${word.text} broke after ${gone}`);
    assert.equal(cells.map(c=>view.grid[c![0]]![c![1]]).join(''),word.text);
   }
   const lines=[...view.grid.map(r=>r.map(c=>c||' ').join('')),...view.grid[0]!.map((_,c)=>view.grid.map(r=>r[c]||' ').join(''))];
   // A sequence inside a word that is still to be found belongs to that word (the CON of CONFETTI).
   for(const line of lines)for(const text of [line,[...line].reverse().join('')])for(const term of READING_BLOCKED)if(text.includes(term))assert.ok(order.slice(n).some(p=>p.text.includes(term)&&text.includes(p.text)),`${id}: ${term} in ${text} after ${gone}`);
  }
 }
});
test('letters on a rising board can be traced back and only ever come down',()=>{
 for(const {board} of allOf('balon')){const gone=board.placements.slice(0,5).map(p=>p.id),view=risingBoard(board,gone);
 for(let r=0;r<board.grid.length;r++)for(let c=0;c<board.grid[r]!.length;c++){
  const now=view.toView([r,c]);if(!now)continue;
  assert.deepEqual(view.fromView(now),[r,c]);assert.ok(now[0]>=r,'a letter went up');assert.equal(now[1],c,'a letter changed column');
 }
 assert.ok([...view.fell.values()].every(n=>n>0));
 assert.deepEqual(risingBoard(board,[]).grid,board.grid.map(r=>[...r]));}
});
test('the wind only turns the page: every word stays one straight line, is read the same and the fourth gust brings the board back',()=>{
 for(const {id,board} of allOf('ruzgar')){
  const rows=board.grid.length,columns=board.grid[0]!.length,plain=board.grid.map(r=>[...r]);
  for(let gusts=0;gusts<=board.placements.length;gusts++){
   const grid=windGrid(board.grid,gusts);assert.equal(grid.length,rows);assert.equal(grid[0]!.length,columns);
   for(const p of board.placements){
    const cells=exactLine(p.a,p.b,board.size)!.map(c=>windCell(c,rows,columns,gusts));
    assert.ok(straight(cells),id+' '+p.text);assert.equal(cells.map(([r,c])=>grid[r]![c]).join(''),p.text);
    for(const [i,cell] of cells.entries())assert.deepEqual(windCell(cell,rows,columns,gusts),exactLine(p.a,p.b,board.size)![i],'a drawn line is saved where it belongs');
   }
   if(gusts%4===0)assert.deepEqual(grid,plain);else assert.notDeepEqual(grid,plain);
  }
 }
 assert.deepEqual([1,2,3,4].map(windAxis),['x','y','x','y']);
});
test('ice never hides a word whose letters are already kept back, can always be reached and is gone at the end',()=>{
 for(const {id,board} of allOf('buz')){const kept=keptIn(id,board),ice=iceCells(board,kept);
 assert.ok(ice.size>=12&&ice.size<=26,id+' '+ice.size);
 for(const p of board.placements.filter(p=>kept.has(p.id)))for(const cell of exactLine(p.a,p.b,board.size)!)assert.ok(!ice.has(cell.join(',')),p.text);
 // Whatever words are found first, the board never needs a word that lies wholly under ice to go on.
 for(let seed=0;seed<40;seed++){
  const found:string[]=[];
  for(;;){
   const left=iceLeft(board,ice,found),open=board.placements.filter(p=>!found.includes(p.id)&&!exactLine(p.a,p.b,board.size)!.some(c=>left.has(c.join(','))));
   if(!open.length)break;found.push(shuffled(open,seed+found.length)[0]!.id);
  }
  assert.equal(found.length,board.placements.length,`${id} stuck after ${found}`);
 }
 assert.equal(iceLeft(board,ice,board.placements.map(p=>p.id)).size,0);}
});
test('finding what lies beside a frozen word frees all of it: nothing stays under ice until the last word',()=>{
 for(const {id,board} of allOf('buz')){const ice=iceCells(board,keptIn(id,board));
 for(let seed=0;seed<60;seed++){
  const order=shuffled(board.placements,seed);
  for(let n=1;n<order.length;n++){
   const left=iceLeft(board,ice,order.slice(0,n).map(p=>p.id));
   for(const word of order.slice(n)){const cells=exactLine(word.a,word.b,board.size)!.map(c=>c.join(',')).filter(c=>ice.has(c)),under=cells.filter(c=>left.has(c)).length;assert.ok(!under||under===cells.length,`${id}: ${word.text} is half free`);}
  }
  assert.equal(iceLeft(board,ice,order.slice(0,-1).map(p=>p.id)).size&&exactLine(order.at(-1)!.a,order.at(-1)!.b,board.size)!.filter(c=>iceLeft(board,ice,order.slice(0,-1).map(p=>p.id)).has(c.join(','))).length,0,id+' '+order.at(-1)!.text);
 }}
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
