import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {codePlace,errorBucket,harmlessNotice,readErrorBucket,ERROR_SCREENS} from '../lib/game/error-place.ts';
import {validMetric} from '../lib/game/metric-validation.ts';
import {recordMetric,ERROR_PLACES_PER_DAY} from '../lib/game/metric-store.ts';
import {fixture} from './fixtures.ts';
const fault=(stack:string,message='x')=>Object.assign(new Error(message),{stack});
test('reads the place from Safari and Chrome stacks, and only from our own files',()=>{
 assert.equal(codePlace(fault('render@capacitor://localhost/assets/index-CGODOdtf.js:40:12345\nx@capacitor://localhost/assets/Arena-a_b.js:1:2')),'index-CGODOdtf.js:40:12345');
 assert.equal(codePlace(fault('TypeError: boş\n    at Solo (https://ornek.dev/assets/Solo-x1.js?v=2:7:88)')),'Solo-x1.js:7:88');
 assert.equal(codePlace(fault('forEach@[native code]\nf@capacitor://localhost/assets/index-a.js:3:4')),'index-a.js:3:4');
 assert.equal(codePlace('düz yazı',{file:'capacitor://localhost/assets/index-a.js',line:5,column:6}),'index-a.js:5:6');
 for(const nothing of [undefined,null,'yazı',{stack:'/a.js:1:1'},fault('')])assert.equal(codePlace(nothing),null);
});
test('nothing a player typed or an address can leave with a fault',()=>{
 const bucket=errorBucket('arena',codePlace(fault('Error: ayse@ornek.com /oda=123456\n f@capacitor://localhost/assets/index-a.js:3:4','ayse@ornek.com')));
 assert.equal(bucket,'arena|index-a.js:3:4');
});
test('the server takes a known screen with a code place and refuses everything else',()=>{
 for(const screen of ERROR_SCREENS){
  for(const place of [null,'index-CGODOdtf.js:40:1234567'])assert.ok(validMetric('client_error',errorBucket(screen,place)),screen);
 }
 assert.ok(validMetric('client_error','count'),'older versions still count');
 for(const bad of ['bolum','bolum|','yok|?','constructor|?','bolum|a b.js:1:1','bolum|a@b.js:1:1','bolum|/x.js:1:1','bolum|x.js:1','bolum|x.js:1:12345678','bolum|x.js:1:1\n','bolum|'+'a'.repeat(61)+':1:1'])assert.equal(validMetric('client_error',bad),false,bad);
 assert.equal(validMetric('app_open','bolum|?'),false,'only faults carry a place');
 assert.equal(readErrorBucket('count'),null);
});
test('the size-observer notice is not a fault',()=>{
 assert.ok(harmlessNotice('ResizeObserver loop completed with undelivered notifications.'));assert.equal(harmlessNotice('TypeError'),false);assert.equal(harmlessNotice(null),false);
});
test('one day cannot be filled with invented places, while known places and the total keep counting',async()=>{
 const {db,sqlite}=fixture(),day='2026-12-23';
 for(let i=0;i<ERROR_PLACES_PER_DAY+5;i++)await recordMetric(db,day,'client_error',`bolum|x.js:1:${i}`);
 await recordMetric(db,day,'client_error','bolum|x.js:1:0');await recordMetric(db,day,'app_open','count');
 const rows=sqlite.prepare("SELECT bucket,count FROM metrics WHERE event='client_error'").all() as {bucket:string;count:number}[];
 assert.equal(rows.length,ERROR_PLACES_PER_DAY+1);assert.equal(rows.find(r=>r.bucket==='count')!.count,5);assert.equal(rows.find(r=>r.bucket==='bolum|x.js:1:0')!.count,2);
 assert.equal(rows.reduce((n,r)=>n+r.count,0),ERROR_PLACES_PER_DAY+6);
});
test('faults that take the whole screen down are counted too',()=>{
 const read=(file:string)=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
 assert.match(read('mobile/main.tsx'),/onUncaughtError:error=>\{trackError\(error\)/);
 assert.match(read('components/game/DeferredScreen.tsx'),/componentDidCatch\(error:unknown\)\{trackError\(error\)/);
});
