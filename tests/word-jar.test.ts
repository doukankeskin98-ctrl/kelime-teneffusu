import assert from 'node:assert/strict';
import {beforeEach,describe,it} from 'node:test';
import {journeyBoard} from '../lib/game/content.ts';
import {exactLine,isCell,type Cell} from '../lib/game/engine.ts';
import {setCollectionOwner} from '../lib/game/collection-owner.ts';
import {risingBoard,seenBoard,specialBoard} from '../lib/game/special-boards.ts';
import {inside} from './inside-language.ts';
import {fillJar,jarWord,jarWords,ownWords,parseJars,todaysChapters} from '../lib/game/word-jar.ts';

const grid=['BULUTX','XKALEM','XXXXXX','XXXXXX','XXXXXX','XXXXXX'].map(row=>[...row]);
const target={id:'k',label:'KALEM',text:'KALEM',group:0};
const board={size:6,grid,targets:[target],placements:[{...target,a:[1,1] as Cell,b:[1,5] as Cell}]};
const words=new Set(['BULUT','KALEM','KALE','ALEM','TULU']);
const rows=new Map<string,string>();
beforeEach(()=>{rows.clear();setCollectionOwner('');Object.assign(globalThis,{localStorage:{getItem:(k:string)=>rows.get(k)??null,setItem:(k:string,v:string)=>{rows.set(k,v);},removeItem:(k:string)=>{rows.delete(k);}}});});

describe('word jar',()=>{
 it('knows a real word that is not on the list, drawn either way',()=>{
  assert.equal(jarWord(board,[0,0],[0,4],words),'BULUT');assert.equal(jarWord(board,[0,4],[0,0],words),'BULUT');
 });
 it('leaves the list alone: neither a target nor a piece of one is a find',()=>{
  assert.equal(jarWord(board,[1,1],[1,5],words),null);assert.equal(jarWord(board,[1,1],[1,4],words),null);assert.equal(jarWord(board,[1,5],[1,2],words),null);
 });
 it('ignores crooked, short and meaningless lines',()=>{
  assert.equal(jarWord(board,[0,0],[1,4],words),null);assert.equal(jarWord(board,[0,0],[0,2],new Set(['BUL'])),null);assert.equal(jarWord(board,[2,0],[2,5],words),null);
 });
 it('keeps each word once, per player',()=>{
  assert.deepEqual(fillJar('BULUT'),{fresh:true,count:1});assert.deepEqual(fillJar('BULUT'),{fresh:false,count:1});assert.deepEqual(fillJar('KALE'),{fresh:true,count:2});
  assert.deepEqual(jarWords(),['BULUT','KALE']);setCollectionOwner('guest:b');assert.deepEqual(jarWords(),[]);setCollectionOwner('');assert.deepEqual(jarWords(),['BULUT','KALE']);
 });
 it('knows only words of the language that is played',()=>{
  const turkish=ownWords();
  const english=inside('en',`import {ownWords} from './lib/game/word-jar.ts';import {MAIN_JOURNEY} from './lib/game/main-journey.ts';import {journeyBoard} from './lib/game/content.ts';
   const words=ownWords(),own=new Set(MAIN_JOURNEY.flatMap(m=>journeyBoard(m.chapter).targets.map(t=>t.text)));console.log(JSON.stringify({count:words.size,stray:[...words].filter(w=>!own.has(w)),soru:words.has('SORU')}));`) as {count:number;stray:string[];soru:boolean};
  assert(turkish.has('SORU'));assert.equal(english.soru,false);assert(english.count>1200);assert.deepEqual(english.stray,[]);
 });
 it('survives broken storage',()=>{
  for(const raw of ['','[]','{"tr":7}','{"tr":["bulut",5,"<b>"]}','no'])assert.deepEqual(Object.values(parseJars(raw)).flat(),[]);
  Object.assign(globalThis,{localStorage:{getItem(){throw new Error('x');},setItem(){throw new Error('x');}}});assert.deepEqual(fillJar('BULUT'),{fresh:true,count:1});
 });
 it('has something to catch on about half of the published boards, and never a word of the list',()=>{
  const known=ownWords();assert(known.size>2500);let boards=0;
  for(const {chapter} of todaysChapters()){const b=journeyBoard(chapter),own=new Set(b.targets.map(t=>t.text));let found=false;
   for(let r=0;r<b.grid.length;r++)for(let c=0;c<b.grid[r]!.length;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]] as const)for(let k=3;k<8;k++){
    const end:Cell=[r+dr*k,c+dc*k];if(!isCell(end,b.size)||!exactLine([r,c],end,b.size))break;const w=jarWord(b,[r,c],end);if(w){found=true;assert(!own.has(w));}}
   if(found)boards++;}
  assert(boards>400,`${boards} boards`);
 });
 it('reads a balloon board as it lies on the screen, not as it was laid out',()=>{
  const known=ownWords();let boards=0,read=0;
  for(const {chapter} of todaysChapters()){
   if(specialBoard(chapter.id)!=='balon')continue;boards++;
   const b=journeyBoard(chapter),gone:string[]=[];
   for(const {id} of b.placements.slice(0,-1)){
    gone.push(id);const view=risingBoard(b,gone),seen=seenBoard(b,view,gone);
    for(let r=0;r<view.grid.length;r++)for(let c=0;c<view.grid[r]!.length;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]] as const)for(let k=3;k<8;k++){
     const end:Cell=[r+dr*k,c+dc*k];if(!isCell(end,b.size))break;
     const letters=Array.from({length:k+1},(_,i)=>view.grid[r+dr*i]?.[c+dc*i]||' ').join(''),word=jarWord(seen,[r,c],end,known);
     if(word){read++;assert(word===letters||word===[...letters].reverse().join(''),`${chapter.id} ${word} ${letters}`);}
     else if(known.has(letters)&&!b.targets.some(t=>t.text===letters))assert(seen.placements.some(p=>p.text.includes(letters)||[...p.text].reverse().join('').includes(letters)),`${chapter.id} ${letters}`);
    }
   }
  }
  assert(boards>20&&read>50,`${boards} boards, ${read} words`);
 });
});
