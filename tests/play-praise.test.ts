import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {chapterPraise,playPraiseLedger,PRAISE_WINDOW_MS,STREAK_MILESTONES,streakPraise,type WordFacts} from '../lib/game/play-praise.ts';
import type {Stroke} from '../lib/game/engine.ts';
const stroke=(i:number):Stroke=>({id:String(i),a:[i,0],b:[i,3]});
function round(){const l=playPraiseLedger(),strokes:Stroke[]=[];return {l,strokes,accept(i:number,time:number){const s=stroke(i);l.attempt(s.a,s.b,time,true);strokes.push(s);return l.confirm(strokes,time,12);}};}
it('requires two real local confirmations, ignores optimistic snapshots and consumes ACK exactly once',()=>{
 const r=round(),a=stroke(0),b=stroke(1);r.l.attempt(a.a,a.b,0,true);assert.equal(r.l.confirm([],0,12),null);
 assert.equal(r.l.confirm([a],100,12),null);r.l.attempt(b.b,b.a,2000,true);
 assert.equal(r.l.confirm([a,b],2200,12),'Seri ×2');assert.equal(r.l.confirm([a,b],2300,12),null);
 r.l.attempt(b.a,b.b,2400,true);assert.equal(r.l.confirm([a,b],2500,12),null);
});
it('allows a rejected attempt to be retried but never praises the rejection',()=>{
 const r=round();r.accept(0,0);const b=stroke(1);r.l.attempt(b.a,b.b,1000,true);assert.equal(r.l.confirm(r.strokes,1200,12),null);
 assert.equal(r.accept(1,3000),'Seri ×2');
});
it('does not praise restore, remote records, background ACK or delayed recovery',()=>{
 const a=stroke(0),b=stroke(1),l=playPraiseLedger([a]);l.attempt(b.a,b.b,100,true);l.interrupt();
 assert.equal(l.confirm([a,b],200,12),null);const c=stroke(2);l.attempt(c.a,c.b,300,true);
 assert.equal(l.confirm([a,b,c],PRAISE_WINDOW_MS+301,12),null);
 const r=round();r.accept(0,0);r.l.attempt(b.a,b.b,100,true);assert.equal(r.l.confirm([a,b],200,12,false),null);assert.equal(r.l.confirm([a,b],300,12),null);
});
it('bounds praise frequency: a chain is named at milestones, never twice inside the cooldown',()=>{
 const r=round(),messages=[];for(let i=0;i<12;i++){const message=r.accept(i,i*2500);if(message)messages.push(message);}
 assert.deepEqual(messages,['Seri ×2','Seri ×5','Seri ×8','Seri ×12']);
 const fast=round();assert.equal(fast.accept(0,0),null);assert.equal(fast.accept(1,100),'Seri ×2');for(let i=2;i<10;i++)assert.equal(fast.accept(i,100+i*100),null);
});
it('uses selection time rather than ACK time, and honours the exact eight-second boundary',()=>{
 for(const gap of [8000,8001]){const r=round();r.accept(0,0);assert.equal(r.accept(1,gap),gap===8000?'Seri ×2':null);}
 const r=round();r.accept(0,0);const b=stroke(1);r.l.attempt(b.a,b.b,7000,true);assert.equal(r.l.confirm([stroke(0),b],11000,12),'Seri ×2');
});
it('hint, wrong selection and terminal acceptance leave score/progress untouched and reset the chain',()=>{
 const r=round();r.accept(0,0);r.l.assist([1,0]);assert.equal(r.accept(1,1000),null);assert.equal(r.accept(2,2000),null);assert.equal(r.accept(3,3000),'Seri ×2');
 const wrong=round();wrong.accept(0,0);wrong.l.attempt([0,0],[1,2],1000,false);assert.equal(wrong.accept(1,2000),null);
 const end=round();end.accept(0,0);const b=stroke(1);end.l.attempt(b.a,b.b,100,true);const saved=[stroke(0),b],before=JSON.stringify(saved);assert.equal(end.l.confirm(saved,100,12,true,true),null);assert.equal(JSON.stringify(saved),before);
});
describe('names the moment: hidden and long words',()=>{
 const facts=(map:Record<string,WordFacts>)=>(id:string)=>map[id];
 function accented(map:Record<string,WordFacts>){const l=playPraiseLedger(),strokes:Stroke[]=[];return (i:number,time:number)=>{const s=stroke(i);l.attempt(s.a,s.b,time,true);strokes.push(s);return l.confirm(strokes,time,12,true,false,facts(map));};}
 it('a hidden word is praised on its own, and outranks both a long word and a chain',()=>{
  const play=accented({'0':{accent:'hidden',letters:5},'1':{accent:'hidden',letters:9},'2':{accent:null,letters:4}});
  assert.equal(play(0,0),'Saklıyı buldun!');assert.equal(play(1,4000),'Saklı kelime!');assert.equal(play(2,8000),'Seri ×3','the chain keeps counting through accented words');
 });
 it('a hidden word is named even inside the cooldown; the cooldown then restarts from it',()=>{
  const play=accented({'0':{accent:null,letters:4},'1':{accent:null,letters:4},'2':{accent:'hidden',letters:5},'3':{accent:null,letters:4},'4':{accent:'long',letters:8}});
  assert.equal(play(0,0),null);assert.equal(play(1,1000),'Seri ×2');assert.equal(play(2,2000),'Saklıyı buldun!');
  assert.equal(play(3,3000),null,'Seri ×4 is no milestone');assert.equal(play(4,5000),null,'a long word still waits out the cooldown');
 });
 it('a long word alternates two lines; a plain first word stays quiet',()=>{
  const play=accented({'0':{accent:null,letters:4},'1':{accent:'long',letters:8},'2':{accent:'long',letters:7}});
  assert.equal(play(0,0),null);assert.equal(play(1,9000),'Uzun kelime!');assert.equal(play(2,18000),'7 harf!');
 });
 it('a long word inside a 3+ chain shows the chain; a long word at ×2 shows the word',()=>{
  const play=accented({'0':{accent:null,letters:4},'1':{accent:'long',letters:8},'2':{accent:null,letters:4},'3':{accent:'long',letters:9}});
  assert.equal(play(0,0),null);assert.equal(play(1,1000),'Uzun kelime!');assert.equal(play(2,2000),null);assert.equal(play(3,6000),'9 harf!');
  const chain=accented({'0':{accent:null,letters:4},'1':{accent:null,letters:4},'2':{accent:'long',letters:8}});
  assert.equal(chain(0,0),null);assert.equal(chain(1,1000),'Seri ×2');assert.equal(chain(2,5000),'Seri ×3');
 });
 it('hidden or long words found with a hint, restored, or out of window earn nothing',()=>{
  const map={'0':{accent:'hidden' as const,letters:5},'1':{accent:'long' as const,letters:8}};
  const restored=playPraiseLedger([stroke(0)]);assert.equal(restored.confirm([stroke(0)],0,12,true,false,facts(map)),null);
  const helped=playPraiseLedger(),s=stroke(0);helped.assist([0,1]);helped.attempt(s.a,s.b,0,true);assert.equal(helped.confirm([s],10,12,true,false,facts(map)),null);
  const late=playPraiseLedger(),t=stroke(1);late.attempt(t.a,t.b,0,true);assert.equal(late.confirm([t],PRAISE_WINDOW_MS+1,12,true,false,facts(map)),null);
 });
 it('every line fits the feedback rail at 320 px (16 characters or fewer)',()=>{
  const lines=['Saklıyı buldun!','Saklı kelime!','Uzun kelime!',...Array.from({length:12},(_,i)=>`${i+2} harf!`),...STREAK_MILESTONES.map(streakPraise)];
  for(const line of lines)assert.ok([...line].length<=16,line);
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
