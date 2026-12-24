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
const render=(fn:any,props:Record<string,unknown>)=>renderToStaticMarkup(React.createElement(fn,props));

describe('the visible goal follows real permanent progression',()=>{
 it('does not invent a collection goal for standard, missing or unknown chapters and never writes progress',()=>{
  const p=emptyProgress(),raw=JSON.stringify(p);assert.equal(achievement.journeyGoal(p),null);assert.equal(achievement.journeyGoal(p,'unknown'),null);
  const goal=achievement.journeyGoal(p,'uzay-1')!;assert.equal(goal.piece,'İlk yıldız');assert.equal(goal.position,0);assert.equal(goal.earned,false);assert.equal(JSON.stringify(p),raw);
 });
 it('moves the visible milestone from the third stop to the fifth and then the sixth real piece',()=>{
  const p=first(2);let g=achievement.journeyGoal(p,'uzay-3')!;assert.equal(g.milestone.total,3);assert.equal(g.milestone.value,2);assert.match(g.milestone.label,/1 bölüm daha/);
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

describe('the shared result of a side game',()=>{
 const save=(hints:number,elapsed:number)=>({strokes:[],hints,elapsed,complete:true,stars:3-Math.min(2,hints)});
 const props={scene:'kiyi',name:'Müzik',note:'İlk Kıvılcım',pieces:[true,true,false,false,false,false],current:1};
 it('counts the finished boards of the set and marks only the one just filled',()=>{
  const html=side({...props,save:save(1,25)});
  assert.match(html,/Müzik/);assert.match(html,/İlk Kıvılcım/);assert.match(html,/>2\/6</);assert.equal(html.match(/world-piece earned/g)?.length,2);assert.equal(html.match(/just-earned/g)?.length,1);
  assert.match(html,/Bu tur 2 \/ 3 yıldız/);assert.match(html,/Bir ipucuyla bitirdin/);assert.match(html,/Süre yıldızı etkilemez/);assert.doesNotMatch(html,/çıkartma|En iyi/);
 });
 it('announces a personal best only when the caller confirms it, and keeps the better stars on a replay',()=>{
  assert.doesNotMatch(side({...props,save:save(1,25)}),/kişisel en iyin/);assert.match(side({...props,save:save(1,25),improved:true}),/Yeni kişisel en iyin/);
  const html=side({...props,current:undefined,save:save(3,90),best:save(0,45)});assert.match(html,/En iyi: ★★★/);assert.match(html,/3 yıldız · 0:45/);assert.doesNotMatch(html,/just-earned/);
 });
 it('gives the practice board neither stars nor a count',()=>{
  const html=side({scene:'kiyi',name:'İlk bölüm',practice:true,story:'Yolculuğuna devam etmeye hazırsın.',save:save(0,15)});assert.match(html,/Yolculuğuna devam etmeye hazırsın/);assert.doesNotMatch(html,/result-star|result-world-count|İpucusuz/);
 });
});

// New home/result render actual collection pieces; these assertions are not pixel QA.
const riddleShelf=component('components/game/RiddleShelf.tsx',{});
const scene=component('components/game/JourneyScene.tsx',{});
const ui=component('components/ui/GameUI.tsx',{});
const gameArt=component('components/game/GameArt.tsx',{'@/lib/game/world-air':worldAir,'@/lib/game/stickers':stickers});
const numberedHome=component('components/game/JourneyHome.tsx',{'./GameArt':gameArt,'../ui/GameUI':ui,'@/lib/game/progress':progressModule,'@/lib/game/authored-journey':authoredModule,'./JourneyScene':scene,'./WorldArt':art,'./RiddleShelf':riddleShelf,'./StoryExperience':{StoryShelf:()=>null}});
const numberedResult=component('components/game/JourneyResult.tsx',{'./GameArt':gameArt});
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
  html=render(numberedHome['JourneyHome'],{progress:p,onPlay(){},onExplore(){}});assert.match(html,/872 bölüm tamamlandı/);assert.doesNotMatch(html,/— Oyna|Devam et/);
 });
 it('renders actual album before/after and the new world, then keeps replay unchanged',()=>{
  const before=first(2),p=finish(copy(before),'uzay-3'),props={before:achievement.journeyGoal(before,'uzay-3'),after:achievement.journeyGoal(p,'uzay-3'),rewards:discoveryRewards(before,p),save:p.saves['route:uzay-3']};
  let html=render(numberedResult['JourneyResult'],props);assert.match(html,/Bölüm 3 tamamlandı/);assert.match(html,/Albüm: 2\/6 → 3\/6 çıkartma/);assert.match(html,/3\/6 çıkartma/);assert.match(html,/Sıradaki dünyanın yolu açıldı/);assert.doesNotMatch(html,/Yeni dünya açıldı/);assert.match(html,/Anadolu Patikası/);
  html=render(numberedResult['JourneyResult'],{...props,before:props.after,rewards:[]});assert.match(html,/Albümündeki çıkartma/);assert.match(html,/Albüm: 3\/6 → 3\/6 çıkartma/);assert.match(html,/3\/6 çıkartma/);assert.doesNotMatch(html,/Yeni dünya|Sıradaki dünyanın yolu açıldı/);
 });

});


