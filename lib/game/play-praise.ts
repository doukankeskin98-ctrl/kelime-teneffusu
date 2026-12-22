import {exactLine,type Cell,type Stroke,type WordAccent} from './engine.ts';

/** A chain lasts while each word is selected within PRAISE_WINDOW_MS of the previous one.
 * The centre praise is on screen for PRAISE_VISIBLE_MS unless the next selection starts first. */
export const PRAISE_WINDOW_MS=8000,PRAISE_VISIBLE_MS=1100;
const key=(a:Cell,b:Cell)=>[a.join(','),b.join(',')].sort().join(':');
export interface WordFacts {accent:WordAccent;letters:number}
/** The chain names its own climb; a plain first word rotates so a slow player never reads the same line twice in a row. */
export const FIRST_PRAISE=['Güzel!','Buldun!','İşte bu!'] as const;
export const CHAIN_PRAISE=['Harika!','Muhteşem!','Efsane!'] as const;
const HIDDEN=['Saklıyı buldun!','Saklı kelime!'] as const;
export const streakLabel=(count:number)=>`×${Number.isFinite(count)?Math.min(99,Math.max(0,Math.floor(count))):0}`;
const longPraise=(letters:number,shown:number)=>shown%2===0?'Uzun kelime!':`${letters} harf!`;
/** tier 1 = a single word, 2 = ×2 (Harika), 3 = ×3 (Muhteşem), 4 = ×4 and up (Efsane). Size and colour only, never points. */
export type ChainTier=1|2|3|4;
export const chainTier=(count:number):ChainTier=>count>=4?4:count>=3?3:count>=2?2:1;
export interface PraiseMoment {text:string;streak:number;tier:1|2|3|4;
 /** performance.now() time after which the next selection no longer extends the chain. */
 deadline:number}

/** Session-only decoration. A local gesture AND a confirmed word are required.
 * ACK/snapshot order does not matter; restored, optimistic and hint-assisted words earn nothing.
 * Every earned word is named: a hidden word, a long word, or the chain's climb (Güzel → Harika → Muhteşem → Efsane).
 * A wrong selection never breaks the chain ("Yanlış seçim ceza getirmez"); time, a hint or leaving does. */
export function playPraiseLedger(initial:readonly Stroke[]=[]){
 const seen=new Set(initial.map(s=>s.id)),pending=new Map<string,number>(),assisted=new Set<string>();
 let previous:number|undefined,count=0,hiddenShown=0,longShown=0,firstShown=0;
 const interrupt=()=>{pending.clear();previous=undefined;count=0;};
 return {
  interrupt,
  /** The running chain; 0 once time, a hint, leaving or an unearned word has broken it. */
  get streak(){return count;},
  assist(cell:Cell){assisted.add(cell.join(','));interrupt();},
  attempt(a:Cell,b:Cell,at:number,valid:boolean){
   if(!valid)return;
   // Bound memory even if a server never confirms an attempt.
   for(const [id,time] of pending)if(at-time>PRAISE_WINDOW_MS)pending.delete(id);
   pending.set(key(a,b),at);
  },
  confirm(strokes:readonly Stroke[],at:number,size:number,visible=true,terminal=false,facts?:(id:string)=>WordFacts|undefined):PraiseMoment|null{
   let moment:PraiseMoment|null=null;
   if(!visible||terminal)interrupt();
   for(const stroke of strokes){
    if(seen.has(stroke.id))continue;
    seen.add(stroke.id);
    const id=key(stroke.a,stroke.b),selectedAt=pending.get(id);pending.delete(id);
    const helped=exactLine(stroke.a,stroke.b,size)?.some(c=>assisted.has(c.join(',')));
    if(selectedAt===undefined||!visible||terminal||helped||at-selectedAt>PRAISE_WINDOW_MS){previous=undefined;count=0;continue;}
    count=previous!==undefined&&selectedAt>=previous&&selectedAt-previous<=PRAISE_WINDOW_MS?count+1:1;
    previous=selectedAt;
    const word=facts?.(stroke.id),tier=chainTier(count);
    // A hidden word is the rarest moment and is always named; a chain of three outranks a long word.
    const text=word?.accent==='hidden'?HIDDEN[hiddenShown++%HIDDEN.length]!
     :count>=3?CHAIN_PRAISE[tier-2]!
     :word?.accent==='long'?longPraise(word.letters,longShown++)
     :count===2?CHAIN_PRAISE[0]
     :FIRST_PRAISE[firstShown++%FIRST_PRAISE.length]!;
    moment={text,streak:count,tier,deadline:selectedAt+PRAISE_WINDOW_MS};
   }
   return moment;
  },
 };
}

/** The big praise is sized by its tier but never wider than 86% of the board: about .66 em per
 * upper-case glyph at weight 900 (measured on the game font, with its outline). */
export const PRAISE_TIER_PX=[32,35,38,42] as const;
export function praiseFontSize(text:string,tier:1|2|3|4,width:number){
 const chars=Math.max(1,[...text].length),room=Number.isFinite(width)&&width>0?width:340;
 const wanted=PRAISE_TIER_PX[Math.min(4,Math.max(1,tier))-1]!*Math.min(1,room/340);
 return Math.floor(Math.max(18,Math.min(wanted,room*.86/(chars*.66))));
}

/** Presentation only. The saved star award depends on hints, never on speed.
 * Pools are disjoint and picked by chapter number, so two chapters in a row never share a title
 * and nothing new is written to the save. */
const CHAPTER_PRAISE={
 quick3:['Müthiş!','Şahane!','Kusursuz!','Mükemmel!'],
 three:['Harika!','Bravo!','Çok güzel!'],
 two:['Çok iyi!','Tebrikler!','Güzel iş!'],
 one:['Bölümü tamamladın'],
} as const;
export function chapterPraise(stars:number,seconds:number,targets:number,chapterNumber=1){
 const quick=seconds<=10*Math.max(1,targets);
 const pool=stars>=3?(quick?CHAPTER_PRAISE.quick3:CHAPTER_PRAISE.three):stars===2?CHAPTER_PRAISE.two:CHAPTER_PRAISE.one;
 const n=Number.isSafeInteger(chapterNumber)&&chapterNumber>0?chapterNumber:1;
 return pool[(n-1)%pool.length]!;
}
