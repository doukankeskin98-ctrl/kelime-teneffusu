import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {chapterPraise,chainTier,playPraiseLedger,praiseFontSize,streakLabel,CHAIN_PRAISE,FIRST_PRAISE,PRAISE_TIER_PX,PRAISE_WINDOW_MS,type WordFacts} from '../lib/game/play-praise.ts';
import type {Stroke} from '../lib/game/engine.ts';
const stroke=(i:number):Stroke=>({id:String(i),a:[i,0],b:[i,3]});
const say=(m:{text:string}|null)=>m?.text??null;
function round(facts?:(id:string)=>WordFacts|undefined){const l=playPraiseLedger(),strokes:Stroke[]=[];return {l,strokes,accept(i:number,time:number){const s=stroke(i);l.attempt(s.a,s.b,time,true);strokes.push(s);return l.confirm(strokes,time,12,true,false,facts);}};}
it('requires a real local confirmation, ignores optimistic snapshots and consumes ACK exactly once',()=>{
 const r=round(),a=stroke(0),b=stroke(1);r.l.attempt(a.a,a.b,0,true);assert.equal(r.l.confirm([],0,12),null);
 assert.equal(say(r.l.confirm([a],100,12)),'Güzel!');r.l.attempt(b.b,b.a,2000,true);
 assert.equal(say(r.l.confirm([a,b],2200,12)),'Harika!');assert.equal(r.l.confirm([a,b],2300,12),null);
 r.l.attempt(b.a,b.b,2400,true);assert.equal(r.l.confirm([a,b],2500,12),null);
});
it('a rejected attempt earns nothing, and a retry keeps the chain',()=>{
 const r=round();r.accept(0,0);const b=stroke(1);r.l.attempt(b.a,b.b,1000,true);assert.equal(r.l.confirm(r.strokes,1200,12),null);
 assert.equal(say(r.accept(1,3000)),'Harika!');
});
it('does not praise restore, remote records, background ACK or delayed recovery',()=>{
 const a=stroke(0),b=stroke(1),l=playPraiseLedger([a]);l.attempt(b.a,b.b,100,true);l.interrupt();
 assert.equal(l.confirm([a,b],200,12),null);const c=stroke(2);l.attempt(c.a,c.b,300,true);
 assert.equal(l.confirm([a,b,c],PRAISE_WINDOW_MS+301,12),null);
 const r=round();r.accept(0,0);r.l.attempt(b.a,b.b,100,true);assert.equal(r.l.confirm([a,b],200,12,false),null);assert.equal(r.l.confirm([a,b],300,12),null);
});
it('climbs Güzel → Harika → Muhteşem → Efsane and stays at Efsane; tiers and deadlines follow the chain',()=>{
 const r=round(),moments=Array.from({length:7},(_,i)=>r.accept(i,i*2500)!);
 assert.deepEqual(moments.map(m=>m.text),['Güzel!','Harika!','Muhteşem!','Efsane!','Efsane!','Efsane!','Efsane!']);
 assert.deepEqual(moments.map(m=>m.streak),[1,2,3,4,5,6,7]);assert.deepEqual(moments.map(m=>m.tier),[1,2,3,4,4,4,4]);
 assert.deepEqual(moments.map(m=>m.deadline),moments.map((_,i)=>i*2500+PRAISE_WINDOW_MS));
});
it('a slow player is never shown the same first line twice in a row',()=>{
 const r=round(),lines=Array.from({length:6},(_,i)=>say(r.accept(i,i*9000)));
 assert.deepEqual(lines,[...FIRST_PRAISE,...FIRST_PRAISE]);for(let i=1;i<lines.length;i++)assert.notEqual(lines[i],lines[i-1]);
});
it('uses selection time rather than ACK time, and honours the exact eight-second boundary',()=>{
 for(const gap of [8000,8001]){const r=round();r.accept(0,0);assert.equal(r.accept(1,gap)!.streak,gap===8000?2:1);}
 const r=round();r.accept(0,0);const b=stroke(1);r.l.attempt(b.a,b.b,7000,true);assert.equal(say(r.l.confirm([stroke(0),b],11000,12)),'Harika!');
});
it('a hint and a terminal acceptance reset the chain; a wrong selection does not (no penalty for trying)',()=>{
 const r=round();r.accept(0,0);r.l.assist([1,0]);assert.equal(r.accept(1,1000),null);assert.equal(r.accept(2,2000)!.streak,1);assert.equal(r.accept(3,3000)!.streak,2);
 const wrong=round();wrong.accept(0,0);wrong.l.attempt([0,0],[1,2],1000,false);assert.equal(say(wrong.accept(1,2000)),'Harika!');
 const end=round();end.accept(0,0);const b=stroke(1);end.l.attempt(b.a,b.b,100,true);const saved=[stroke(0),b],before=JSON.stringify(saved);assert.equal(end.l.confirm(saved,100,12,true,true),null);assert.equal(JSON.stringify(saved),before);
 assert.equal(end.accept(2,200)!.streak,1,'after the terminal reset the next word starts a new chain');
});
describe('names the moment: hidden and long words',()=>{
 const facts=(map:Record<string,WordFacts>)=>(id:string)=>map[id];
 it('a hidden word is always named, outranking a long word and the chain, and the chain keeps counting',()=>{
  const r=round(facts({'0':{accent:'hidden',letters:5},'1':{accent:'hidden',letters:9},'2':{accent:null,letters:4},'3':{accent:'hidden',letters:4}}));
  assert.equal(say(r.accept(0,0)),'Saklıyı buldun!');assert.equal(say(r.accept(1,4000)),'Saklı kelime!');
  const third=r.accept(2,8000)!;assert.equal(third.text,'Muhteşem!');assert.equal(third.streak,3);
  assert.equal(say(r.accept(3,9000)),'Saklıyı buldun!');
 });
 it('a long word alternates two lines below ×3; from ×3 the chain wins',()=>{
  const r=round(facts({'0':{accent:'long',letters:8},'1':{accent:'long',letters:7},'2':{accent:'long',letters:9}}));
  assert.equal(say(r.accept(0,0)),'Uzun kelime!');assert.equal(say(r.accept(1,1000)),'7 harf!');assert.equal(say(r.accept(2,2000)),'Muhteşem!');
 });
 it('hidden or long words found with a hint, restored, or out of window earn nothing',()=>{
  const map={'0':{accent:'hidden' as const,letters:5},'1':{accent:'long' as const,letters:8}};
  const restored=playPraiseLedger([stroke(0)]);assert.equal(restored.confirm([stroke(0)],0,12,true,false,facts(map)),null);
  const helped=playPraiseLedger(),s=stroke(0);helped.assist([0,1]);helped.attempt(s.a,s.b,0,true);assert.equal(helped.confirm([s],10,12,true,false,facts(map)),null);
  const late=playPraiseLedger(),t=stroke(1);late.attempt(t.a,t.b,0,true);assert.equal(late.confirm([t],PRAISE_WINDOW_MS+1,12,true,false,facts(map)),null);
 });
});
describe('presentation sizes',()=>{
 it('tiers map to the ladder and the chain chip label is bounded',()=>{
  assert.deepEqual([1,2,3,4,9].map(chainTier),[1,2,3,4,4]);assert.equal(CHAIN_PRAISE.length,3);
  assert.deepEqual([2,12,250,-1,Number.NaN].map(streakLabel),['×2','×12','×99','×0','×0']);
 });
 it('every praise line stays within 86% of a 300 px board, bigger tiers never shrink a short line below a smaller tier',()=>{
  const lines=[...FIRST_PRAISE,...CHAIN_PRAISE,'Saklıyı buldun!','Saklı kelime!','Uzun kelime!','13 harf!'];
  for(const width of [270,300,340,400])for(const line of lines)for(const tier of [1,2,3,4] as const){
   const size=praiseFontSize(line,tier,width);assert.ok(size*[...line].length*.66<=width*.86||size===18,`${line} ${tier} ${width}`);assert.ok(size<=PRAISE_TIER_PX[tier-1]!);
  }
  assert.ok(praiseFontSize('Efsane!',4,340)>praiseFontSize('Güzel!',1,340));
  for(const bad of [0,-5,Number.NaN,Infinity])assert.ok(Number.isFinite(praiseFontSize('Harika!',2,bad)));
 });
});

