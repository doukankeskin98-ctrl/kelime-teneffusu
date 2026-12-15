import {it} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardWaveDelay,sparkPlan,thunkAt,waveStep,wordAccent,BOARD_WAVE_MAX_DELAY_MS,BOARD_WAVE_POP_MS,CHAPTER_FADE_MS,LONG_WORD,MAX_SPARKS,THUNK_AFTER_WAVE_MS} from '../lib/game/word-celebration.ts';
import {nativeHaptics,type NativeHapticDriver} from '../lib/platform/native-haptics.ts';

it('a concealed word is "hidden" whatever its length; otherwise 7+ letters is "long"',()=>{
 assert.equal(LONG_WORD,7);
 assert.equal(wordAccent({text:'KAŞ',group:2},{2:'hidden'}),'hidden');
 assert.equal(wordAccent({text:'KAŞ',group:2},{2:'initial'}),'hidden');
 assert.equal(wordAccent({text:'ÇİĞDEMLİ',group:2},{2:'open'}),'long');
 assert.equal(wordAccent({text:'ÇİĞDEMLİ',group:1},{2:'hidden'}),'long');
 assert.equal(wordAccent({text:'ÇİÇEKLİ',group:0}),'long','Turkish letters count once each');
 assert.equal(wordAccent({text:'ÇİÇEKL',group:0}),null);
});

it('the wave spans about 280 ms at 40–70 ms per letter and never runs on bad input',()=>{
 assert.deepEqual([0,1,2,3,4,5,6,7,8,13,40].map(waveStep),[0,0,70,70,70,56,47,40,40,40,40]);
 for(const bad of [NaN,-3,Infinity])assert.equal(waveStep(bad),0);
 assert.equal(thunkAt(5),4*56+THUNK_AFTER_WAVE_MS);
 assert.equal(thunkAt(1),0);
 for(let n=2;n<=13;n++)assert.ok(thunkAt(n)<=12*40+THUNK_AFTER_WAVE_MS,`${n}`);
});

it('the final ripple starts at the word and reaches the far corner before the board fades',()=>{
 assert.equal(boardWaveDelay([4,4],[4,4]),0);
 assert.equal(boardWaveDelay([4,6],[4,4]),60);
 assert.equal(boardWaveDelay([0,0],[8,8]),BOARD_WAVE_MAX_DELAY_MS);
 // The farthest letter has settled when the chapter's letter fade starts; read the real CSS delay.
 const css=readFileSync('app/interactions.css','utf8').match(/\.chapter-play\[data-finishing\] \.letter-grid span\{animation:board-letter-out \d+ms calc\((\d+)ms/);
 assert.ok(css,'board-letter-out rule not found');
 assert.equal(Number(css[1]),CHAPTER_FADE_MS);
 assert.ok(BOARD_WAVE_MAX_DELAY_MS+BOARD_WAVE_POP_MS<=CHAPTER_FADE_MS);
});

it('sparks are bounded, deterministic per word, and fly upward',()=>{
 for(let n=2;n<=13;n++){const plan=sparkPlan(n,'x');assert.ok(plan.length<=MAX_SPARKS&&plan.length>=n);assert.ok(plan.every(s=>s.letter<n));}
 assert.deepEqual(sparkPlan(7,'kelime'),sparkPlan(7,'kelime'));
 assert.notDeepEqual(sparkPlan(7,'kelime'),sparkPlan(7,'kalem'));
 assert.ok(sparkPlan(9,'k').every(s=>s.angle>=-150&&s.angle<=-30&&s.distance>=22&&s.distance<=44));
 assert.deepEqual(sparkPlan(0,'k'),[]);
});

it('the iOS ripple uses the same rhythm as the screen (Swift waveStep mirrors waveStep)',()=>{
 const swift=readFileSync('ios/App/App/GameHapticsPlugin.swift','utf8');
 assert.match(swift,/min\(70\.0, max\(40\.0, \(280\.0 \/ Double\(letters\)\)\.rounded\(\)\)\)/);
 assert.match(swift,/guard letters >= 2 else \{ return 0 \}/);
 assert.match(swift,/Double\(letters - 1\) \* step \+ 0\.05/,'thunk = last letter + THUNK_AFTER_WAVE_MS');
 assert.equal(THUNK_AFTER_WAVE_MS,50);
 assert.match(swift,/call\.getInt\("letters"\)/);assert.match(swift,/call\.getBool\("accent"\)/);
});

it('word detail reaches the native driver, clamped; completion carries the length; no detail keeps the old call',async()=>{
 const words:unknown[]=[],completes:unknown[]=[];
 const driver:NativeHapticDriver={selectionStart:async()=>{},selectionChanged:async()=>{},selectionEnd:async()=>{},word:async o=>{words.push(o);},complete:async o=>{completes.push(o);}};
 let time=0;const play=nativeHaptics(driver,()=>true,()=>time);
 play('word',{letters:7,accent:true});time=10000;play('word',{letters:99});time=20000;play('word',{letters:NaN,accent:false});time=30000;play('word');
 play('complete',{letters:5});play('complete');
 for(let i=0;i<12;i++)await Promise.resolve();
 assert.deepEqual(words,[{level:0,letters:7,accent:true},{level:0,letters:13},{level:0},{level:0}]);
 assert.deepEqual(completes,[{letters:5},undefined]);
});
