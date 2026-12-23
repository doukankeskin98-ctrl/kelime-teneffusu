import {TRAVEL_CHAPTERS} from '../lib/game/travel-content.ts';
import * as worldAir from '../lib/game/world-air.ts';
import * as stickers from '../lib/game/stickers.ts';
import * as worldRing from '../lib/game/world-ring.ts';
import * as rewardCalendar from '../lib/game/reward-calendar.ts';
import * as season from '../lib/game/season.ts';
import * as gameFeatures from '../lib/game/features.ts';
import * as glossary from '../lib/game/glossary.ts';
import * as horizons from '../lib/game/horizons-content.ts';
import * as discoveries from '../lib/game/discoveries-content.ts';
import * as weekly from '../lib/game/weekly-reward.ts';
import * as journeyFlow from '../lib/game/journey-flow.ts';
import * as everydayContent from '../lib/game/everyday-content.ts';
import * as nature from '../lib/game/nature-content.ts';
import * as coast from '../lib/game/coast-content.ts';
import * as worldPresentation from '../lib/game/world-presentation.ts';
import * as scenic from '../lib/game/scene.ts';
import * as expeditionData from '../lib/game/discovery.ts';
import * as stories from '../lib/game/story-content.ts';
import * as riddleContent from '../lib/game/riddle-content.ts';
import * as mainJourney from '../lib/game/main-journey.ts';
// Real goal data and stateless component SSR. This is not browser/device geometry QA.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import {icons} from './game-icons.ts';
import {renderToStaticMarkup} from 'react-dom/server';
import * as achievement from '../lib/game/achievement-view.ts';
import * as engine from '../lib/game/engine.ts';
import {JOURNEYS,JOURNEY_BONUSES,journeyById,journeyBoard} from '../lib/game/content.ts';
import * as progressModule from '../lib/game/progress.ts';
import * as authoredModule from '../lib/game/authored-journey.ts';
import {emptyProgress,cleanSave,type Progress} from '../lib/game/progress.ts';
import {discoveryRewards,nextJourneyAfter} from '../lib/game/discovery.ts';
import {nextDiscovery} from '../lib/game/next-discovery.ts';
import {playModules} from './play-modules.ts';

function finish(p:Progress,id:string,hints=0,elapsed=45){const board=journeyBoard(journeyById(id)!);p.saves['route:'+id]=cleanSave({strokes:board.placements,hints,elapsed,complete:false,stars:0},board);return p;}
const copy=(p:Progress):Progress=>JSON.parse(JSON.stringify(p));
function first(count:number){const p=emptyProgress();for(let i=1;i<=count;i++)finish(p,'uzay-'+i);return p;}
// Only decorative WorldArt is substituted. CollectionScene, PieceTrail, home and result bodies are real.
const art={WorldArt:({themeId}:{themeId:string})=>React.createElement('svg',{'data-theme':themeId,'aria-hidden':true})};
function component(file:string,imports:Record<string,unknown>){
 const exports:Record<string,any>={};
 const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 const modules:Record<string,unknown>={react:React,'@/lib/game/world-ring':worldRing,'@/lib/game/glossary':glossary,'@/lib/game/nature-content':nature,'@/lib/game/coast-content':coast,'react/jsx-runtime':jsx,'@/components/ui/icons':icons,'@/lib/game/engine':engine,'@/lib/game/world-presentation':worldPresentation,'@/lib/game/scene':scenic,'@/lib/game/discovery':expeditionData,'./SceneArt':{SceneArt:({theme,scene}:{theme?:string;scene?:any})=>React.createElement('img',{src:scenic.sceneImage(scene??scenic.sceneForTheme(theme)),alt:''})},'@/lib/game/achievement-view':achievement,'@/lib/game/main-journey':mainJourney,'@/lib/game/riddle-content':riddleContent,'@/lib/game/story-content':stories,'@/lib/game/content':{journeyBoard},'@/lib/game/season':season,'./useGameDay':{useGameDay:()=>engine.istanbulDay()},...imports};
 vm.runInNewContext(code,{exports,require:(name:string)=>name in playModules?playModules[name]:name==='@/lib/game/reward-calendar'?rewardCalendar:name==='@/lib/game/features'?gameFeatures:name==='@/lib/game/horizons-content'?horizons:name==='@/lib/game/discoveries-content'?discoveries:name==='@/lib/game/weekly-reward'?weekly:name==='@/lib/game/journey-flow'?journeyFlow:name==='@/lib/game/everyday-content'?everydayContent:modules[name]??{}});return exports;
}
const collection=component('components/game/Discovery.tsx',{'./WorldArt':art});
const loop=component('components/game/AchievementLoop.tsx',{'./Discovery':collection});
const home=component('components/game/DiscoveryStart.tsx',{'./WorldArt':art,'./AchievementLoop':loop});
const render=(fn:any,props:Record<string,unknown>)=>renderToStaticMarkup(React.createElement(fn,props));
const result=(p:Progress,id:string,before:Progress,extra:Record<string,unknown>={})=>render(loop['VictorySummary'],{goal:achievement.journeyGoal(p,id),rewards:discoveryRewards(before,p),stars:3,hints:0,seconds:45,total:4,...extra});

