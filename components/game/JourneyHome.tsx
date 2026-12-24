'use client';
import {GAME_TERMS} from '@/lib/game/glossary';
import {LIVING_STORIES} from '@/lib/game/story-content';
import {DAILY_PUZZLE_ENABLED,TRIAL_LANGUAGE} from '@/lib/game/features';
import {CALENDAR_CHESTS,rewardStatus} from '@/lib/game/reward-calendar';
import {daysAway,greetedFor,rememberGreeting} from '@/lib/game/welcome-back';
import {sceneFocus,sceneForRoute} from '@/lib/game/scene';
import {isAuthoredRevision} from '@/lib/game/authored-journey';
import {chapterTier} from '@/lib/game/difficulty-wave';
import {streak,type Progress} from '@/lib/game/progress';
import {mainJourneyChapters,mainJourneyState} from '@/lib/game/main-journey';
import {worldChapter} from '@/lib/game/world-presentation';
import {journeyGoal} from '@/lib/game/achievement-view';
import {EXPEDITIONS,expeditionTheme} from '@/lib/game/discovery';
import {useEffect,useState,type CSSProperties} from 'react';
import type {SoloConfig} from './Solo';
import {SceneArt} from './SceneArt';
import {homeSeason,type SeasonEvent} from '@/lib/game/season';
import {SeasonEntry} from './SeasonCalendar';
import {useGameDay} from './useGameDay';
import {SPECIAL_NAMES,chapterSpecial} from '@/lib/game/special-boards';
import {Bird,ItemArt,StickerArt,WorldAir,type ItemKind} from './GameArt';

