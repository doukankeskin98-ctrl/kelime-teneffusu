import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {clearPhone,setPhoneAdapter,sharePhoneToday,showPhoneRoom,type PhoneAdapter,type RoomCard} from '../lib/platform/phone.ts';
import {attachIncomingLinks,invitationRoute,phoneRoute} from '../lib/platform/incoming-links.ts';
import {gameRoute,gameRouteUrl} from '../lib/game/navigation.ts';
import {phoneRoom} from '../lib/game/phone-room.ts';
import type {RoomView} from '../lib/game/server.ts';
import {loadScreen} from './load-screen.ts';

const recorder=(fail=false)=>{const calls:[string,unknown?][]=[],say=(name:string)=>async(options?:unknown)=>{calls.push(options===undefined?[name]:[name,options]);if(fail)throw Error('eski telefon');};
 const adapter:PhoneAdapter={today:say('today'),clear:say('clear'),room:say('room'),closeRoom:say('closeRoom'),letters:say('letters')};return {calls,adapter};};
const player=(id:string,over:object={})=>({id,name:id.toUpperCase(),ready:false,left:false,...over});
const room=(over:object={}):RoomView=>({id:'11112222-3333-4444-8555-666677778888',code:'KUSABCDE',kind:'friend',mode:'group',phase:'waiting',ends:null,round:1,you:{id:'ben',name:'BEN',ready:true},players:[player('deniz'),player('ben',{ready:true})],...over}) as unknown as RoomView;

