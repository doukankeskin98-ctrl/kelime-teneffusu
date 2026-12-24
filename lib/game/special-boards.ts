import {exactLine,type Cell,type Puzzle,type Stroke} from './engine.ts';
import {READING_BLOCKED} from './board-quality.ts';
import {PILOT} from '../i18n/pilot.ts';
import {isAuthoredRevision} from './authored-journey.ts';

/** Three boards that play differently. Only what the player sees changes: the answers, their
 * coordinates, the save and the stars are those of an ordinary chapter, so a chapter finished before
 * this existed stays finished and an older copy of the game reads the same save.
 * - fener: the board is dark; light follows the finger and stays on every found word.
 * - buz: some words are under ice; finding a word next to them breaks it. They can be drawn while frozen.
 * - balon: a found word flies off and the letters above it come down. */
export type SpecialBoard='fener'|'buz'|'balon';
/** What a play screen needs to know: the kind, where the answers lie, and the words it may not freeze. */
export interface SpecialPlay {kind:SpecialBoard;placements:Puzzle['placements'];keepOpen:ReadonlySet<string>}
/** One about every thirty chapters, each where its own story calls for it: the light goes out
 * in a haunted house, the ice comes with the winter storm, the balloons with a fair.
 * The first one waits in the third world, so a new player meets the surprise in the first days. */
const SPECIAL_CHAPTERS:Readonly<Record<string,SpecialBoard>>={
 'ozgun-okul-5':'balon',          // 17 school fair
 'ozgun-sokak-oyunlari-6':'fener', // 60 hide and seek
 'ozgun-film-atolyesi-6':'balon', // 78 opening night
 'kiyi-fener-4':'fener',          // 118 night by the lighthouse
 'doga-kamp-5':'buz',             // 137 the weather turns
 'kesif-yolculuk-4':'balon',      // 184 things that fly
 'ufuk-kamp-5':'fener',           // 221 by the camp fire
 'ufuk-fotograf-6':'fener',       // 270 the dark room
 'ufuk-gok-5':'balon',            // 299 lift-off
 'ufuk-kis-5':'buz',              // 311 shapes of ice
 'serengeti-goc-17':'balon',      // 349 balloon over the savannah
 'izlanda-ates-buz-19':'buz',     // 391
 'sahra-bin-yildiz-19':'fener',   // 411
 'bali-sabah-sisi-17':'balon',    // 449 kites
 'londra-bes-cayi-17':'fener',    // 469 the haunted house
 'rio-karnaval-19':'balon',       // 491 carnival night
 'alpler-ilk-kar-19':'buz',       // 511 the last metres to the top
 'nil-gun-batimi-18':'fener',     // 570 the light show
 'newyork-yilbasi-19':'balon',    // 591 the countdown
 'kapadokya-balon-19':'balon',    // 631
 'mercan-denizi-8':'fener',       // 640 the night dive
 'jaipur-renk-bayrami-12':'balon', // 664 kites on the roofs
 'yorunge-safak-16':'fener',      // 728 the emergency drill
 'norvec-uzun-gece-12':'buz',     // 764 from the steam into the ice
 'madagaskar-lemur-13':'fener',   // 805 eyes in the dark
 'meksika-kelebek-19':'balon',    // 851 thousands of butterflies take off
 'antarktika-beyaz-yaz-12':'buz', // 864 three thousand metres of ice
};
/** The trial languages keep the ids of the Turkish worlds, but every chapter tells its own story there. */
const TRIAL_CHAPTERS:Readonly<Record<string,SpecialBoard>>={
 'amsterdam-bahar-15':'balon',  // 15 King's Day
 'izlanda-ates-buz-10':'buz',   // 30 on the glacier
 'kyoto-sonbahar-18':'fener',   // 58 lanterns at dusk
 'serengeti-goc-11':'balon',    // 91 balloon at sunrise
 'mercan-denizi-18':'fener',    // 138 night dive
 'newyork-yilbasi-11':'buz',    // 151 ice skating
 'newyork-yilbasi-19':'balon',  // 159 Times Square at midnight
 'nil-gun-batimi-18':'fener',   // 178 under desert stars
};
const CHAPTERS=PILOT?TRIAL_CHAPTERS:SPECIAL_CHAPTERS;
export const specialBoard=(chapterId?:string):SpecialBoard|undefined=>chapterId?CHAPTERS[chapterId]:undefined;
/** Only the board of today's journey: a half played older board keeps the plain look it started with. */
export const chapterSpecial=(chapter?:{id:string;revision?:number|undefined}|null):SpecialBoard|undefined=>chapter&&isAuthoredRevision(chapter.id,chapter.revision)?specialBoard(chapter.id):undefined;
/** Said before the chapter is opened, so the player can look forward to it. */
export const SPECIAL_NAMES:Readonly<Record<SpecialBoard,string>>={fener:'Fener',buz:'Buz',balon:'Balon'};
export const specialChapterIds=Object.keys(CHAPTERS);