export function JourneyHome({progress,onPlay,onExplore,onDetails,onDaily,onRewards,onSeason,onArena,onAlbums,initialView='journey',onViewChange,lastStoryId}:{progress:Progress;onPlay:(config:SoloConfig)=>void;onExplore:()=>void;onDetails:()=>void;onDaily?:()=>void;onRewards?:()=>void;onSeason?:(event:SeasonEvent)=>void;onArena:()=>void;onAlbums:()=>void;initialView?:'stories'|'journey';onViewChange?:(view:'stories'|'journey')=>void;lastStoryId?:string}){

 const state=mainJourneyState(progress),current=state.current,goal=journeyGoal(progress,current?.chapter.id),chapters=mainJourneyChapters(progress);
 const unfinished=(id:string)=>!progress.saves['route:'+id]?.complete;
 const preferred=LIVING_STORIES.find(s=>s.id===lastStoryId&&unfinished(s.id))??LIVING_STORIES.find(s=>s.id===progress.last?.journey&&unfinished(s.id))??LIVING_STORIES.find(s=>progress.saves['route:'+s.id]&&unfinished(s.id));
 const story=initialView==='stories'?(preferred??LIVING_STORIES.find(s=>unfinished(s.id))):undefined;
 const storySave=story?progress.saves['route:'+story.id]:undefined;
 const playStory=()=>{if(story)onPlay({themeId:story.themeId,level:0,journey:story.id});};
 const world=goal?.state.expedition??EXPEDITIONS[current?0:EXPEDITIONS.length-1]!;
 const play=(item:typeof chapters[number])=>{if(!item.unlocked)return;onPlay({themeId:item.chapter.themeId,level:0,journey:item.chapter.id,campaign:true,...(item.complete?{practice:true}:{})});};
 const finished=goal?.state.finished??Array.from({length:world.chapterIds.length+1},()=>!current),completed=finished.filter(Boolean).length;
 const today=useGameDay(),run=streak(progress.days,today),reward=rewardStatus(progress,today);
 const tier=current&&isAuthoredRevision(current.chapter.id,current.chapter.revision)?chapterTier(current.chapter.id):undefined,hard=tier==='zor'||tier==='final',special=chapterSpecial(current?.chapter);
 const theme=expeditionTheme(world),scene=story?.scene??sceneForRoute(world.id,theme),chest=CALENDAR_CHESTS.find(c=>c.at>reward.stamps);
 const shortcuts:{label:string;name:string;item:ItemKind;action?:()=>void;badge?:string;ready?:boolean}[]=[
  DAILY_PUZZLE_ENABLED
   ?{label:'Günlük',name:'Günlük bulmaca',item:'suitcase',action:onDaily,badge:progress.days.includes(today)?(run?`${run} gün`:undefined):'Yeni',ready:!progress.days.includes(today)}
   :{label:'Sandık',name:'Yol sandığı'+(reward.ready?' · açılmayı bekleyen sandık var':reward.stamps?` · bu ay ${reward.stamps} gün damga`:''),item:reward.ready?'suitcase-open':'suitcase',action:onRewards,badge:reward.ready?'Aç':chest&&reward.stamps?`${reward.stamps}/${chest.at}`:undefined,ready:reward.ready>0},
  {label:'Albüm',name:'Albümlerim'+(goal?` · ${goal.state.expedition.title}: ${goal.state.pieces} / 6 çıkartma`:''),item:'album',action:onAlbums,badge:goal?.state.pieces?`${goal.state.pieces}/6`:undefined},
  {label:'Arena',name:'Arena',item:'trophy',action:onArena},
  {label:GAME_TERMS.games,name:'Oyunlar',item:'blocks',action:onExplore},
 ];
 // A first-time player meets the journey first; the calendar joins once the opening chapters are done.
 const season=onSeason&&!TRIAL_LANGUAGE&&!story&&chapters.filter(c=>c.complete).length>=3?homeSeason(progress.seasons,today):undefined;
 // After a few days away the swallow remembers where the player stopped.
 const stopped=progress.calendar?.days.at(-1),[greeted]=useState(()=>greetedFor(stopped));
 const back=!story&&!season&&!greeted&&current&&daysAway(progress.calendar,today)?worldChapter(current.chapter.id,current.chapter.revision)?.topic??current.chapter.title:null;
 useEffect(()=>{if(back&&stopped)rememberGreeting(stopped);},[back,stopped]);
 // What the next chapter brings: the album piece on its way and how far along it is.
 const steps=world.pieceSteps,from=goal&&steps?steps[goal.pieceIndex-1]??0:0,to=goal&&steps?steps[goal.pieceIndex]!:6;
 const near=goal&&!goal.earned?steps?{text:`${goal.piece} ${goal.untilPiece} bölüm uzakta`,fill:(completed-from)/(to-from)}:{text:`Bu bölümde: ${goal.piece}`,fill:goal.state.pieces/6}:null;
 // The app's launch cover reads this to open onto the place the player left.
 const place=story?.title??world.title;useEffect(()=>{try{localStorage.setItem('kt-boot-place',JSON.stringify({scene,title:place}));}catch{/* The plain cover is complete on its own. */}},[scene,place]);
 return <section className="berrak-landing" data-season={season?.event.set} aria-labelledby="journey-home-title">
  <div className="berrak-landscape" aria-hidden="true" style={{'--focus':sceneFocus(scene)+'%'} as CSSProperties}><SceneArt theme={theme} scene={story?.scene} worldId={world.id} eager/><WorldAir scene={scene}/></div>
  <div className="berrak-world"><span>{story?'Hikâyeler':`Dünya ${world.place}`}</span><h1 id="journey-home-title">{story?.title??world.title}</h1></div>
  <div className="berrak-places">
   <button type="button" className="berrak-orbit" onClick={onDetails} aria-label="Yolculuğum: bölümler ve albümler" aria-haspopup="dialog">
    <span className="ring-scene" style={{'--focus':sceneFocus(scene)+'%'} as CSSProperties}><SceneArt theme={theme} scene={story?.scene} worldId={world.id} eager/></span>
    <svg viewBox="0 0 202 202" aria-hidden="true"><defs><linearGradient id="ring-gold" x1="0" y1="0" x2="1" y2="1"><stop className="gold-1"/><stop className="gold-2" offset="1"/></linearGradient></defs><circle cx="101" cy="101" r="88"/>{completed>0&&<circle className="earned" cx="101" cy="101" r="88" pathLength="360" strokeDasharray={`${completed===finished.length?360:Math.max(1,360*completed/finished.length-6)} 360`} transform="rotate(-87 101 101)" stroke="url(#ring-gold)"/>}</svg>
    <span className="ring-count"><b>{completed}/{finished.length}</b><small>bölüm</small></span>
   </button>
   {shortcuts.map(({label,name,item,action,badge,ready})=><button type="button" key={label} className="berrak-shortcut" data-long={label.length>7||undefined} onClick={action} aria-label={name}>
    <span><ItemArt item={item}/>{badge&&<em className="kt-day-count" data-ready={ready||undefined} aria-hidden="true">{badge}</em>}</span><b>{label}</b>
   </button>)}
  </div>
  {back?<div className="home-bird" data-note><Bird pose="fly"/><p><b>Tekrar hoş geldin!</b><span>Kaldığın yer: {back}</span></p></div>:<div className="home-bird" aria-hidden="true"><Bird pose="fly"/></div>}
  {season&&<SeasonEntry state={season} onOpen={()=>onSeason?.(season.event)}/>}
  <div className="berrak-enter">
   {story?<><button className="stage-play" onClick={playStory}>{storySave?'Devam et':'Oyna'}</button><button className="berrak-story-return" onClick={()=>onViewChange?.('journey')}>Bölüm yolculuğuna dön</button></>
    :current&&goal?<button className="stage-play" aria-label={`Bölüm ${current.number}${hard?' · Zor':''}${current.chapter.clues?' · Bilmece':''}${special?` · ${SPECIAL_NAMES[special]}`:''} · ${worldChapter(current.chapter.id,current.chapter.revision)?.topic??current.chapter.title} · ${state.continuing?'Devam et':'Oyna'}`} onClick={()=>play(chapters.find(c=>c.chapter.id===current.chapter.id)!)}>
      {(hard||special||current.chapter.clues)&&<span className="berrak-tags" aria-hidden="true">{hard&&<small className="berrak-tag" data-tone="hard">Zor</small>}{current.chapter.clues&&<small className="berrak-tag">Bilmece</small>}{special&&<small className="berrak-tag">{SPECIAL_NAMES[special]}</small>}</span>}Bölüm {current.number}
     </button>
    :<><p>{state.total} bölüm tamamlandı</p><button className="stage-play" onClick={onDetails}>Bölümleri aç</button></>}
   {!story&&near&&<button type="button" className="home-next" onClick={onAlbums} aria-label={`${near.text} · Albümü aç`}><StickerArt worldId={world.id} index={goal!.pieceIndex}/><span><b>{near.text}</b><i><u style={{width:Math.round(Math.max(.04,Math.min(1,near.fill))*100)+'%'}}/></i></span></button>}
  </div>
 </section>;
}
