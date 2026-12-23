import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {describe,it} from 'node:test';
import {loadScreen,render,words} from './load-screen.ts';
import {REACTIONS,facedRival,matchNews,reactionImage,tugShare} from '../lib/game/match-feel.ts';
import {LEAGUE_TIERS,leagueArt,timeLeft,toNextPlace,type LeagueView} from '../lib/game/league-rules.ts';
import {challengeWorlds,chosenChapter} from '../lib/game/challenge-worlds.ts';
import {challengeCatalogue,type ChallengeChoice} from '../lib/game/challenge-content.ts';
import {EXPEDITIONS} from '../lib/game/discovery.ts';
import {cardImage} from '../lib/game/scene.ts';

const HOUR=3600000,person=(id:string,rank:number,score:number,extra={})=>({id,name:id.toUpperCase(),ready:true,count:1,score,online:true,rematch:false,left:false,rank,...extra});
const league=(extra:Partial<LeagueView>={}):LeagueView=>({open:true,tier:1,promotes:3,week:1,ends:50*HOUR,serverNow:0,me:{rank:2,points:900},last:null,
 players:[{name:'Ece',points:1200,rank:1,you:false},{name:'Sen',points:900,rank:2,you:true},{name:'Mert',points:700,rank:3,you:false},{name:'Can',points:10,rank:4,you:false}],...extra});

describe('how a match feels',()=>{
 it('leans the bar by score without ever emptying a side',()=>{
  assert.equal(tugShare(0,0),50);assert.equal(tugShare(100,100),50);assert.equal(tugShare(900,0),88);assert.equal(tugShare(0,900),12);
 });
 it('faces the best rival who is still here, and falls back to a leaver only when nobody is',()=>{
  const people=[person('me',1,500),person('a',2,400,{left:true}),person('b',3,300)];
  assert.equal(facedRival(people,'me')?.id,'b');assert.equal(facedRival(people.slice(0,2),'me')?.id,'a');assert.equal(facedRival([people[0]!],'me'),undefined);
 });
 it('tells who scored and which word was taken, but only inside one running round',()=>{
  const old={id:'r',round:1,phase:'active',you:{id:'me'},players:[person('me',1,100),person('b',2,0)],claims:[]} as never;
  const next={id:'r',round:1,phase:'active',you:{id:'me'},players:[person('me',1,100),person('b',1,140)],claims:[{id:'w',by:'b',seat:1,a:{x:0,y:0},b:{x:3,y:0}}]} as never;
  const news=matchNews(old,next);assert.equal(news.gains.length,1);assert.equal(news.taken?.points,140);assert.equal(news.taken?.name,'B');
  assert.deepEqual(matchNews(null,next),{gains:[],taken:null});assert.deepEqual(matchNews({...(old as object),round:0} as never,next),{gains:[],taken:null});
  assert.equal(matchNews(next,next).taken,null,'the same word is never announced twice');
 });
 it('ships every reaction and league picture it can name',()=>{
  REACTIONS.forEach((_,i)=>assert(existsSync('public'+reactionImage(i)),reactionImage(i)));LEAGUE_TIERS.forEach((_,i)=>assert(existsSync('public'+leagueArt(i)),leagueArt(i)));
  assert.equal(reactionImage(99),reactionImage(0),'an unknown reaction from a newer server still shows a face');
 });
});

