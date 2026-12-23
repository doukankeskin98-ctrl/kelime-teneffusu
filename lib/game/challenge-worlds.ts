import type {ChallengeChoice} from './challenge-content.ts';
import {expeditionForChapter,expeditionTheme} from './discovery.ts';
import {sceneForRoute,sceneForTheme,type SceneKind} from './scene.ts';
import {worldPlace,type MapRegion} from './world-places.ts';

export type ChallengeTab=MapRegion|'baslangic';
export interface ChallengeWorld {id:string;title:string;/** Short name for a small card. */label:string;/** "313–332", or how many chapters wait there. */range:string;tab:ChallengeTab;scene:SceneKind;chapters:ChallengeChoice[]}

/** The long chapter catalogue as worlds with pictures. Chapters outside the journey keep their own shelf at the
 * end of the first page, so nothing that could be chosen before is lost. */
export function challengeWorlds(catalogue:readonly ChallengeChoice[]):ChallengeWorld[]{
 const worlds=new Map<string,ChallengeWorld>(),shelves=new Map<string,ChallengeWorld>();
 for(const choice of catalogue){
  const world=choice.number===undefined?undefined:expeditionForChapter(choice.id);
  if(world){
   let entry=worlds.get(world.id);
   if(!entry){const place=worldPlace(world.id);entry={id:world.id,title:world.title,label:place?.name??world.title,range:'',tab:place?.region??'baslangic',scene:sceneForRoute(world.id,expeditionTheme(world)),chapters:[]};worlds.set(world.id,entry);}
   entry.chapters.push(choice);continue;
  }
  const title=choice.kind==='extra'?choice.world:'Bilmeceler';
  let shelf=shelves.get(title);
  if(!shelf){shelf={id:'raf:'+title,title,label:title,range:'',tab:'baslangic',scene:sceneForTheme(choice.themeId),chapters:[]};shelves.set(title,shelf);}
  shelf.chapters.push(choice);
 }
 for(const world of worlds.values()){world.chapters.sort((a,b)=>a.number!-b.number!);const first=world.chapters[0]!.number,last=world.chapters.at(-1)!.number;world.range=first===last?String(first):first+'–'+last;}
 for(const shelf of shelves.values())shelf.range=shelf.chapters.length+' bölüm';
 return [...[...worlds.values()].sort((a,b)=>a.chapters[0]!.number!-b.chapters[0]!.number!),...shelves.values()];
}
/** The world that holds a chapter, and the chapter itself; otherwise the first one there is. */
export function chosenChapter(worlds:readonly ChallengeWorld[],id:string){
 const world=worlds.find(w=>w.chapters.some(c=>c.id===id))??worlds[0];
 return world?{world,chapter:world.chapters.find(c=>c.id===id)??world.chapters[0]!}:null;
}