describe('the card outside the game',()=>{
 it('is sent once for each change and never when the phone has none',async()=>{
  setPhoneAdapter(null);await sharePhoneToday({v:1},[]);await showPhoneRoom(null);await clearPhone();
  const {calls,adapter}=recorder();setPhoneAdapter(adapter);
  try{
   await sharePhoneToday({v:1,world:'A'},[]);await sharePhoneToday({v:1,world:'A'},[]);assert.deepEqual(calls.map(c=>c[0]),['today','letters']);
   await sharePhoneToday({v:1,world:'A'},[{at:1,title:'t',body:'b'}]);assert.equal(calls.length,4,'a new letter alone is a change');
   await clearPhone();assert.deepEqual(calls.slice(4).map(c=>c[0]).sort(),['clear','letters']);assert.deepEqual(calls.at(-1)![1]??calls.at(-2)![1],{letters:[]});
   await sharePhoneToday({v:1,world:'A'},[{at:1,title:'t',body:'b'}]);assert.equal(calls.length,8,'after erasure the same card may be written again');
  }finally{setPhoneAdapter(null);}
 });
 it('fails silently and tries again with the next change of the save',async()=>{
  const {calls,adapter}=recorder(true);setPhoneAdapter(adapter);
  try{await sharePhoneToday({v:1},[]);await sharePhoneToday({v:1},[]);assert.equal(calls.filter(c=>c[0]==='today').length,2);await showPhoneRoom(phoneRoom(room(),5));await clearPhone();}finally{setPhoneAdapter(null);}
 });
});
describe('a private room on the Lock Screen',()=>{
 it('seats you first, keeps empty chairs and drops whoever left',()=>{
  const card=phoneRoom(room({players:[player('deniz',{ready:true}),player('ali',{left:true}),player('ben')]}),77)!;
  assert.deepEqual(card.seats,[{name:'BEN',ready:false,you:true},{name:'DENIZ',ready:true,you:false}]);assert.equal(card.open,2);assert.equal(card.since,77);assert.equal(card.ends,undefined);
 });
 it('exists only for a private room that is still going on',()=>{
  assert.equal(phoneRoom(null,0),null);assert.equal(phoneRoom(room({kind:'quick'}),0),null);
  for(const phase of ['finished','cancelled'])assert.equal(phoneRoom(room({phase}),0),null);
 });
 it('counts the match down with the phone\'s own clock',()=>{const card=phoneRoom(room({phase:'active',ends:100_000}),0,2000)!;assert.equal(card.ends,98_000);assert.equal(card.open,0);
  assert.deepEqual(phoneRoom(room({phase:'active',ends:100_000}),0,2013),card,'a few milliseconds between two messages never redraw the card');});
 it('never carries more than a dozen chairs, an identity or a score',()=>{
  const card=phoneRoom(room({players:Array.from({length:30},(_,i)=>player('o'+i,{score:9}))}),0)!;assert.equal(card.seats.length,12);assert.equal(card.open,0);assert.deepEqual(Object.keys(card.seats[0]!).sort(),['name','ready','you']);
 });
 it('is updated only when something on it changed and is taken down with the room',async()=>{
  const {calls,adapter}=recorder();setPhoneAdapter(adapter);
  try{const card=phoneRoom(room(),1) as RoomCard;await showPhoneRoom(null);assert.equal(calls.length,0);await showPhoneRoom(card);await showPhoneRoom({...card});assert.equal(calls.length,1);await showPhoneRoom({...card,phase:'ready'});await showPhoneRoom(null);await showPhoneRoom(null);assert.deepEqual(calls.map(c=>c[0]),['room','room','closeRoom']);}finally{setPhoneAdapter(null);}
 });
});
describe('taps on the widget',()=>{
 it('open three fixed doors and nothing else',()=>{
  assert.equal(phoneRoute('kelimeteneffusu://sandik'),'/?ac=sandik');assert.equal(phoneRoute('kelimeteneffusu://arena'),'/?sekme=arena');assert.equal(phoneRoute('kelimeteneffusu://yolculuk/'),'/?sekme=kesfet');
  for(const bad of ['kelimeteneffusu://sandik?x=1','kelimeteneffusu://../admin','https://sandik','kelimeteneffusu:sandik','','kelimeteneffusu://sandik\nx'])assert.equal(phoneRoute(bad),null,bad);
  assert.equal(invitationRoute('kelimeteneffusu://sandik'),null);
 });
 it('reach the chest window once and leave a clean address behind',async()=>{
  const seen:string[]=[];let warm:(url:string)=>void=()=>{};
  await attachIncomingLinks({listen:async receive=>{warm=receive;return {remove:async()=>{}};},launch:async()=>({url:'kelimeteneffusu://sandik'})},route=>seen.push(route));warm('kelimeteneffusu://arena');
  // After a reload the system still answers with the address the app was opened with.
  const kept=new Map<string,string>(),session={getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>{kept.set(k,v);}},opened:string[]=[];
  for(let i=0;i<2;i++)await attachIncomingLinks({listen:async()=>({remove:async()=>{}}),launch:async()=>({url:'kelimeteneffusu://sandik'})},route=>opened.push(route),session);
  assert.deepEqual(opened,['/?ac=sandik']);
  assert.deepEqual(seen,['/?ac=sandik','/?sekme=arena']);
  assert.equal(gameRoute('?ac=sandik').chest,true);assert.equal(gameRoute('?ac=sandik').nav,'kesfet');assert.equal(gameRoute('').chest,false);
  assert.equal(gameRoute('?ac=sandik&oda=ABCDEFGH').chest,false,'an invitation always wins');
  assert.doesNotMatch(gameRouteUrl('https://x.test/?ac=sandik','kesfet'),/ac=/);
 });
});
describe('the swallow asks to write',()=>{
 const {letterMoment}=loadScreen('components/game/LetterOffer.tsx') as {letterMoment:(before:number|null,completed:number)=>boolean};
 it('only on the way home from a newly finished chapter, never at launch',()=>{
  assert.equal(letterMoment(null,40),false,'launch');assert.equal(letterMoment(5,5),false,'came back without finishing');assert.equal(letterMoment(1,2),false,'too early');
  assert.equal(letterMoment(2,3),true);assert.equal(letterMoment(39,40),true,'a returning player is asked too');
 });
});
describe('native and web agree',()=>{
 const swift=(name:string)=>readFileSync(new URL('../ios/App/'+name,import.meta.url),'utf8');
 it('on the card\'s fields, the letters\' limits and the widget\'s doors',()=>{
  const shared=swift('Shared/PhoneCards.swift'),struct=/struct TodayCard[\s\S]*?\n\}/.exec(shared)![0],fields=[...struct.matchAll(/var (\w+):/g)].map(m=>m[1]).sort();
  assert.deepEqual(fields,['chests','days','done','focus','left','line','number','opened','piece','scene','total','v','world']);
  const group=/static let group = "([^"]+)"/.exec(shared)![1]!;for(const file of ['App/App.entitlements','KelimeWidget/KelimeWidget.entitlements'])assert(swift(file).includes(group),file);
  for(const source of [swift('KelimeWidget/KelimeWidget.swift'),swift('KelimeWidget/RoomActivity.swift')])for(const [,url] of source.matchAll(/URL\(string: "([^"]+)"/g))assert(phoneRoute(url!),url);
  const engagement=swift('App/GameEngagementPlugin.swift');assert.match(engagement,/letterIDs = \["kt.letter.0", "kt.letter.1", "kt.letter.2"\]/);assert.doesNotMatch(engagement,/repeats: true/);
 });
 it('on the version of the game and its widget',()=>{
  const project=swift('App.xcodeproj/project.pbxproj');
  for(const key of ['MARKETING_VERSION','CURRENT_PROJECT_VERSION'])assert.equal(new Set([...project.matchAll(new RegExp(key+' = ([^;]+);','g'))].map(m=>m[1])).size,1,key);
 });
});