describe('the visible goal follows real permanent progression',()=>{
 it('does not invent a collection goal for standard, missing or unknown chapters and never writes progress',()=>{
  const p=emptyProgress(),raw=JSON.stringify(p);assert.equal(achievement.journeyGoal(p),null);assert.equal(achievement.journeyGoal(p,'unknown'),null);
  const goal=achievement.journeyGoal(p,'uzay-1')!;assert.equal(goal.piece,'İlk yıldız');assert.equal(goal.position,0);assert.equal(goal.earned,false);assert.equal(JSON.stringify(p),raw);
 });
 it('moves the visible milestone from the third stop to the fifth and then the sixth real piece',()=>{
  const p=first(2);let g=achievement.journeyGoal(p,'uzay-3')!;assert.equal(g.milestone.total,3);assert.equal(g.milestone.value,2);assert.match(g.milestone.label,/1 durak daha/);
  finish(p,'uzay-3',3);g=achievement.journeyGoal(p,'uzay-4')!;assert.equal(g.milestone.total,5);assert.equal(g.milestone.value,3);assert.match(g.milestone.label,/2 bölüm kaldı/);
  finish(p,'uzay-4');finish(p,'uzay-5');const bonus=JOURNEY_BONUSES.find(j=>j.themeId==='uzay')!;g=achievement.journeyGoal(p,bonus.id)!;assert.equal(g.milestone.total,6);assert.equal(g.milestone.value,5);assert.equal(g.position,5);assert.match(g.milestone.label,/Son bölüm açık/);
  finish(p,bonus.id);g=achievement.journeyGoal(p,bonus.id)!;assert.equal(g.milestone.value,6);assert.equal(g.earned,true);assert.match(g.milestone.label,/Altı çıkartma da albümünde/);
 });
 it('respects previously started worlds and a completed catalogue instead of promising a locked reward',()=>{
  const p=emptyProgress(),b=journeyBoard(journeyById('turkiye-4')!);p.saves['route:turkiye-4']=cleanSave({strokes:[b.placements[0]!],elapsed:1,hints:0,complete:false,stars:0},b);
  assert.equal(achievement.journeyGoal(p,'uzay-1')!.milestone.total,5);
  for(const j of [...JOURNEYS,...JOURNEY_BONUSES,...TRAVEL_CHAPTERS])finish(p,j.id);
  assert.equal(nextJourneyAfter(p,'uzay-1'),null);assert.equal(achievement.journeyGoal(p,nextJourneyAfter(p,'uzay-1')?.id),null);
 });
 it('keeps all allowed hint counts explicit and independent of speed',()=>{
  assert.deepEqual([0,1,2,3].map(n=>achievement.masteryCopy(n).stars),[3,2,1,1]);assert.match(achievement.masteryCopy(2).rule,/2–3 ipucu: 1 yıldız/);assert.match(achievement.masteryCopy(0).rule,/Süre yıldızı etkilemez/);
 });
});