type Placed=Pick<Puzzle,'grid'|'size'|'placements'>;
const key=(r:number,c:number)=>r+','+c;
const cellsOf=(p:Pick<Stroke,'a'|'b'>,size:number):Cell[]=>exactLine(p.a,p.b,size)??[];

/* ---------- Buz ---------- */
const MOST_ICE=26;
/** Cells that start frozen. A frozen word always touches a word in the open, so the ice can always be
 * reached; a word whose letters are already kept from the player is never frozen as well. */
export function iceCells(board:Placed,keepOpen:ReadonlySet<string>=new Set()):Set<string>{
 const words=board.placements.map(p=>({id:p.id,cells:cellsOf(p,board.size)}));
 const near=(a:Cell[],b:Cell[])=>a.some(([r,c])=>b.some(([y,x])=>Math.abs(r-y)<=1&&Math.abs(c-x)<=1));
 const open=new Map(words.map(w=>[w.id,w])),frozen=new Set<string>();
 const covered=()=>{
  const free=new Set([...open.values()].flatMap(w=>w.cells.map(c=>key(...c))));
  return new Set(words.filter(w=>frozen.has(w.id)).flatMap(w=>w.cells.map(c=>key(...c))).filter(c=>!free.has(c)));
 };
 for(const word of words.filter(w=>!keepOpen.has(w.id)).sort((a,b)=>b.cells.length-a.cells.length)){
  if(frozen.size>=Math.floor(words.length/2))break;
  open.delete(word.id);frozen.add(word.id);
  const reachable=words.filter(w=>frozen.has(w.id)).every(w=>[...open.values()].some(o=>near(w.cells,o.cells)));
  if(!reachable||covered().size>MOST_ICE){frozen.delete(word.id);open.set(word.id,word);}
 }
 // Loose letters between two frozen ones freeze as well: the ice reads as sheets, not as a trace of the word.
 const ice=covered(),answers=new Set(words.flatMap(w=>w.cells.map(c=>key(...c)))),core=new Set(ice);
 for(let r=0;r<board.grid.length;r++)for(let c=0;c<board.grid[r]!.length;c++){
  if(answers.has(key(r,c))||ice.size>=MOST_ICE)continue;
  let beside=0;for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)if(core.has(key(y,x)))beside++;
  if(beside>=2)ice.add(key(r,c));
 }
 return ice;
}
/** The ice that is still there: every found word breaks what lies on it and right beside it,
 * and a word reached that way is free from end to end. */
export function iceLeft(board:Placed,frozen:ReadonlySet<string>,found:readonly string[]):Set<string>{
 const ids=new Set(found);
 if(board.placements.every(p=>ids.has(p.id)))return new Set();
 const left=new Set(frozen);
 for(const p of board.placements)if(ids.has(p.id))for(const [r,c] of cellsOf(p,board.size))
  for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)left.delete(key(y,x));
 // Ice breaks as a sheet: a word with one letter in the open comes free whole, and so does a word crossing it.
 const waiting=board.placements.filter(p=>!ids.has(p.id)).map(p=>cellsOf(p,board.size).map(c=>key(...c)));
 for(let broke=true;broke;){broke=false;for(const cells of waiting)if(cells.some(c=>left.has(c))&&cells.some(c=>frozen.has(c)&&!left.has(c))){for(const c of cells)left.delete(c);broke=true;}}
 return left;
}

