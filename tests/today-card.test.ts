import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {emptyProgress,type Progress} from '../lib/game/progress.ts';
import {mainJourneyChapters,mainJourneyState} from '../lib/game/main-journey.ts';
import {journeyGoal} from '../lib/game/achievement-view.ts';
import {LETTER_HOUR,swallowLetters,todayCard} from '../lib/game/today.ts';

const NOON=new Date(2026,11,23,12).getTime();
const played=(n:number):Progress=>{const p=emptyProgress();
 for(const item of mainJourneyChapters(p).slice(0,n))p.saves['route:'+item.chapter.id]={strokes:[],found:[],hints:0,elapsed:30,complete:true,stars:3,revision:item.chapter.revision} as unknown as Progress['saves'][string];
 return p;};
const withDays=(p:Progress,days:string[],opened:string[]=[]):Progress=>({...p,calendar:{days,opened,spent:[]}});
const range=(from:number,to:number)=>Array.from({length:to-from+1},(_,i)=>`2026-12-${String(from+i).padStart(2,'0')}`);

describe('what the phone shows while the game is closed',()=>{
 it('names the same world, chapter and sticker as the home screen, at every point of the journey',()=>{
  const total=mainJourneyChapters(emptyProgress()).length;
  for(const n of [0,1,5,6,17,140,311,312,320,331,332,500,total-1]){
   const p=played(n),card=todayCard(p,NOON),current=mainJourneyState(p).current!,goal=journeyGoal(p,current.chapter.id)!;
   assert.equal(card.world,goal.state.expedition.title,`${n}`);assert.equal(card.number,current.number,`${n}`);
   assert.equal(card.done,goal.state.completed);assert.equal(card.total,goal.state.total);
   if(goal.earned){assert.equal(card.piece,null);assert.equal(card.left,0);}
   else{assert.equal(card.piece,goal.piece);assert(card.left>=1&&card.left<=card.total,`${n}: ${card.left}`);assert.equal(card.line,`${goal.piece} için ${card.left} bölüm kaldı`);}
  }
 });
 it('still has something true to say after the very last chapter, and sends no letters about chapters',()=>{
  const p=played(mainJourneyChapters(emptyProgress()).length),card=todayCard(p,NOON);
  assert.equal(card.number,null);assert.equal(card.piece,null);assert.equal(card.done,card.total);assert.equal(card.line,'Bütün dünyaları gezdin');
  assert.deepEqual(swallowLetters(p,NOON),[]);
 });
 it('carries the stamps of this month and the last one only, never a day still to come',()=>{
  const p=withDays(played(3),['2026-10-30','2026-11-01','2026-11-30','2026-12-01','2026-12-22','2026-12-29'],['2026-10:5','2026-11:5','2026-12:5']);
  const card=todayCard(p,NOON);assert.deepEqual(card.days,['2026-11-01','2026-11-30','2026-12-01','2026-12-22']);assert.deepEqual(card.opened,['2026-11:5','2026-12:5']);
  assert.deepEqual(Object.keys(card).sort(),['chests','days','done','focus','left','line','number','opened','piece','scene','total','v','world'],'nothing else leaves the save');
 });
});
describe('the swallow\'s letters',()=>{
 it('writes at most three, further and further apart, then stays silent',()=>{
  for(const n of [1,4,40,313,325]){const letters=swallowLetters(played(n),NOON);assert(letters.length>=2&&letters.length<=3);
  assert.deepEqual(letters.map(l=>new Date(l.at).getDate()).filter(d=>![23,25,29].includes(d)),[]);assert.equal(new Date(letters[0]!.at).getDate(),23);assert.equal(new Date(letters.at(-1)!.at).getDate(),29);
  for(const l of letters){assert.equal(new Date(l.at).getHours(),LETTER_HOUR);assert.equal(l.title,'Kırlangıçtan mektup');assert(l.at>NOON);assert(l.body.length<=110,l.body);}
  assert.equal(new Set(letters.map(l=>l.body)).size,letters.length,'never the same sentence twice');}
 });
 it('leaves a day alone once it is played, and an evening that is nearly here',()=>{
  assert.equal(new Date(swallowLetters(withDays(played(4),['2026-12-23']),NOON)[0]!.at).getDate(),24);
  assert.equal(new Date(swallowLetters(played(4),new Date(2026,11,23,18,1).getTime())[0]!.at).getDate(),24);
  assert.equal(new Date(swallowLetters(played(4),new Date(2026,11,23,17,59).getTime())[0]!.at).getDate(),23);
 });
 it('promises a chest only when one more day really opens it',()=>{
  const first=(days:string[],opened:string[]=[])=>swallowLetters(withDays(played(40),days,opened),NOON)[0]!.body;
  assert.equal(first(range(1,4)),'Bugün bir bölüm bitirirsen yol sandığın açılır.');
  assert.notEqual(first(range(1,3)),'Bugün bir bölüm bitirirsen yol sandığın açılır.');
  assert.equal(first(range(1,5)),'Yol sandığın açılmayı bekliyor.');
  assert.notEqual(first(range(1,5),['2026-12:5']),'Yol sandığın açılmayı bekliyor.');
  // The last evening of the month: tomorrow the stamps start from zero, so the old count promises nothing.
  const eve=swallowLetters(withDays(played(40),[...range(1,3),'2026-12-31']),new Date(2026,11,31,12).getTime())[0]!;
  assert.equal(new Date(eve.at).getMonth(),0);assert(!eve.body.includes('sandığın'));
 });
 it('names a sticker only when it is within three chapters and never uses a pushing tone',()=>{
  for(let n=0;n<60;n++){const p=played(312+n),card=todayCard(p,NOON),letters=swallowLetters(p,NOON);
   for(const l of letters){assert.doesNotMatch(l.body,/kaçırma|son şans|hemen|!|gel oyna/i);if(card.piece&&l.body.includes(card.piece))assert(card.left<=3,l.body);}}
 });
});