describe('weekly race on the Arena gate',()=>{
 it('says how long is left and what the next place costs',()=>{
  assert.equal(timeLeft(50*HOUR),'2 gün 2 saat');assert.equal(timeLeft(50*HOUR,true),'2 gün');assert.equal(timeLeft(5*HOUR),'5 saat');assert.equal(timeLeft(0),'1 dakika');
  assert.deepEqual(toNextPlace(league().players),{rank:1,points:301});assert.equal(toNextPlace(league().players.slice(0,1)),null);
  assert.equal(toNextPlace([{name:'Sen',points:5,rank:1,you:true}]),null);
 });
 const gate=(state:{league?:LeagueView|null;failed?:boolean},props:Record<string,unknown>={})=>{
  const screen=loadScreen('components/game/ArenaEntrance.tsx',{'./useLeague':{useLeague:()=>({league:state.league??null,failed:!!state.failed,retry(){}})}});
  const nothing=()=>{};return render(screen['ArenaEntrance'],{authenticated:true,online:true,busy:false,preferences:null,lastMatch:null,onQuick:nothing,onDuel:nothing,onRoom:nothing,onFriends:nothing,onChallenge:nothing,onRankings:nothing,onRules:nothing,onLogin:nothing,onClose:nothing,...props});
 };
 it('shows your league, your neighbours and how many players wait',()=>{
  const text=words(gate({league:league({waiting:2})}));
  assert.match(text,/Gümüş lig/);assert.match(text,/Bu hafta 2\. sıradasın/);assert.match(text,/2 gün kaldı/);assert.match(text,/1\.200/);assert.match(text,/2 kişi bekliyor/);assert.match(text,/İlk 3 kişi Altın lige çıkar/);
 });
 it('never invents a league or a crowd',()=>{
  const closed=words(gate({league:league({open:false,promotes:0,active:4,waiting:0})}));
  assert.doesNotMatch(closed,/Gümüş|bekliyor/);assert.match(closed,/30 oyuncu olunca ligler açılır/);
  assert.match(words(gate({league:league({open:false,promotes:0,players:[],me:null})})),/Haftanın ilk puanı seni bekliyor/);
 });
 it('keeps the way into a match open when the race is loading or did not arrive',()=>{
  for(const state of [{},{failed:true}]){const html=gate(state);assert.match(html,/<button[^>]*entrance-go"(?![^>]*disabled)/);}
  assert.match(words(gate({failed:true})),/Sıralama şu an gelmedi/);assert.match(gate({},{online:false}),/entrance-go"[^>]*disabled/);
  assert.match(words(gate({},{authenticated:false})),/Adını seç, sahaya çık/);
 });
 it('celebrates a promotion once and never in a closed week',()=>{
  const last={week:7,tier:0,rank:2,promoted:true};
  assert.match(words(gate({league:league({last})})),/Lig atladın! .*Geçen hafta 2\. oldun ve Gümüş lige çıktın/);
  assert.doesNotMatch(words(gate({league:league({open:false,last})})),/Lig atladın/);assert.doesNotMatch(words(gate({league:league({last:{...last,promoted:false}})})),/Lig atladın/);
 });
});

describe('choosing a chapter for a challenge',()=>{
 const none={prepare:()=>({bind(){return this;},all:async()=>({results:[]}),first:async()=>null,run:async()=>({})}),batch:async()=>[]} as never;
 it('keeps every chapter of the catalogue exactly once, in journey order',async()=>{
  const catalogue=await challengeCatalogue(none,Date.UTC(2026,11,23)),worlds=challengeWorlds(catalogue);
  assert(catalogue.length>700);assert.deepEqual(worlds.flatMap(w=>w.chapters.map(c=>c.id)).sort(),catalogue.map(c=>c.id).sort());
  const journey=worlds.filter(w=>!w.id.startsWith('raf:'));assert.deepEqual(journey.map(w=>w.id),EXPEDITIONS.map(w=>w.id));
  assert.equal(worlds.find(w=>w.id==='amsterdam-bahar')?.range,'313–332');assert.equal(worlds.find(w=>w.id==='amsterdam-bahar')?.tab,'avrupa');
  for(const w of worlds){assert(existsSync('public'+cardImage(w.scene)),w.title);assert.doesNotMatch(w.title,/keşif/i);}
  assert(worlds.filter(w=>w.id.startsWith('raf:')).every(w=>w.tab==='baslangic'));
 });
 it('opens on the chapter that was asked for and survives one that is gone',()=>{
  const pick=(id:string,number:number):ChallengeChoice=>({id,number,title:id,themeId:'uzay',world:'x',words:4,kind:'journey'});
  const worlds=challengeWorlds([pick('uzay-2',2),pick('uzay-1',1),pick('amsterdam-bahar-1',313)]);
  assert.equal(chosenChapter(worlds,'amsterdam-bahar-1')?.world.id,'amsterdam-bahar');assert.equal(chosenChapter(worlds,'yok')?.chapter.id,'uzay-1');assert.equal(chosenChapter([],'yok'),null);
 });
 it('draws the picker with one chosen world, one chosen chapter and spoken names',()=>{
  const screen=loadScreen('components/game/ChallengePicker.tsx'),pick=(id:string,number:number):ChallengeChoice=>({id,number,title:'Başlık '+number,themeId:'uzay',world:'x',words:4,kind:'journey'});
  const html=render(screen['ChallengePicker'],{catalogue:[pick('uzay-1',1),pick('uzay-2',2),pick('amsterdam-bahar-1',313)],value:'uzay-2',onChange(){}});
  assert.equal(html.match(/aria-pressed="true"/g)?.length,2);assert.match(html,/aria-label="Bölüm 2: Başlık 2"/);assert.match(words(html),/Bölüm 2 .*Başlık 2 · 4 kelime/);assert.match(words(html),/Mektubu ben götürürüm!/);
 });
});