/* ---------- Balon ---------- */
export interface RisingBoard {
 grid:string[][];
 /** Where a letter of the original board is now; nothing once it has flown off. */
 toView:(cell:Cell)=>Cell|null;
 /** The original cell of the letter shown here; nothing for open sky. */
 fromView:(cell:Cell)=>Cell|null;
 /** How many rows a shown letter came down since the previous word. */
 fell:ReadonlyMap<string,number>;
}
const DIRECTIONS=[[0,1],[1,0],[1,1],[1,-1]] as const;
/** The board after these words flew off, in the order they were found. Words still to be found are
 * rigid (crossing words move together), so each stays one straight line whatever the order; loose
 * letters fall alone. Down is always down on the screen, also on a turned board. */
export function risingBoard(board:Placed,found:readonly string[],turned=false):RisingBoard{
 const rows=board.grid.length,columns=board.grid[0]?.length??0,down=turned?-1:1;
 const at:(Cell|null)[][]=board.grid.map((row,r)=>row.map((_,c):Cell=>[r,c]));
 const words=new Map(board.placements.map(p=>[p.id,cellsOf(p,board.size).map(c=>key(...c))]));
 const inside=(r:number,c:number)=>r>=0&&r<rows&&c>=0&&c<columns;
 let fell=new Map<string,number>();
 const settle=()=>{
  // Words that share a letter are one piece; every other letter is a piece of its own.
  const owner=new Map<string,string>(),join=(from:string,to:string)=>{for(const [cell,id] of owner)if(id===from)owner.set(cell,to);};
  for(const [id,cells] of words){const met=new Set(cells.map(c=>owner.get(c)).filter(x=>x!==undefined));for(const other of met)join(other,id);for(const c of cells)owner.set(c,id);}
  const pieces=new Map<string,Cell[]>();
  const collect=()=>{pieces.clear();for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(!cell)continue;const id=owner.get(key(...cell))??'·'+key(...cell);const list=pieces.get(id);if(list)list.push([r,c]);else pieces.set(id,[[r,c]]);}};
  const start=new Map<string,number>();for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(cell)start.set(key(...cell),r);}
  for(let moved=true;moved;){
   moved=false;collect();
   for(const cells of [...pieces.values()].sort((a,b)=>down*(Math.max(...b.map(([r])=>down*r))-Math.max(...a.map(([r])=>down*r)))*down)){
    const own=new Set(cells.map(c=>key(...c)));
    if(!cells.every(([r,c])=>inside(r+down,c)&&(own.has(key(r+down,c))||!at[r+down]![c])))continue;
    const letters=cells.map(([r,c])=>at[r]![c]!);
    for(const [r,c] of cells)at[r]![c]=null;
    cells.forEach(([r,c],i)=>{at[r+down]![c]=letters[i]!;});
    moved=true;
   }
  }
  fell=new Map();
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(!cell)continue;const by=Math.abs(r-start.get(key(...cell))!);if(by)fell.set(key(r,c),by);}
 };
 /** Fallen loose letters meet new neighbours: one that would complete a banned word flies off too. */
 const clean=()=>{
  const kept=new Set([...words.values()].flat());
  for(const [dr,dc] of DIRECTIONS)for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
   if(inside(r-dr,c-dc))continue;
   const line:Cell[]=[];for(let y=r,x=c;inside(y,x);y+=dr,x+=dc)line.push([y,x]);
   for(const part of [line,[...line].reverse()]){
    const text=part.map(([y,x])=>{const cell=at[y]![x];return cell?board.grid[cell[0]]![cell[1]]!:' ';}).join('');
    for(const term of READING_BLOCKED)for(let i=text.indexOf(term);i>=0;i=text.indexOf(term,i+1)){
     const loose=part.slice(i,i+term.length).find(([y,x])=>{const cell=at[y]![x];return cell&&!kept.has(key(...cell));});
     if(loose){at[loose[0]]![loose[1]]=null;fell.delete(key(...loose));return true;}
    }
   }
  }
  return false;
 };
 for(const id of found){
  const cells=words.get(id);if(!cells)continue;
  words.delete(id);
  const needed=new Set([...words.values()].flat());
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(cell&&cells.includes(key(...cell))&&!needed.has(key(...cell)))at[r]![c]=null;}
  settle();
  while(clean()){/* one letter at a time */}
 }
 const place=new Map<string,Cell>();for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(cell)place.set(key(...cell),[r,c]);}
 return {grid:at.map(row=>row.map(cell=>cell?board.grid[cell[0]]![cell[1]]!:'')),toView:([r,c])=>place.get(key(r,c))??null,fromView:([r,c])=>at[r]?.[c]??null,fell};
}
