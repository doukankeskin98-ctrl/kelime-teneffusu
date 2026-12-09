import test from 'node:test';
import assert from 'node:assert/strict';
import {validMetric} from '../lib/game/metric-validation.ts';
import {METRIC_EVENTS,chapterBucket} from '../lib/game/telemetry.ts';
test('server accepts every event the client can send, and chapter events only with a chapter number',()=>{
 for(const event of METRIC_EVENTS)assert.ok(validMetric(event,event.startsWith('chapter_')?'n1':'count'),event);
 assert.ok(validMetric('chapter_start','n312'));assert.ok(validMetric('chapter_finish','n999'));
 for(const bad of ['n0','n1000','n01','312','count','n1;drop','n-1',''])assert.equal(validMetric('chapter_start',bad),false,bad);
 assert.equal(validMetric('level_start','n5'),false,'chapter buckets are not a free-text side channel for other events');
 assert.equal(validMetric('unknown','count'),false);assert.equal(validMetric(5,'count'),false);
 assert.equal(chapterBucket(0),null);assert.equal(chapterBucket(1.5),null);assert.equal(chapterBucket(312),'n312');
});

test('a chapter start is counted once per device, even when the chapter is reopened',async()=>{
 const {firstChapterStart}=await import('../lib/game/telemetry.ts');
 const data=new Map<string,string>();const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
 assert.equal(firstChapterStart(12,()=>store),true);
 assert.equal(firstChapterStart(12,()=>store),false);
 assert.equal(firstChapterStart(13,()=>store),true);
 assert.equal(firstChapterStart(12,()=>{throw new Error('private mode');}),true,'storage failure never blocks the count');
});
