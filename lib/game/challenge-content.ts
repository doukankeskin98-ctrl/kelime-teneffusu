import {worldChapter} from './world-presentation.ts';
import {ACTIVE_JOURNEYS,journeyBoard,MYSTERIES,mysteryBoard} from './content.ts';
import {MAIN_JOURNEY} from './main-journey.ts';
import {RETIRED_RELEASE_IDS,RETIRED_THEMES,originalThemeId} from './original-content.ts';
import {findTheme} from './catalog.ts';
import {RELEASE_BATCHES,releasedChapter} from '../studio/releases.ts';
import {ChapterStore} from '../studio/store.ts';
import {GameError,type Database} from './server.ts';
import type {Puzzle} from './engine.ts';
import {hash} from './engine.ts';
import {isAuthoredOnly,levelBoard} from './authored-journey.ts';
import type {AuthoredLevel} from './authored-journey-data.ts';
import type {ArenaLanguage} from './arena-languages.ts';
import {pilotWorlds} from '../i18n/pilot-data.ts';
import {AUTHORED_WORLDS} from './authored-worlds.ts';
import {LAST_WORLD} from './progress-catalogue.ts';
import {expeditionForChapter} from './discovery.ts';
import {presentationBoard} from './journey-presentation.ts';
import {safeSnapshot} from './board-quality.ts';
import {MYSTERY_ENABLED} from './features.ts';

export interface ChallengeChoice {id:string;title:string;themeId:string;world:string;words:number;kind:'journey'|'extra';number?:number}
export interface ChallengeContent {version:1;chapterId:string;title:string;themeId:string;board:Puzzle;clues?:Record<string,string>;/** The language its words are in; left out for Turkish. */language?:ArenaLanguage}
const ordered=[...MAIN_JOURNEY.map(x=>x.chapter),...ACTIVE_JOURNEYS.filter(j=>!MAIN_JOURNEY.some(x=>x.chapter.id===j.id))];
const coreChoices=ordered.map((j):ChallengeChoice=>({id:j.id,title:worldChapter(j.id)?.topic??j.title,themeId:originalThemeId(j.themeId),world:isAuthoredOnly(j.id)?expeditionForChapter(j.id)?.title??findTheme(originalThemeId(j.themeId)).title:findTheme(originalThemeId(j.themeId)).title,words:j.words.length,kind:'journey',number:MAIN_JOURNEY.find(x=>x.chapter.id===j.id)?.number}));
/** A phone that does not know a world would pile its chapters on the riddle shelf. Versions up to 0.15.1 draw the frame
 * but do not say how far they reach; they know 73 worlds. */
export const challengeReach=(lastWorld:string|null)=>lastWorld&&/^\d{1,4}$/.test(lastWorld)?Number(lastWorld):73;
const worldOf=(id:string)=>isAuthoredOnly(id)?AUTHORED_WORLDS.find(w=>id.startsWith(w.id+'-'))?.number??Infinity:0;
/** The two hundred chapters of another language, under the ids of the worlds they mirror. */
interface LanguageChapter {id:string;number:number;world:string;level:AuthoredLevel}
const languageShelves=new Map<ArenaLanguage,readonly LanguageChapter[]>();
function languageChapters(language:ArenaLanguage):readonly LanguageChapter[]{
 let shelf=languageShelves.get(language);if(shelf)return shelf;
 const pilot=pilotWorlds(language),chapters:LanguageChapter[]=[];
 for(const world of pilot.worlds)for(let n=1;pilot.levels[world.id+'-'+n];n++)chapters.push({id:world.id+'-'+n,number:chapters.length+1,world:world.title,level:pilot.levels[world.id+'-'+n]!});
 languageShelves.set(language,shelf=chapters);return shelf;
}
const themeOfChapter=new Map(coreChoices.map(c=>[c.id,c.themeId]));
/** `framed`: the client draws challenges in the journey frame. Older ones do not, and the newer
 * worlds' 12-word boards would be tiny there, so those chapters are not offered to them. */
export async function challengeCatalogue(db:Database,now:number,framed=true,lastWorld=LAST_WORLD,language?:ArenaLanguage):Promise<ChallengeChoice[]>{
 if(language)return languageChapters(language).map(c=>({id:c.id,title:c.level.band,themeId:themeOfChapter.get(c.id)!,world:c.world,words:c.level.placements.length,kind:'journey',number:c.number}));
 const entries:ChallengeChoice[]=[...coreChoices.filter(c=>worldOf(c.id)<=(framed?lastWorld:0)),...(MYSTERY_ENABLED?MYSTERIES:[]).map(m=>({id:'mystery:'+m.id,title:m.answer,themeId:originalThemeId(m.themeId),world:'Gizli Tema',words:m.words.length+1,kind:'journey' as const}))],store=new ChapterStore(db,()=>now);
 // Source releases are immutable. Traverse every batch, not the 24-card shelf page.
 for(const batch of RELEASE_BATCHES)for(const {chapter} of batch.chapters){
  if(batch.date>new Date(now).toISOString().slice(0,10)||chapter.publishedAt>now||RETIRED_RELEASE_IDS.has(chapter.id))continue;
  entries.push({id:chapter.id,title:chapter.spec.title,themeId:originalThemeId(chapter.spec.themeId),world:'Tarihli bölümler',words:chapter.spec.words.length,kind:'extra'});
 }
 for(let offset=0;offset!==null;){
  const page=await store.catalogue(offset);
  for(const c of page.chapters)if(!RETIRED_THEMES.has(c.spec.themeId))entries.push({id:c.id,title:c.spec.title,themeId:c.spec.themeId,world:'Ek bölümler',words:c.spec.words.length,kind:'extra'});
  if(page.nextOffset===null)break;offset=page.nextOffset;
 }
 return entries;
}
export async function challengeContent(db:Database,id:unknown,now:number,language?:ArenaLanguage):Promise<ChallengeContent>{
 if(typeof id!=='string')throw new GameError('Bir bölüm seç.');
 if(language){
  const own=languageChapters(language).find(c=>c.id===id);if(!own)throw new GameError('Bu bölüm yeni meydan okumalara açık değil.',404);
  return {version:1,chapterId:own.id,title:own.level.band,themeId:themeOfChapter.get(own.id)!,board:levelBoard(own.level),...(own.level.clues?{clues:own.level.clues}:{}),language};
 }
 const mystery=MYSTERIES.find(m=>'mystery:'+m.id===id);if(mystery)return {version:1,chapterId:id,title:mystery.answer,themeId:originalThemeId(mystery.themeId),board:presentationBoard(mysteryBoard(mystery),id)};
 // Old clients may still submit a generic theme. Route them to a real active chapter.
 const chapter=ACTIVE_JOURNEYS.find(j=>j.id===id)??(!RETIRED_THEMES.has(id)?ACTIVE_JOURNEYS.find(j=>j.themeId===id):undefined);
 if(chapter)return {version:1,chapterId:chapter.id,title:worldChapter(chapter.id)?.topic??chapter.title,themeId:originalThemeId(chapter.themeId),board:presentationBoard(journeyBoard(chapter),'route:'+chapter.id),clues:chapter.clues};
 const choice=(await challengeCatalogue(db,now)).find(c=>c.id===id);if(!choice)throw new GameError('Bu bölüm yeni meydan okumalara açık değil.',404);
 const extra=releasedChapter(id,now)??await new ChapterStore(db,()=>now).playable(id);
 return {version:1,chapterId:extra.id,title:extra.spec.title,themeId:originalThemeId(extra.spec.themeId),board:safeSnapshot(extra.board,hash('challenge-safe:'+extra.id))};
}
