import type {ChainTier} from './play-praise.ts';

/** The candy shell over a found word: it cracks letter by letter with the wave, then breaks on the
 * thunk and its pieces fall. Presentation only: no word, point, star or reward depends on it.
 * Everything here is a pure function of time, so a dropped frame never changes where a piece is. */
export type Point=readonly [number,number];
export interface Shard {
 /** Where the piece starts and how fast it leaves, in pixels and pixels per second. */
 x:number;y:number;vx:number;vy:number;
 /** Starting angle and spin (radians, radians per second). */
 angle:number;spin:number;
 /** Corner points around the piece's own middle. */
 shape:readonly Point[];
 tone:'ink'|'light'|'deep'|'gold';
 life:number;
}
/** Never more than this many pieces from one word, however long it is or however long the chain. */
export const MAX_WORD_SHARDS=48;
/** Pieces of every bar in the chapter's closing chain, together. */
export const MAX_FINALE_SHARDS=150;
export const CRACK_GROW_MS=110,FLASH_MS=110,RING_MS=340,SHARD_LIFE_MS=[520,820] as const;
const PER_LETTER:Record<ChainTier,number>={1:3,2:4,3:5,4:6};
const DRAG=2.8,GRAVITY_CELLS=32;

/** Small seeded generator: the same word on the same board always breaks the same way. */
export function seededRandom(seed:string){
 let h=2166136261;for(const c of seed)h=Math.imul(h^c.codePointAt(0)!,16777619)>>>0;
 return ()=>{h=(h+0x6d2b79f5)>>>0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
}
const splinter=(size:number,next:()=>number):Point[]=>{
 const corners=next()<.45?3:4,turn=next()*Math.PI*2;
 return Array.from({length:corners},(_,i)=>{const a=turn+(i+(next()-.5)*.55)*2*Math.PI/corners,r=size*(.62+next()*.5);return [Math.cos(a)*r,Math.sin(a)*r*.82] as const;});
};

/** `cells` are the letter centres on screen, `cell` the width of one square. */
export function wordShards({cells,cell,tier=1,special=false,limit=MAX_WORD_SHARDS,seed}:{cells:readonly Point[];cell:number;tier?:ChainTier;special?:boolean;limit?:number;seed:string}):Shard[]{
 const n=cells.length;
 if(n<2||!(cell>0)||!(limit>0))return [];
 const next=seededRandom(seed),[x1,y1]=cells[0]!,[x2,y2]=cells[n-1]!,length=Math.hypot(x2-x1,y2-y1)||1;
 const along:Point=[(x2-x1)/length,(y2-y1)/length],count=Math.min(Math.floor(limit),MAX_WORD_SHARDS,n*(PER_LETTER[tier]+(special?1:0)));
 const power=1+(tier-1)*.12+(special?.12:0);
 return Array.from({length:count},(_,i)=>{
  // Walk the letters round and round, so a short budget still breaks the whole bar. The first round
  // is the shell itself (one large, slower piece per letter), the rest are the chips it throws.
  const [cx,cy]=cells[i%n]!,side=i%2?1:-1,across=side*(.12+next()*.26)*cell,drift=(next()-.5)*.8*cell;
  const speed=(i<n?3.4+next()*2.6:4.6+next()*5)*cell*power,spread=(next()-.5)*1.7;
  // Away from the bar on its own side, fanned out, with a lift so the pieces arc before they fall.
  const nx=-along[1]*side,ny=along[0]*side,dx=nx*Math.cos(spread)-ny*Math.sin(spread),dy=nx*Math.sin(spread)+ny*Math.cos(spread);
  const tone=special&&i%3===0||tier>=3&&i%5===0?'gold':(['ink','light','ink','deep'] as const)[i%4]!;
  return {x:cx+along[0]*drift-along[1]*across,y:cy+along[1]*drift+along[0]*across,vx:dx*speed,vy:dy*speed-3.2*cell,
   angle:next()*Math.PI*2,spin:(next()-.5)*16,shape:splinter((i<n?.24+next()*.12:.13+next()*.13)*cell*(special?1.08:1),next),tone,
   life:SHARD_LIFE_MS[0]+next()*(SHARD_LIFE_MS[1]-SHARD_LIFE_MS[0])};
 });
}

/** A piece `ms` after the break: air slows it, gravity takes it, the last third fades. */
export function shardPose(shard:Shard,ms:number,cell:number){
 if(ms<0||ms>=shard.life)return null;
 const t=ms/1000,slide=(1-Math.exp(-DRAG*t))/DRAG,left=1-ms/shard.life;
 return {x:shard.x+shard.vx*slide,y:shard.y+shard.vy*slide+GRAVITY_CELLS*cell*t*t/2,angle:shard.angle+shard.spin*t,
  scale:.55+.45*Math.min(1,left*1.8),alpha:Math.min(1,left*3)};
}

/** The crack that opens in the gap after a letter, in the word's own direction: x runs along the bar
 * from the middle of the gap, y across it. One jagged line crosses the bar and two short branches
 * leave it near the edges, so the glass breaks between the letters and never strikes one through. */
export function crackLines(cell:number,seed:string):readonly (readonly Point[])[]{
 const next=seededRandom(seed),side=next()<.5?-1:1,at=(x:number,y:number):Point=>[side*x*cell,y*cell];
 const upper=at(.05+next()*.08,-.15-next()*.06),lower=at(-.04-next()*.08,.12+next()*.07);
 return [[at(-.02-next()*.06,-.42),upper,lower,at(.03+next()*.06,.42)],[upper,at(.2+next()*.05,-.34-next()*.05)],[lower,at(-.2-next()*.05,.33+next()*.05)]];
}

/** Closing chain: every word found earlier breaks once more, in the order it was found, right after
 * the last word. The whole run always takes the same short time, however many words there are. */
export const FINALE_START_MS=70,FINALE_SPAN_MS=360,FINALE_STEP_MAX_MS=60;
export function finaleDelays(words:number){
 const n=Number.isFinite(words)?Math.max(0,Math.floor(words)):0;
 const step=n>1?Math.min(FINALE_STEP_MAX_MS,FINALE_SPAN_MS/(n-1)):0;
 return Array.from({length:n},(_,i)=>Math.round(FINALE_START_MS+i*step));
}

/** The board itself as a sheet of glass: an uneven grid of pieces that together cover it exactly. */
export function sheetPieces(width:number,height:number,columns:number,rows:number,seed:string):readonly (readonly Point[])[]{
 if(!(width>0)||!(height>0)||columns<1||rows<1)return [];
 const next=seededRandom(seed),w=width/columns,h=height/rows,corner:Point[][]=[];
 for(let r=0;r<=rows;r++){corner[r]=[];for(let c=0;c<=columns;c++)corner[r]![c]=[c*w+(c&&c<columns?(next()-.5)*w*.62:0),r*h+(r&&r<rows?(next()-.5)*h*.62:0)];}
 const pieces:Point[][]=[];
 for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
  const a=corner[r]![c]!,b=corner[r]![c+1]!,d=corner[r+1]![c+1]!,e=corner[r+1]![c]!;
  if(next()<.5)pieces.push([a,b,d],[a,d,e]);else pieces.push([a,b,e],[b,d,e]);
 }
 return pieces;
}