describe('real home and victory markup',()=>{
 it('shows the exact recommended piece and stage, with permanent collection status',()=>{
  const p=first(1),rec=nextDiscovery(p),goal=achievement.journeyGoal(p,rec.config.journey)!;
  const html=render(home['DiscoveryStart'],{recommendation:rec,progress:p,onPlay(){},onArena(){}});
  assert.ok(html.includes(goal.piece));assert.ok(html.includes(rec.title));assert.match(html,/1 \/ 6 koleksiyon çıkartması/);assert.match(html,/Bölüme başla/);assert.match(html,/İpuçlarıyla da çıkartmanı kazanırsın/);
 });
 it('keeps a standard continuation honest without promising an unrelated map piece',()=>{
  const p=emptyProgress();p.last={themeId:'hababam',level:0};const b=engine.makePuzzle('hababam',0,engine.hash('campaign-v2:hababam:0'));p.saves['hababam.0']=cleanSave({strokes:[b.placements[0]!],elapsed:12,hints:0,complete:false,stars:0},b);
  const html=render(home['DiscoveryStart'],{recommendation:nextDiscovery(p),progress:p,onPlay(){},onArena(){}});assert.match(html,/Devam et/);assert.doesNotMatch(html,/quest-collection|albümüne ekle|İlk yıldız/);
 });
 it('puts the actually earned piece and new world before stats and mastery',()=>{
  const before=first(2),p=finish(copy(before),'uzay-3',3),html=result(p,'uzay-3',before,{stars:1,hints:3});
  assert.match(html,/YENİ ÇIKARTMAN SENİN/);assert.match(html,/YENİ DÜNYA AÇILDI/);assert.match(html,/3 \/ 6 koleksiyon çıkartması/);assert.ok(html.indexOf('victory-keepsake')<html.indexOf('victory-stats'));assert.ok(html.indexOf('Yeni dünya')<html.indexOf('victory-mastery'));assert.match(html,/Bu tur 1 \/ 3 yıldız/);assert.match(html,/Çıkartmanı kazanmak için yıldız şartı yok/);
 });
 it('shows the bonus and completed album only when their existing gates are reached',()=>{
  const four=first(4),five=finish(copy(four),'uzay-5'),bonus=JOURNEY_BONUSES.find(j=>j.themeId==='uzay')!;
  const fifth=result(five,'uzay-5',four);assert.match(fifth,/BONUS KEŞİF AÇILDI/);assert.doesNotMatch(fifth,/KOLEKSİYON TAMAMLANDI/);
  const six=finish(copy(five),bonus.id),final=result(six,bonus.id,five);assert.match(final,/KOLEKSİYON TAMAMLANDI/);assert.match(final,/6 \/ 6 koleksiyon çıkartması/);
 });
 it('distinguishes the current replay from the preserved best and never awards another piece',()=>{
  const p=first(1),best=p.saves['route:uzay-1']!,raw=JSON.stringify(p),html=result(p,'uzay-1',p,{stars:1,hints:3,seconds:90,best});
  assert.match(html,/Bu çıkartma daha önce kazanıldı/);assert.doesNotMatch(html,/YENİ ÇIKARTMAN SENİN|Yeni dünya/);assert.match(html,/Bu tur 1 \/ 3 yıldız/);assert.match(html,/En iyi sonucun korunuyor/);assert.match(html,/3 yıldız · 0:45/);assert.equal(JSON.stringify(p),raw);
 });
 it('announces a personal best only when the real caller confirms it and explains stars for standard play',()=>{
  const props={goal:null,rewards:[],stars:2,hints:1,seconds:25,total:4};const unknown=render(loop['VictorySummary'],props),known=render(loop['VictorySummary'],{...props,improved:true});
  assert.doesNotMatch(unknown,/yeni kişisel en iyin|En iyi sonucun|çıkartma|albümüne/);assert.match(unknown,/Bir ipucuyla bitirdin/);assert.match(unknown,/Süre yıldızı etkilemez/);assert.match(known,/Bu bölümde yeni kişisel en iyin/);
 });
 it('shows the actual next journey and returns no misleading goal when the route is exhausted',()=>{
  const p=first(1),next=nextJourneyAfter(p,'uzay-1')!,goal=achievement.journeyGoal(p,next.id)!;
  const html=render(loop['NextJourneyPreview'],{goal});assert.ok(html.includes(next.title));assert.ok(html.includes(goal.piece));assert.equal(render(loop['NextJourneyPreview'],{goal:null}),'');
 });
});

