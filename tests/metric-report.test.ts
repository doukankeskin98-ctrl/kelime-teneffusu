import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {metricReport,ENOUGH_STARTS} from '../lib/game/metric-report.ts';
const row=(event:string,bucket:string,count:number,day='2026-12-20')=>({day,event,bucket,count});
describe('owner metric report',()=>{
 it('ranks the chapters where players stop and ignores chapters with too few starts',()=>{
  const r=metricReport([row('chapter_start','n1',40),row('chapter_finish','n1',38),row('chapter_start','n7',30,'2026-12-21'),row('chapter_finish','n7',18,'2026-12-22'),row('chapter_start','n9',ENOUGH_STARTS-1),row('chapter_start','bozuk',50)]);
  assert.deepEqual(r.stops.map(s=>[s.chapter,s.lost]),[[7,12],[1,2]]);assert.equal(r.stops[0]!.rate,.6);assert.equal(r.chapters.length,3);assert.equal(r.from,'2026-12-20');assert.equal(r.to,'2026-12-22');
 });
 it('never shows a negative loss or a rate above one when a chapter is replayed',()=>{
  const [c]=metricReport([row('chapter_start','n2',6),row('chapter_finish','n2',11)]).chapters;assert.equal(c!.lost,0);assert.equal(c!.rate,1);
 });
 it('returns no rate instead of zero when nobody joined, and sums errors by day',()=>{
  const r=metricReport([row('client_error','count',2),row('client_error','count',3,'2026-12-21'),row('retention_day1','count',1)]);
  assert.equal(r.day1Rate,null);assert.equal(r.errors,5);assert.deepEqual(r.errorDays,[{day:'2026-12-20',count:2},{day:'2026-12-21',count:3}]);
  assert.equal(metricReport([]).from,null);
 });
 it('lists where faults happened, most frequent first, and keeps old plain counts in the total',()=>{
  const r=metricReport([row('client_error','count',4),row('client_error','bolum|index-abc.js:40:1200',2),row('client_error','bolum|index-abc.js:40:1200',3,'2026-12-22'),row('client_error','arena|?',1),row('client_error','<b>|x.js:1:1',9)]);
  assert.equal(r.errors,19);assert.deepEqual(r.errorPlaces,[{screen:'Bölüm',place:'index-abc.js:40:1200',count:5,last:'2026-12-22'},{screen:'Arena',place:null,count:1,last:'2026-12-20'}]);
 });
});
