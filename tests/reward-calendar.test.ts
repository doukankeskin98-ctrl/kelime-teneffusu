import {it} from 'node:test';
import assert from 'node:assert/strict';
import {cleanCalendar,mergeCalendar,recordPlayDay,monthChests,readyChests,openChest,giftHints,spendGiftHint,type RewardCalendar} from '../lib/game/reward-calendar.ts';
import {normalizeProgress,mergeProgress,emptyProgress,PROGRESS_KEY,loadProgress} from '../lib/game/progress.ts';
import {PROGRESS_MAX_BYTES} from '../lib/game/progress-limits.ts';

const days=(n:number,month='2026-12')=>Array.from({length:n},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
const cal=(d:string[],opened:string[]=[],spent:string[]=[]):RewardCalendar=>({days:d,opened,spent});

it('rejects broken input instead of trusting it',()=>{
 for(const raw of [null,undefined,0,'x',[],[1],{days:'2026-12-01'},{days:[],opened:[],spent:[]}])assert.equal(cleanCalendar(raw),undefined);
 const c=cleanCalendar({days:['2026-12-01','2026-12-01','2026-02-30','2025-12-31','2100-01-01','12/01/2026',42,null],opened:['2026-12:5','2026-12:7','2026-13:5','x',5],spent:['2026-12:5#1','2026-12:5#2','2026-12:10#1','2026-12:5','g'+'a'.repeat(20),'<script>',{}]})!;
 assert.deepEqual(c.days,['2026-12-01']);
 assert.deepEqual(c.opened,['2026-12:5']);
 assert.deepEqual(c.spent,['2026-12:5#1'],'only a real slot of an opened chest counts as a spend');
});
it('merges two devices by union, so no stamp, chest or spent hint is lost',()=>{
 const a=cal(['2026-12-01','2026-12-03'],['2026-11:5'],['2026-11:5#1']),b=cal(['2026-12-02','2026-12-03'],['2026-12:5'],['2026-12:5#1']);
 const m=mergeCalendar(a,b)!;
 assert.deepEqual(m.days,['2026-12-01','2026-12-02','2026-12-03']);
 assert.deepEqual(m.opened,['2026-11:5','2026-12:5']);
 assert.deepEqual(m.spent,['2026-11:5#1','2026-12:5#1']);
 assert.deepEqual(mergeCalendar(m,a),m,'merge is idempotent');
 assert.equal(mergeCalendar(undefined,undefined),undefined);
});
it('stamps a day once and ignores invalid days',()=>{
 const one=recordPlayDay(undefined,'2026-12-10')!;assert.deepEqual(one.days,['2026-12-10']);
 assert.equal(recordPlayDay(one,'2026-12-10'),one,'same day returns the same object');
 assert.equal(recordPlayDay(one,'2026-12-32'),one);
});
it('opens a chest only when this month has enough stamps, once',()=>{
 const four=cal(days(4));assert.equal(readyChests(four,'2026-12-10').length,0);
 assert.equal(openChest(four,'2026-12:5','2026-12-10'),four);
 const five=cal(days(5));const opened=openChest(five,'2026-12:5','2026-12-10')!;
 assert.deepEqual(opened.opened,['2026-12:5']);assert.equal(giftHints(opened),1);
 assert.equal(openChest(opened,'2026-12:5','2026-12-10'),opened,'already opened');
 assert.equal(openChest(five,'2026-12:10','2026-12-10'),five,'10-day chest needs 10 stamps');
 assert.equal(openChest(five,'2026-11:5','2026-12-10'),five,'a past month cannot be opened from this month');
 const lastMonth=cal(days(20,'2026-11'));assert.equal(readyChests(lastMonth,'2026-12-01').length,0,'stamps do not carry into a new month');
 const full=cal(days(20));assert.deepEqual(monthChests(full,'2026-12').map(c=>c.ready),[true,true,true,true]);
 let all:RewardCalendar|undefined=full;for(const c of monthChests(full,'2026-12'))all=openChest(all,c.id,'2026-12-20');
 assert.equal(giftHints(all),7);
});
it('spends gift hints only from a positive balance, oldest slot first',()=>{
 const c=openChest(cal(days(5)),'2026-12:5','2026-12-06')!;
 const spent=spendGiftHint(c)!;assert.deepEqual(spent.spent,['2026-12:5#1']);assert.equal(giftHints(spent),0);
 assert.equal(spendGiftHint(spent),spent,'empty balance cannot go negative');
 assert.equal(spendGiftHint(undefined),undefined);
 // Two offline devices both spending the last hint use the same slot: union keeps one spend, balance 0.
 const both=mergeCalendar(spendGiftHint(c),spendGiftHint(c))!;assert.equal(giftHints(both),0);assert.deepEqual(both.spent,['2026-12:5#1']);
 let all:RewardCalendar|undefined=cal(days(20));for(const ch of monthChests(all,'2026-12'))all=openChest(all,ch.id,'2026-12-20');
 for(let i=0;i<3;i++)all=spendGiftHint(all);
 assert.deepEqual(all!.spent,['2026-12:10#1','2026-12:15#1','2026-12:5#1'].sort());assert.equal(giftHints(all),4);
});
it('keeps the balance exact over years of play and bounds the save size',()=>{
 // Ten years: every month 20 stamps, all chests opened, all but one hint spent.
 let c:RewardCalendar|undefined;
 for(let y=2026;y<2036;y++)for(let m=1;m<=12;m++){
  const month=`${y}-${String(m).padStart(2,'0')}`;c=cleanCalendar({days:[...(c?.days??[]),...days(20,month)],opened:c?.opened??[],spent:c?.spent??[]});
  for(const ch of monthChests(c,month))c=openChest(c,ch.id,`${month}-20`);
  while(giftHints(c)>1)c=spendGiftHint(c);
  assert.equal(giftHints(c),1,`balance stays exact in ${month}`);
 }
 assert.equal(new Set(c!.opened.map(id=>id.slice(0,7))).size,24,'only the last 24 months of chests are kept');
 assert.ok(c!.spent.every(id=>c!.opened.includes(id.split('#')[0]!)),'trimmed months take their spends with them');
 const bytes=new TextEncoder().encode(JSON.stringify(c)).length;
 assert.ok(bytes<8000,`a full calendar stays small (${bytes} bytes)`);assert.ok(bytes<PROGRESS_MAX_BYTES/20);
});
it('old saves without a calendar load unchanged and gain no field',()=>{
 const old={...emptyProgress(),tutorialDone:true,days:['2026-12-01'],saves:{}};
 const loaded=normalizeProgress(JSON.parse(JSON.stringify(old)));
 assert.equal('calendar' in loaded,false);assert.equal(loaded.tutorialDone,true);assert.deepEqual(loaded.days,['2026-12-01']);
 assert.equal(PROGRESS_KEY,'kelime-teneffusu-v2');
 assert.equal('calendar' in loadProgress(null),false);
});
it('server merge keeps calendar from both sides, and an old client cannot erase it',()=>{
 const withCal={...emptyProgress(),calendar:cal(['2026-12-01'],[],[])};
 const oldClient=emptyProgress();
 assert.deepEqual(mergeProgress(withCal,oldClient).calendar,withCal.calendar,'old 0.9.0 upload without calendar keeps the server copy');
 const other={...emptyProgress(),calendar:cal(['2026-12-02'])};
 assert.deepEqual(mergeProgress(withCal,other).calendar?.days,['2026-12-01','2026-12-02']);
 const hostile=normalizeProgress({...emptyProgress(),calendar:{days:['nope'],opened:['2026-12:99'],spent:[1]}});
 assert.equal('calendar' in hostile,false);
});
