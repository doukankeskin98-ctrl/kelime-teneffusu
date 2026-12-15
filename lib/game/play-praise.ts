import {exactLine,type Cell,type Stroke,type WordAccent} from './engine.ts';

export const PRAISE_WINDOW_MS=8000,PRAISE_COOLDOWN_MS=4000,PRAISE_VISIBLE_MS=1240;
/** Chains are praised at milestones only, so a fast player sees the count climb, not a banner per word. */
export const STREAK_MILESTONES=[2,3,5,8,12] as const;
const key=(a:Cell,b:Cell)=>[a.join(','),b.join(',')].sort().join(':');
export interface WordFacts {accent:WordAccent;letters:number}
const HIDDEN=['Saklıyı buldun!','Saklı kelime!'] as const;
export const streakPraise=(count:number)=>`Seri ×${count}`;
const longPraise=(letters:number,shown:number)=>shown%2===0?'Uzun kelime!':`${letters} harf!`;

/** Session-only decoration. A local gesture AND a confirmed word are required.
 * ACK/snapshot order does not matter; restored, optimistic and hint-assisted words earn nothing.
 * The text names what just happened (a hidden word, a long word, a chain), never a generic "well done". */
export function playPraiseLedger(initial:readonly Stroke[]=[]){
 const seen=new Set(initial.map(s=>s.id)),pending=new Map<string,number>(),assisted=new Set<string>();
 let previous:number|undefined,lastPraise=-Infinity,count=0,hiddenShown=0,longShown=0;
 const interrupt=()=>{pending.clear();previous=undefined;count=0;};
 return {
  interrupt,
  assist(cell:Cell){assisted.add(cell.join(','));interrupt();},
  attempt(a:Cell,b:Cell,at:number,valid:boolean){
   if(!valid){interrupt();return;}
   // Bound memory even if a server never confirms an attempt.
   for(const [id,time] of pending)if(at-time>PRAISE_WINDOW_MS)pending.delete(id);
   pending.set(key(a,b),at);
  },
  confirm(strokes:readonly Stroke[],at:number,size:number,visible=true,terminal=false,facts?:(id:string)=>WordFacts|undefined):string|null{
   let praise:string|null=null;
   if(!visible||terminal)interrupt();
   for(const stroke of strokes){
    if(seen.has(stroke.id))continue;
    seen.add(stroke.id);
    const id=key(stroke.a,stroke.b),selectedAt=pending.get(id);pending.delete(id);
    const helped=exactLine(stroke.a,stroke.b,size)?.some(c=>assisted.has(c.join(',')));
    if(selectedAt===undefined||!visible||terminal||helped||at-selectedAt>PRAISE_WINDOW_MS){previous=undefined;count=0;continue;}
    count=previous!==undefined&&selectedAt>=previous&&selectedAt-previous<=PRAISE_WINDOW_MS?count+1:1;
    previous=selectedAt;
    const word=facts?.(stroke.id);
    // A hidden word is the rarest moment: it is named even right after another praise.
    if(word?.accent!=='hidden'&&selectedAt-lastPraise<PRAISE_COOLDOWN_MS)continue;
    const milestone=(STREAK_MILESTONES as readonly number[]).includes(count);
    const text=word?.accent==='hidden'?HIDDEN[hiddenShown++%HIDDEN.length]!
     :milestone&&count>=3?streakPraise(count)
     :word?.accent==='long'?longPraise(word.letters,longShown++)
     :milestone?streakPraise(count):null;
    if(text){praise=text;lastPraise=selectedAt;}
   }
   return praise;
  },
 };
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
