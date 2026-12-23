import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {it} from 'node:test';
import {afterFrame,writeTogether} from '../lib/game/after-frame.ts';

const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const host=globalThis as unknown as Record<string,unknown>;
async function withFrames(run:(paint:()=>void,queued:()=>number)=>Promise<void>){
 const frames=new Map<number,()=>void>();let id=0;
 host['requestAnimationFrame']=(fn:()=>void)=>{frames.set(++id,fn);return id;};host['cancelAnimationFrame']=(n:number)=>{frames.delete(n);};
 try{await run(()=>{const due=[...frames.values()];frames.clear();for(const fn of due)fn();},()=>frames.size);}
 finally{delete host['requestAnimationFrame'];delete host['cancelAnimationFrame'];}
}
it('runs once, after the frame has been handed over',async()=>{
 await withFrames(async(paint,queued)=>{
  let runs=0;afterFrame(()=>{runs++;},60);assert.equal(queued(),1);
  await wait(5);assert.equal(runs,0);paint();assert.equal(runs,0,'not inside the frame itself');await wait(5);assert.equal(runs,1);
  await wait(80);assert.equal(runs,1,'the fallback does not run it again');
 });
});
it('a page that paints no frames still runs it within the limit; a cancelled job never runs',async()=>{
 await withFrames(async(paint,queued)=>{
  let runs=0;afterFrame(()=>{runs++;},20);await wait(40);assert.equal(runs,1);paint();await wait(5);assert.equal(runs,1);
  const stop=afterFrame(()=>{runs++;},20);stop();assert.equal(queued(),0);await wait(40);assert.equal(runs,1);
 });
 let bare=0;afterFrame(()=>{bare++;},10);await wait(25);assert.equal(bare,1,'no animation frames at all');
});
it('drawings of one word are written together, in order, before anything else can run',async()=>{
 const log:string[]=[];
 log.push('measure 1');writeTogether(()=>log.push('write 1'));
 log.push('measure 2');writeTogether(()=>log.push('write 2'));
 await Promise.resolve();assert.deepEqual(log,['measure 1','measure 2','write 1','write 2']);
 writeTogether(()=>{log.push('write 3');writeTogether(()=>log.push('write 4'));});await Promise.resolve();await Promise.resolve();
 assert.deepEqual(log.slice(4),['write 3','write 4']);
});
it('drawing on the board changes no class of the play screen: that would refit the board after every stroke',()=>{
 const fit=readFileSync('lib/game/viewport.ts','utf8');assert.match(fit,/attributeFilter:\s*\['class',\s*'hidden'\]/);
 for(const path of ['components/game/fingerWord.ts','components/game/common.tsx']){
  const code=readFileSync(path,'utf8');assert.doesNotMatch(code,/classList\.(add|remove|toggle)\('has-(finger-word|selection)'/,path);
 }
 const css=['app/game-ink.css','app/special-boards.css','app/berrak-board.css'].map(p=>readFileSync(p,'utf8')).join('\n');
 assert.doesNotMatch(css,/\.has-(finger-word|selection)/);assert.match(css,/\[data-finger-word\]/);assert.match(css,/\[data-selection\]/);
});
it('the haptic engine is built, started and played off the main thread, and survives an idle stop',()=>{
 const swift=readFileSync('ios/App/App/GameHapticsPlugin.swift','utf8');
 assert.match(swift,/private let core = DispatchQueue\(label: "[^"]+", qos: \.userInteractive\)/);
 assert.equal(swift.match(/runEngine\(\)/g)!.length,3,'one definition, one warm-up, one play');
 const stopped=swift.slice(swift.indexOf('stoppedHandler'),swift.indexOf('resetHandler'));
 assert.match(stopped,/engineRunning = false/);assert.doesNotMatch(stopped,/self\.engine = nil/);
 const start=swift.slice(swift.indexOf('func selectionStart'),swift.indexOf('func selectionChanged'));
 assert.doesNotMatch(start.slice(0,start.indexOf('core.async')),/runEngine|stopReward|CHHapticEngine/);
 assert.doesNotMatch(swift,/self\.letter = nil/);
});
