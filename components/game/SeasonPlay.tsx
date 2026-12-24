'use client';
import {useMemo,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import type {Progress,SavedLevel} from '@/lib/game/progress';
import {timeLabel} from '@/lib/game/engine';
import {recordPlayDay} from '@/lib/game/reward-calendar';
import {SEASON_WINDOWS,recordSeason,seasonChapter,seasonLevel,seasonState,type SeasonEvent} from '@/lib/game/season';
import {ringArc} from '@/lib/game/world-ring';
import {Bird,StickerPicture} from './GameArt';
import {ResultStars,useResultMotion} from './JourneyResult';
import {SceneArt} from './SceneArt';
import {Solo,type SoloExternal} from './Solo';
import {WorldBar} from './WorldBar';

/** One window of the season calendar, on the journey's own stage. It counts as a day played; it never touches stars or worlds. */
export function SeasonPlay({event,window:n,again,progress,onProgress,onBack,onHome,onAgain,ownerId}:{event:SeasonEvent;window:number;again:boolean;progress:Progress;onProgress:Dispatch<SetStateAction<Progress>>;onBack:()=>void;onHome:()=>void;onAgain:()=>void;ownerId?:string}){
 const chapter=seasonChapter(event,n)!;
 const [before]=useState(()=>({save:seasonLevel(event,n,again?undefined:progress.seasons?.[event.id]?.[n]),found:seasonState(event,progress.seasons).windows.map(w=>w.state==='found')}));
 const count=before.found.filter(Boolean).length;
 const veils=useMemo(()=>Object.fromEntries(chapter.board.targets.map(t=>[t.group,!chapter.clues&&chapter.hidden.includes(t.id)?'initial' as const:'open' as const])),[chapter]);
 const external:SoloExternal={board:chapter.board,save:before.save,title:chapter.title,note:event.title,
  onSave:(save,finishedOn)=>onProgress(p=>{
   const seasons=recordSeason(p.seasons,event.id,n,save),calendar=finishedOn&&save.complete?recordPlayDay(p.calendar,finishedOn):p.calendar;
   return seasons===p.seasons&&calendar===p.calendar?p:{...p,...(seasons?{seasons}:{}),...(calendar?{calendar}:{})};
  }),
  stage:{number:n,label:'Pencere',kicker:event.title,scene:event.scene,veils,...(chapter.clues?{clues:chapter.clues}:{}),finale:chapter.hard?'board':'words',pieces:before.found,
   strip:<div className="kt-world-progress" aria-label={`${event.title} · ${count}/${SEASON_WINDOWS}`}><SceneArt pin scene={event.scene}/><span className="kt-world-name">{event.title}</span><b>{count}/{SEASON_WINDOWS}</b><WorldBar value={count} total={SEASON_WINDOWS} width={36}/></div>,
   resultTitle:again?'Yine başardın!':'Yeni çıkartma!',continueLabel:'Takvime dön',
   result:(save,fresh)=><SeasonResult event={event} window={n} save={save} again={again} fresh={fresh} found={before.found.map((w,i)=>w||i===n-1)}/>}};
 return <Solo config={{themeId:'turkiye',level:0,practice:again}} external={external} progress={progress} onProgress={onProgress} onBack={onBack} onHome={onHome} onMap={onBack} onNext={onAgain} ownerId={ownerId}/>;
}
/** The journey's result, with the window's sticker in the medallion and one arc of the ring for each window. */
function SeasonResult({event,window:n,save,again,fresh,found}:{event:SeasonEvent;window:number;save:SavedLevel;again:boolean;fresh:boolean;found:boolean[]}){
 const root=useRef<HTMLDivElement>(null),sticker=event.stickers[n-1]!,count=found.filter(Boolean).length;
 useResultMotion(root,event.id+n,fresh);
 return <div ref={root} className="journey-result world-reward has-new-sticker season-result">
  <p className="result-subtitle">{again?'Bölümü yeniden tamamladın.':count===SEASON_WINDOWS?'Takvim tamamlandı!':`${n}. pencerenin çıkartması senin!`}</p>
  <ResultStars stars={save.stars}/>
  <div className="result-world">
   <span className="result-world-medallion" role="img" aria-label={`${event.title}: ${count} / ${SEASON_WINDOWS} çıkartma`}>
    <span className="result-world-art"><SceneArt scene={event.scene} eager/></span>
    <svg className="result-world-pieces" viewBox="0 0 200 200" aria-hidden="true">{found.map((earned,i)=>{const arc=ringArc(i,SEASON_WINDOWS,51,4);return <circle key={i} cx="100" cy="100" r="93" pathLength="360" strokeDasharray={arc.strokeDasharray} data-arc={arc.dash} transform={`rotate(${arc.angle} 100 100)`} className={'world-piece'+(earned?' earned':'')+(!again&&i===n-1?' just-earned':'')}/>;})}</svg>
    <StickerPicture src={sticker.art} className="result-sticker"/><Bird pose="cheer" className="result-bird"/>
    <span className="result-world-count" aria-hidden="true">{count}/{SEASON_WINDOWS}</span>
   </span>
   <span className="result-world-caption"><b>{sticker.name}</b><small>{again?`${timeLabel(save.elapsed)} · ${save.hints} ipucu`:'Takvimine eklendi'}</small></span>
  </div>
 </div>;
}
