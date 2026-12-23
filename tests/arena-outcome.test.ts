import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {describe,it} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import type {ArenaParticipant} from '../lib/game/server.ts';

const require=createRequire(import.meta.url);
const React=require('react'),runtime=require('react/jsx-runtime'),{renderToStaticMarkup}=require('react-dom/server');
const exported:Record<string,unknown>={};
vm.runInNewContext(ts.transpileModule(readFileSync('components/game/ArenaOutcome.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,
 {exports:exported,require:(name:string)=>name==='react'?React:name==='react/jsx-runtime'?runtime:name==='@/components/ui/icons'?{Crown:()=>React.createElement('svg',{'data-crown':''})}:
  name==='@/lib/game/medal-claims'?{readBird:()=>'fly'}:name==='./GameArt'?{Bird:({pose}:{pose:string})=>React.createElement('img',{'data-bird':pose})}:name==='./MatchVersus'?{ReactionFace:({kind}:{kind:number})=>React.createElement('img',{'data-reaction':kind})}:
  {PlayerSafety:({name}:{name:string})=>React.createElement('button',{'data-report':name})}});
const mod=exported as {ArenaOutcome:(props:Record<string,unknown>)=>unknown;arenaOutcomeTitle:(winner:string|null,you:string,rank:number|undefined,duel:boolean)=>string};
const p=(id:string,rank:number,score:number,extra:Partial<ArenaParticipant>={}):ArenaParticipant=>({id,name:id.toUpperCase(),ready:true,count:2,score,online:true,rematch:false,left:false,rank,...extra});
const html=(props:Record<string,unknown>)=>renderToStaticMarkup(React.createElement(mod.ArenaOutcome,{you:'me',winner:null,round:2,reason:'Süre doldu',total:6,...props}));

describe('Arena result board',()=>{
 it('names the outcome from server ranks, softly for a loss',()=>{
  assert.equal(mod.arenaOutcomeTitle('me','me',1,true),'Kazandın!');
  assert.equal(mod.arenaOutcomeTitle(null,'me',1,true),'Berabere');
  assert.equal(mod.arenaOutcomeTitle('x','me',2,true),'İyi mücadele');
  assert.equal(mod.arenaOutcomeTitle('x','me',2,false),'2. oldun');
  assert.equal(mod.arenaOutcomeTitle('x','me',3,false),'3. oldun');
  assert.equal(mod.arenaOutcomeTitle('x','me',5,false),'Maç bitti');
  assert.equal(mod.arenaOutcomeTitle(null,'me',4,false),'Maç bitti','a tie for first is not a tie for fourth');
  assert.equal(mod.arenaOutcomeTitle('x','me',undefined,false),'Maç bitti','a missing rank is never a podium place');
 });
 it('shows a duel head to head with a crown only for the winner and a report button only for the rival',()=>{
  const out=html({people:[p('me',1,560),p('rival',2,280)],winner:'me'});
  assert.match(out,/arena-versus/);assert.doesNotMatch(out,/arena-podium/);
  assert.equal(out.match(/data-crown/g)?.length,1);
  assert.deepEqual([...out.matchAll(/data-report="([^"]+)"/g)].map(m=>m[1]),['RIVAL']);
  assert.match(out,/--share:67%/);
 });
 it('shows your own swallow, the rival’s initial, and a reaction sent after the match on the sender’s face',()=>{
  const out=html({people:[p('me',1,560),p('rival',2,280,{react:{kind:3,at:9}})],winner:'me'});
  assert.equal(out.match(/data-bird/g)?.length,1);assert.match(out,/data-reaction="3"/);
 });
 it('gives a tie no crown and an even bar',()=>{
  const out=html({people:[p('me',1,420),p('rival',1,420)]});
  assert.doesNotMatch(out,/data-crown/);assert.match(out,/--share:50%/);
 });
 it('reads the podium in rank order (CSS stands it 2-1-3) and lists the rest from fourth, marking the player',()=>{
  const people=[p('a',1,700),p('b',2,600),p('c',3,500),p('me',4,400),p('e',5,300),p('f',6,100,{left:true})];
  const out=html({people,winner:'a'});
  const podium=out.slice(out.indexOf('arena-podium'),out.indexOf('arena-field'));
  assert.deepEqual([...podium.matchAll(/data-place="(\d)"/g)].map(m=>m[1]),['1','2','3']);
  const css=readFileSync('app/arena-outcome.css','utf8');
  for(const [seat,order] of [['first-child',2],['nth-child(2)',1],['nth-child(3)',3]])assert(css.includes(`&:${seat}{order:${order}}`));
  assert.doesNotMatch(css,/\[data-place="\d"\]\{order/,'a tie shares a rank, so the rank never picks the seat');
  const field=out.slice(out.indexOf('arena-field'));
  assert.deepEqual([...field.matchAll(/<em>(\d+)<\/em>/g)].map(m=>m[1]),['4','5','6']);
  assert.match(field,/class="is-you"/);assert.match(field,/Ayrıldı/);
  assert.equal([...out.matchAll(/data-report=/g)].length,5,'every other player can be reported');
 });
 it('opens the rest of a large field on the page that holds the player',()=>{
  const people=Array.from({length:16},(_,i)=>p(i===14?'me':'p'+i,i+1,1000-i*10));
  const out=html({people,winner:'p0'});
  assert.match(out,/class="is-you"/);assert.match(out,/<em>15<\/em>/);assert.match(out,/2\/2/);
  assert.match(out,/Sıran <b>15\/16<\/b>/,'the player sees their rank without scrolling');
 });
 it('keeps ties on the podium; a duel keeps its card when the rival left, a group never shows one',()=>{
  const tied=html({people:[p('a',1,500),p('me',1,500),p('c',3,200)]});
  assert.deepEqual([...tied.matchAll(/data-place="(\d)"/g)].map(m=>m[1]),['1','1','3']);
  const left=html({people:[p('me',1,300),p('rival',2,100,{left:true})],winner:'me'});
  assert.match(left,/arena-versus/);assert.match(left,/Ayrıldı/);assert.match(left,/data-report="RIVAL"/);
  // Three players, one left: no head-to-head card, and the leaver can still be reported.
  const group=html({people:[p('me',1,300),p('b',2,200),p('c',3,0,{left:true})],winner:'me'});
  assert.doesNotMatch(group,/arena-versus/);assert.match(group,/data-report="C"/);
 });
 it('summarises the room series as a score line',()=>{
  const series={rounds:3,players:[{id:'me',name:'ME',played:3,wins:2,draws:0,score:1,rank:1,active:true},{id:'rival',name:'RIVAL',played:3,wins:1,draws:0,score:1,rank:2,active:true}]};
  assert.match(html({people:[p('me',1,5),p('rival',2,1)],winner:'me',series}),/Sen 2 – 1 RIVAL/);
 });
});