it('numbered result announces the actually unlocked album finale without awarding it',()=>{
 const before=first(4),after=finish(copy(before),'uzay-5'),resultModule=component('components/game/JourneyResult.tsx',{'./GameArt':gameArt});
 const html=render(resultModule['JourneyResult'],{number:9,before:achievement.journeyGoal(before,'uzay-5'),after:achievement.journeyGoal(after,'uzay-5'),rewards:discoveryRewards(before,after),save:after.saves['route:uzay-5']});
 assert.match(html,/Final bölümü açıldı/);assert.doesNotMatch(html,/Albüm tamamlandı/);assert.equal(after.saves['route:uzay-gozlemevi'],undefined);
});

const sideResult=component('components/game/SideResult.tsx',{'./GameArt':gameArt,'./JourneyResult':numberedResult});
const storyExperience=component('components/game/StoryExperience.tsx',{'./SideResult':sideResult});
function side(props:Record<string,unknown>){return render(sideResult['SideResult'],props);}
describe('actual story collection, clue scene and result markup',()=>{
 it('keeps unfinished stories in play and only completed keepsakes in the album',()=>{
  const p=emptyProgress(),story=stories.LIVING_STORIES[0]!,b=journeyBoard(story);
  const cards=(markup:string)=>Array.from(markup.matchAll(/<button\b[^>]*\bclass="([^"]*)"/g),match=>match[1]!.split(/\s+/)).filter(classes=>classes.includes('story-card'));
  const empty=render(storyExperience['StoryCollection'],{progress:p,onPlay(){},album:true});assert.match(empty,/0\/5/);assert.equal(cards(empty).length,0);assert.doesNotMatch(empty,/is-complete/);
  p.saves['route:'+story.id]=cleanSave({strokes:[b.placements.find(p=>p.text==='KIYI')!],elapsed:10,hints:0,complete:false,stars:0},b);
  const home=render(storyExperience['StoryCollection'],{progress:p,onPlay(){}});assert.match(home,/Devam et/);assert.match(home,/1\/4 adım/);assert.match(home,/0\/5/);p.saves['route:'+story.id]=cleanSave({strokes:b.placements,elapsed:20,hints:0,complete:false,stars:0},b);const album=render(storyExperience['StoryCollection'],{progress:p,onPlay(){},album:true});assert.match(album,/1\/5/);assert.equal(cards(album).length,1);assert.equal(cards(album)[0]!.includes('is-complete'),true);
 });
 it('never labels undiscovered step answers and explains stars independently of speed',()=>{
  const story=stories.LIVING_STORIES[0]!,b=journeyBoard(story),strip=(stage:number)=>render(storyExperience['StoryStrip'],{story,stage});assert(strip(0).includes(story.tagline));assert(strip(1).includes(story.steps[0]!.reveal));assert.doesNotMatch(strip(1),/FENER|YELKEN|LİMAN/);assert.match(strip(1),/pieces="true,false,false,false"/);
  const save=cleanSave({strokes:b.placements,elapsed:44,hints:1,complete:false,stars:0},b),result=render(storyExperience['StoryResult'],{story,save,best:{...save,stars:3,elapsed:20}});assert.match(result,/Zaten albümünde/);assert.match(result,/Bu tur 2 \/ 3 yıldız/);assert.match(result,/En iyi: ★★★/);assert.match(result,/0:44/);assert.match(result,/Süre yıldızı etkilemez/);assert(result.includes(story.keepsake));assert(result.includes(story.ending));assert.doesNotMatch(result,/Albümüne eklendi/);
  assert.match(render(storyExperience['StoryResult'],{story,save}),/Albümüne eklendi/);
 });
});

it('does not celebrate a same-named piece from another route as a new coast reward',()=>{
 const p=emptyProgress();finish(p,'kiyi-liman-2');const after=achievement.journeyGoal(p,'kiyi-liman-2')!;
 const foreign={id:'piece:dunya:1',kind:'piece',themeId:'dunya',title:after.piece,description:'Eski rota'};
 const html=render(numberedResult['JourneyResult'],{before:after,after,rewards:[foreign],save:p.saves['route:kiyi-liman-2']});assert.doesNotMatch(html,/Albümüne eklendi/);assert.match(html,/Albümündeki çıkartma/);
});
