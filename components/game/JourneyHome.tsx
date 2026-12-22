'use client';
import {GAME_TERMS} from '@/lib/game/glossary';
import {LIVING_STORIES} from '@/lib/game/story-content';
import {BookOpen,CalendarDays,Gamepad2,Gift,Swords} from 'lucide-react';
import {DAILY_PUZZLE_ENABLED} from '@/lib/game/features';
import {rewardStatus} from '@/lib/game/reward-calendar';
import {AUTHORED_JOURNEY,isAuthoredRevision} from '@/lib/game/authored-journey';
import {streak,type Progress} from '@/lib/game/progress';
import {mainJourneyChapters,mainJourneyState} from '@/lib/game/main-journey';
import {istanbulDay} from '@/lib/game/engine';
import {worldChapter} from '@/lib/game/world-presentation';
import {journeyGoal} from '@/lib/game/achievement-view';
import {ringArc} from '@/lib/game/world-ring';
import {EXPEDITIONS,expeditionTheme} from '@/lib/game/discovery';
import type {SoloConfig} from './Solo';
import {SceneArt} from './SceneArt';

export function JourneyHome({progress,onPlay,onExplore,onDetails,onDaily,onRewards,onArena,onAlbums,initialView='journey',onViewChange,lastStoryId}:{progress:Progress;onPlay:(config:SoloConfig)=>void;onExplore:()=>void;onDetails:()=>void;onDaily?:()=>void;onRewards?:()=>void;onArena:()=>void;onAlbums:()=>void;initialView?:'stories'|'journey';onViewChange?:(view:'stories'|'journey')=>void;lastStoryId?:string}){

 const state=mainJourneyState(progress),current=state.current,goal=journeyGoal(progress,current?.chapter.id),chapters=mainJourneyChapters(progress);
 const unfinished=(id:string)=>!progress.saves['route:'+id]?.complete;
 const preferred=LIVING_STORIES.find(s=>s.id===lastStoryId&&unfinished(s.id))??LIVING_STORIES.find(s=>s.id===progress.last?.journey&&unfinished(s.id))??LIVING_STORIES.find(s=>progress.saves['route:'+s.id]&&unfinished(s.id));
 const story=initialView==='stories'?(preferred??LIVING_STORIES.find(s=>unfinished(s.id))):undefined;
 const storySave=story?progress.saves['route:'+story.id]:undefined;
 const playStory=()=>{if(story)onPlay({themeId:story.themeId,level:0,journey:story.id});};
 const world=goal?.state.expedition??EXPEDITIONS[current?0:EXPEDITIONS.length-1]!;
 const play=(item:typeof chapters[number])=>{if(!item.unlocked)return;onPlay({themeId:item.chapter.themeId,level:0,journey:item.chapter.id,campaign:true,...(item.complete?{practice:true}:{})});};
 const finished=goal?.state.finished??Array.from({length:world.chapterIds.length+1},()=>!current),completed=finished.filter(Boolean).length;
 const today=istanbulDay(),run=streak(progress.days,today),reward=rewardStatus(progress,today);
 const tier=current&&isAuthoredRevision(current.chapter.id,current.chapter.revision)?AUTHORED_JOURNEY[current.chapter.id]?.tier:undefined,hard=tier==='zor'||tier==='final';
 const shortcuts:{label:string;name:string;icon:typeof Gift;action?:()=>void;fresh?:boolean;count?:number}[]=[
  DAILY_PUZZLE_ENABLED
   ?{label:'Günlük',name:'Günlük bulmaca',icon:CalendarDays,action:onDaily,fresh:!progress.days.includes(istanbulDay()),count:run}
   :{label:'Ödül',name:'Ödül takvimi'+(reward.ready?' · açılmayı bekleyen sandık var':reward.stamps?` · bu ay ${reward.stamps} gün damga`:''),icon:Gift,action:onRewards,fresh:reward.ready>0,count:reward.ready?0:reward.stamps},
  {label:'Albüm',name:'Albümlerim',icon:BookOpen,action:onAlbums},
  {label:'Arena',name:'Arena',icon:Swords,action:onArena},
  {label:GAME_TERMS.games,name:'Oyunlar',icon:Gamepad2,action:onExplore},
 ];
 return <section className="berrak-landing" aria-labelledby="journey-home-title">
  <div className="berrak-landscape" aria-hidden="true"><SceneArt theme={expeditionTheme(world)} scene={story?.scene} worldId={world.id} eager/></div>
  <div className="berrak-world"><span>{story?'Hikâyeler':`Dünya ${world.place}`}</span><h1 id="journey-home-title" style={!story&&world.pieceSteps?{fontSize:'clamp(22px,7vw,32px)',textWrap:'balance'}:undefined}>{story?.title??world.title}</h1></div>
  <div className="berrak-places">
   <button type="button" className="berrak-orbit" onClick={onDetails} aria-label="Yolculuğum: bölümler ve albümler" aria-haspopup="dialog">
    <svg viewBox="0 0 156 156" aria-hidden="true">{finished.map((filled,i)=>{const arc=ringArc(i,finished.length,47,6);return <circle key={i} cx="78" cy="78" r="71" pathLength="360" strokeDasharray={arc.strokeDasharray} transform={`rotate(${arc.angle} 78 78)`} className={filled?'earned':''}/>;})}</svg>
    <b style={finished.length>9?{scale:'.78'}:undefined}>{completed}/{finished.length}</b><small>Bölüm</small>
   </button>
   {shortcuts.map(({label,name,icon:Icon,action,fresh,count})=><button type="button" key={label} className="berrak-shortcut" onClick={action} aria-label={name}>
    <span><Icon aria-hidden="true"/>{count?<em className="kt-day-count" aria-hidden="true">{count} gün</em>:fresh&&<i aria-hidden="true"/>}</span><b>{label}</b>
   </button>)}
  </div>
  <div className="berrak-enter">
   {story?<><button className="stage-play" onClick={playStory}>{storySave?'Devam et':'Oyna'}</button><button className="berrak-story-return" onClick={()=>onViewChange?.('journey')}>Bölüm yolculuğuna dön</button></>
    :current&&goal?<button className="stage-play" aria-label={`Bölüm ${current.number}${hard?' · Zor':''}${current.chapter.clues?' · Bilmece':''} · ${worldChapter(current.chapter.id,current.chapter.revision)?.topic??current.chapter.title} · ${state.continuing?'Devam et':'Oyna'}`} onClick={()=>play(chapters.find(c=>c.chapter.id===current.chapter.id)!)}>
      {(hard||current.chapter.clues)&&<span className="berrak-tags" aria-hidden="true">{hard&&<small className="berrak-tag" data-tone="hard">Zor</small>}{current.chapter.clues&&<small className="berrak-tag">Bilmece</small>}</span>}Bölüm {current.number}
     </button>
    :<><p>{state.total} bölüm tamamlandı</p><button className="stage-play" onClick={onDetails}>Bölümleri aç</button></>}
  </div>
 </section>;
}