// New home/result render actual collection pieces; these assertions are not pixel QA.
const riddleShelf=component('components/game/RiddleShelf.tsx',{});
const scene=component('components/game/JourneyScene.tsx',{});
const ui=component('components/ui/GameUI.tsx',{});
const gameArt=component('components/game/GameArt.tsx',{'@/lib/game/world-air':worldAir,'@/lib/game/stickers':stickers});
const numberedHome=component('components/game/JourneyHome.tsx',{'./GameArt':gameArt,'../ui/GameUI':ui,'@/lib/game/progress':progressModule,'@/lib/game/authored-journey':authoredModule,'./JourneyScene':scene,'./WorldArt':art,'./AchievementLoop':loop,'./RiddleShelf':riddleShelf,'./StoryExperience':{StoryShelf:()=>null}});
const numberedResult=component('components/game/JourneyResult.tsx',{'./GameArt':gameArt,'./Discovery':collection,'./AchievementLoop':loop});
describe('numbered journey home and real result',()=>{
 it('shows one primary action and chapter access without duplicate menu shortcuts',()=>{
  const html=render(numberedHome['JourneyHome'],{progress:emptyProgress(),onPlay(){},onExplore(){}});
  assert.match(html,/Oyna/);assert.match(html,/Bölüm 1/);assert.doesNotMatch(html,/stage-reward|stage-trail/);assert.match(html,/Yolculuğum: bölümler ve albümler/);assert.match(html,/Oyunlar/);assert.doesNotMatch(html,/stage-milestone|stage-wordmark/);assert.equal((html.match(/class="stage-play/g)??[]).length,1);assert.doesNotMatch(html,/theme-grid|play-modes|atlas-adventure/);
 });
 it('hangs the season calendar on the home screen only while it is on, and never in a first session',()=>{
  const calendar=component('components/game/SeasonCalendar.tsx',{'./GameArt':gameArt,'@/components/ui/GameUI':ui});
  const at=(day:string,progress=first(4))=>render(component('components/game/JourneyHome.tsx',{'./GameArt':gameArt,'../ui/GameUI':ui,'@/lib/game/progress':progressModule,'@/lib/game/authored-journey':authoredModule,'./SeasonCalendar':calendar,'./useGameDay':{useGameDay:()=>day}})['JourneyHome'],{progress,onPlay(){},onExplore(){},onSeason(){}});
  assert.match(at('2027-04-28'),/aria-label="Bahar takvimi · 8\. pencere açıldı · 0 \/ 16 çıkartma"/);assert.match(at('2027-05-10'),/16 pencere bekliyor/);
  for(const html of [at('2027-04-20'),at('2027-05-21'),at('2027-04-28',emptyProgress())])assert.doesNotMatch(html,/season-entry|data-season/);
 });
 it('names the real piece on its way, with its own sticker once that is painted, and never promises an earned one',()=>{
  let html=render(numberedHome['JourneyHome'],{progress:first(2),onPlay(){},onExplore(){}});assert.match(html,/2\/6/);assert.match(html,/Bu bölümde: /);assert.match(html,/art\/stickers\/[a-z-]+-v1\.webp/);
  const p=emptyProgress();for(const item of mainJourney.MAIN_JOURNEY.slice(0,324))finish(p,item.chapter.id);
  html=render(numberedHome['JourneyHome'],{progress:p,onPlay(){},onExplore(){}});assert.match(html,/12\/20/);assert.match(html,/Peynir tekeri 1 bölüm uzakta/);assert.match(html,/stickers\/peynir-tekeri-v1\.webp/);assert.match(html,/3 \/ 6 çıkartma/);
 });
 it('continues an existing route and shows a truthful complete-catalogue state',()=>{
  const p=emptyProgress(),b=journeyBoard(journeyById('uzay-2')!);p.saves['route:uzay-2']=cleanSave({strokes:[b.placements[0]!],hints:0,elapsed:10,complete:false,stars:0},b);p.last={themeId:'uzay',level:0,journey:'uzay-2'};
  let html=render(numberedHome['JourneyHome'],{progress:p,onPlay(){},onExplore(){}});assert.match(html,/Bölüm 2/);assert.match(html,/Devam et/);assert.match(html,/Yolculuğum/);
  for(const item of mainJourney.MAIN_JOURNEY)finish(p,item.chapter.id);
  html=render(numberedHome['JourneyHome'],{progress:p,onPlay(){},onExplore(){}});assert.match(html,/732 bölüm tamamlandı/);assert.doesNotMatch(html,/— Oyna|Devam et/);
 });
 it('renders actual album before/after and the new world, then keeps replay unchanged',()=>{
  const before=first(2),p=finish(copy(before),'uzay-3'),props={before:achievement.journeyGoal(before,'uzay-3'),after:achievement.journeyGoal(p,'uzay-3'),rewards:discoveryRewards(before,p),save:p.saves['route:uzay-3']};
  let html=render(numberedResult['JourneyResult'],props);assert.match(html,/Bölüm 3 tamamlandı/);assert.match(html,/Albüm: 2\/6 → 3\/6 çıkartma/);assert.match(html,/3\/6 çıkartma/);assert.match(html,/Sıradaki dünyanın yolu açıldı/);assert.doesNotMatch(html,/Yeni dünya açıldı/);assert.match(html,/Anadolu Patikası/);
  html=render(numberedResult['JourneyResult'],{...props,before:props.after,rewards:[]});assert.match(html,/Albümündeki çıkartma/);assert.match(html,/Albüm: 3\/6 → 3\/6 çıkartma/);assert.match(html,/3\/6 çıkartma/);assert.doesNotMatch(html,/Yeni dünya|Sıradaki dünyanın yolu açıldı/);
 });
 it('explains tutorial reward status and displays no permanent stars',()=>{
  const html=render(loop['VictorySummary'],{goal:null,rewards:[],stars:3,hints:0,seconds:15,total:3,tutorial:true});assert.match(html,/Yolculuğuna devam etmeye hazırsın/);assert.doesNotMatch(html,/victory-stars|Bu tur 3|Yıldızlar nasıl/);
 });
});


it('numbered result announces the actually unlocked album finale without awarding it',()=>{
 const before=first(4),after=finish(copy(before),'uzay-5'),resultModule=component('components/game/JourneyResult.tsx',{'./GameArt':gameArt,'./AchievementLoop':loop,'./Discovery':collection});
 const html=render(resultModule['JourneyResult'],{number:9,before:achievement.journeyGoal(before,'uzay-5'),after:achievement.journeyGoal(after,'uzay-5'),rewards:discoveryRewards(before,after),save:after.saves['route:uzay-5']});
 assert.match(html,/Final bölümü açıldı/);assert.doesNotMatch(html,/Albüm tamamlandı/);assert.equal(after.saves['route:uzay-gozlemevi'],undefined);
});

const storyScenes=component('components/game/StoryScene.tsx',{});
const storyExperience=component('components/game/StoryExperience.tsx',{'./StoryScene':storyScenes});
describe('actual story collection, clue scene and result markup',()=>{
 it('leads a completed story collection forward and keeps replays explicit',()=>{const p=emptyProgress();for(const story of stories.LIVING_STORIES){const b=journeyBoard(story);p.saves['route:'+story.id]=cleanSave({strokes:b.placements,hints:0,elapsed:20,complete:false,stars:0},b);}const html=render(storyExperience['StoryShelf'],{progress:p,onPlay(){},onJourney(){}});assert.match(html,/Bölüm yolculuğuna geç/);assert.match(html,/5\/5/);assert.doesNotMatch(html,/Hikâyeye başla|Devam et/);});
 it('keeps unfinished stories in play and only completed keepsakes in the album',()=>{
  const p=emptyProgress(),story=stories.LIVING_STORIES[0]!,b=journeyBoard(story);
  const cards=(markup:string)=>Array.from(markup.matchAll(/<button\b[^>]*\bclass="([^"]*)"/g),match=>match[1]!.split(/\s+/)).filter(classes=>classes.includes('story-card'));
  const empty=render(storyExperience['StoryCollection'],{progress:p,onPlay(){},album:true});assert.match(empty,/0\/5/);assert.equal(cards(empty).length,0);assert.doesNotMatch(empty,/is-complete/);
  p.saves['route:'+story.id]=cleanSave({strokes:[b.placements.find(p=>p.text==='KIYI')!],elapsed:10,hints:0,complete:false,stars:0},b);
  const home=render(storyExperience['StoryShelf'],{progress:p,onPlay(){}});assert.match(home,/Devam et/);assert.match(home,/1\/4 adım/);assert.match(home,/0\/5/);p.saves['route:'+story.id]=cleanSave({strokes:b.placements,elapsed:20,hints:0,complete:false,stars:0},b);const album=render(storyExperience['StoryCollection'],{progress:p,onPlay(){},album:true});assert.match(album,/1\/5/);assert.equal(cards(album).length,1);assert.equal(cards(album)[0]!.includes('is-complete'),true);
 });
 it('never labels undiscovered step answers and explains stars independently of speed',()=>{
  const story=stories.LIVING_STORIES[0]!,b=journeyBoard(story),hud=render(storyExperience['StoryHud'],{story,stage:1,hints:1});assert.match(hud,/aria-label="KIYI"/);assert.doesNotMatch(hud,/FENER|YELKEN|LİMAN/);assert.match(hud,/Tamamlarsan 2 yıldız/);
  const save=cleanSave({strokes:b.placements,elapsed:44,hints:1,complete:false,stars:0},b),result=render(storyExperience['StoryResult'],{story,save,best:{...save,stars:3,elapsed:20}});assert.match(result,/TEKRAR TAMAMLANDI/);assert.match(result,/2 yıldız/);assert.match(result,/0:44/);assert.match(result,/Süre yıldızları etkilemez/);assert.match(result,/En iyi sonucun albümünde korunur/);assert.doesNotMatch(result,/ALBÜMÜNE BİR HATIRA/);
 });
});

it('does not celebrate a same-named piece from another route as a new coast reward',()=>{
 const p=emptyProgress();finish(p,'kiyi-liman-2');const after=achievement.journeyGoal(p,'kiyi-liman-2')!;
 const foreign={id:'piece:dunya:1',kind:'piece',themeId:'dunya',title:after.piece,description:'Eski rota'};
 const html=render(numberedResult['JourneyResult'],{before:after,after,rewards:[foreign],save:p.saves['route:kiyi-liman-2']});assert.doesNotMatch(html,/Albümüne eklendi/);assert.match(html,/Albümündeki çıkartma/);
});