it('selects chapter praise by saved stars and seconds per target',()=>{
 const labels=[chapterPraise(3,60,6),chapterPraise(3,61,6),chapterPraise(2,40,4),chapterPraise(2,41,4),chapterPraise(1,2,4)];
 assert.deepEqual(labels,['Müthiş!','Harika!','Çok iyi!','Çok iyi!','Bölümü tamamladın']);
 assert.equal(chapterPraise(1,90,4),labels[4]);
});
it('never shows the same praise on two chapters in a row, whatever the stars',()=>{
 const cases:[number,number,number][]=[[3,10,6],[3,600,6],[2,10,4],[2,600,4],[1,5,4]];
 for(let n=1;n<=312;n++)for(const a of cases)for(const b of cases){
  const x=chapterPraise(...a,n),y=chapterPraise(...b,n+1);
  if(x!=='Bölümü tamamladın')assert.notEqual(x,y,`${n}: ${a} → ${b}`);
 }
 assert.ok(!['Müthiş!','Şahane!','Kusursuz!','Mükemmel!','Harika!','Bravo!','Çok güzel!','Çok iyi!','Tebrikler!','Güzel iş!','Bölümü tamamladın'].some(t=>/keşif/i.test(t)));
 assert.equal(chapterPraise(3,5,6,0),chapterPraise(3,5,6,1),'invalid numbers fall back safely');
});
it('streak reports the running chain and drops to 0 when an unearned word resets it (the chip must follow)',()=>{
 const r=round();r.accept(0,0);r.accept(1,1000);assert.equal(r.l.streak,2);
 // A word confirmed with no local selection (restored, remote, optimistic) earns nothing and breaks the chain.
 const lone=stroke(9);assert.equal(r.l.confirm([...r.strokes,lone],1500,12),null);assert.equal(r.l.streak,0);
 assert.equal(r.accept(2,2000)!.streak,1);r.l.interrupt();assert.equal(r.l.streak,0);
});
