'use client';
import {useRef,type ReactNode} from 'react';
import {masteryCopy} from '@/lib/game/achievement-view';
import {timeLabel} from '@/lib/game/engine';
import type {SavedLevel} from '@/lib/game/progress';
import type {SceneKind} from '@/lib/game/scene';
import {ringArc} from '@/lib/game/world-ring';
import {Bird} from './GameArt';
import {ResultStars,useResultMotion} from './JourneyResult';
import {SceneArt} from './SceneArt';

/** The end of a game outside the journey, in the journey's own look: the stars, the picture in its ring, what was finished
 * and how much of it is left. A tap on the picture opens the numbers. The practice board has no stars and no count. */
export function SideResult({scene,pieces,current,name,note,story,save,best,improved=false,practice=false,animateReward=true}:{
 scene:SceneKind;/** One arc for each board of the set, this one included. */pieces?:readonly boolean[];/** The arc this board just filled. */current?:number;
 name:string;note?:string;/** A sentence worth reading under the picture. */story?:ReactNode;
 save:SavedLevel;best?:SavedLevel;improved?:boolean;practice?:boolean;animateReward?:boolean;
}){
 const root=useRef<HTMLDivElement>(null),arcs=pieces?.length?pieces:[true],done=arcs.filter(Boolean).length,mastery=masteryCopy(save.hints);
 useResultMotion(root,name,animateReward);
 return <div ref={root} className={'journey-result world-reward side-result'+(story?' has-story':'')}>
  <p className="result-subtitle">{practice?'İlk adım tamam.':improved?'Yeni kişisel en iyin!':mastery.label}</p>
  {!practice&&<ResultStars stars={save.stars}>{best?.complete&&<small className="result-best">En iyi: {'★'.repeat(Math.max(best.stars,save.stars))}</small>}</ResultStars>}
  <details className="journey-result-details">
   <summary className="result-world" aria-label={`${name} · Tur ayrıntıları`}>
    <span className="result-world-medallion">
     <span className="result-world-art"><SceneArt pin scene={scene} eager/></span>
     <svg className="result-world-pieces" viewBox="0 0 200 200" aria-hidden="true">{arcs.map((earned,i)=>{const arc=ringArc(i,arcs.length,51,4);return <circle key={i} cx="100" cy="100" r="93" pathLength="360" strokeDasharray={arcs.length===1?undefined:arc.strokeDasharray} data-arc={arc.dash} transform={`rotate(${arc.angle} 100 100)`} className={'world-piece'+(earned?' earned':'')+(i===current?' just-earned':'')}/>;})}</svg>
     {story&&!practice?null:pieces?.length?<span className="result-world-count" aria-hidden="true">{done}/{arcs.length}</span>:<Bird pose="cheer" className="result-bird"/>}
    </span>
    <span className="result-world-caption"><b>{name}</b>{note&&<small>{note}</small>}</span>
   </summary>
   <div className="result-record">
    <p>{timeLabel(save.elapsed)} · {save.hints} ipucu</p>
    {!practice&&<p>{mastery.label}. {mastery.rule}</p>}
    {best?.complete&&<p>Önceki en iyi turun · {best.stars} yıldız · {timeLabel(best.elapsed)}</p>}
   </div>
  </details>
  {story&&<p className="result-story">{story}</p>}
 </div>;
}
