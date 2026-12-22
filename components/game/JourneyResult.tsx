'use client';
import {Star} from 'lucide-react';
import {useLayoutEffect,useRef,type ReactNode} from 'react';
import {journeyGoal,masteryCopy} from '@/lib/game/achievement-view';
import type {DiscoveryReward} from '@/lib/game/discovery';
import type {SavedLevel} from '@/lib/game/progress';
import {mainChapter} from '@/lib/game/main-journey';
import {timeLabel} from '@/lib/game/engine';
import {SceneArt} from './SceneArt';
import {ringArc} from '@/lib/game/world-ring';
import {playResultSequence} from '@/lib/game/result-motion';

export function JourneyResult({before,after,rewards,save,best,reward,animateReward=true}:{animateReward?:boolean;reward?:ReactNode;before:ReturnType<typeof journeyGoal>;after:ReturnType<typeof journeyGoal>;rewards:DiscoveryReward[];save:SavedLevel;best?:SavedLevel}){
 const root=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>root.current&&animateReward?playResultSequence(root.current,true):undefined,[after?.chapter.id,animateReward]);
 if(!after)return null;
 const pieceReward=rewards.find(r=>r.id.startsWith(`piece:${after.state.expedition.id}:`)),newPiece=!!pieceReward;
 // Twenty-chapter worlds: the ring still fills every chapter, a piece arrives at each step.
 const stepped=!!after.state.expedition.pieceSteps,newChapter=stepped?!!before&&after.state.completed>before.state.completed:newPiece;
 const pieceName=pieceReward?.title??after.piece,{finished,completed,total}=after.state;
 const unlocks=rewards.filter(r=>r.kind!=='piece'),openedWorld=unlocks.find(r=>r.kind==='world');
 const mastery=masteryCopy(save.hints),chapter=mainChapter(after.chapter.id);
 const subtitle=!newPiece?(newChapter?`Bölüm ${chapter?.number} tamamlandı.`:'Bölümü yeniden tamamladın.'):after.state.pieces===6?'Albüm tamamlandı.':`${['','İlk','İkinci','Üçüncü','Dördüncü','Beşinci'][after.state.pieces]} parça senin!`;
 return <div ref={root} className={'journey-result world-reward'+(newChapter?' has-new-piece':'')}>
  <p className="result-subtitle">{subtitle}</p>
  <div className="result-star-stage" aria-label={`Bu tur ${save.stars} / 3 yıldız`}>
   {[0,1,2].map(i=><div className={'result-star'+(i<save.stars?' earned':'')} key={i}><Star fill={i<save.stars?'currentColor':'none'} aria-hidden="true"/></div>)}
  {best?.complete&&<small className="result-best">En iyi: {'★'.repeat(Math.max(best.stars,save.stars))}</small>}</div>
  <details className="journey-result-details">
   <summary className="result-world" aria-label={`${pieceName} · Albüm ve tur ayrıntıları`}>
    <span className="result-world-medallion" aria-label={stepped?`${after.state.expedition.title}: ${completed} / ${total} bölüm`:`${after.state.album.title}: ${after.state.pieces} / 6 albüm parçası`}>
     <span className="result-world-art"><SceneArt theme={after.chapter.themeId} journeyId={after.chapter.id} eager/></span>
     <svg className="result-world-pieces" viewBox="0 0 200 200" aria-hidden="true">{finished.map((earned,i)=>{const arc=ringArc(i,total,51,4);return <circle key={i} cx="100" cy="100" r="93" pathLength="360" strokeDasharray={arc.strokeDasharray} data-arc={arc.dash} transform={`rotate(${arc.angle} 100 100)`} className={'world-piece'+(earned?' earned':'')+(newChapter&&i===after.position?' just-earned':'')}/>;})}</svg>
     <span className="result-world-count" aria-hidden="true">{completed}/{total}</span>
    </span>
    <span className="result-world-caption"><b>{pieceName}</b>{newPiece?<small>Albümüne eklendi</small>:stepped&&after.untilPiece>0&&<small>{after.untilPiece} bölüm sonra albümünde</small>}{openedWorld&&<small className="result-unlock-notice">Sıradaki dünyanın yolu açıldı</small>}</span>
   </summary>
   <div className="result-record">
    {chapter&&<p>Bölüm {chapter.number} tamamlandı</p>}
    {!newPiece&&<p>{stepped&&!after.earned?'Sıradaki parça':'Albümündeki parça'} · {after.piece}</p>}
    <p>{timeLabel(save.elapsed)} · {save.hints} ipucu</p>
    <p>Albüm: {before?.state.pieces??after.state.pieces}/6 → {after.state.pieces}/6 parça</p>
    {unlocks.map(r=><p key={r.id}>{r.kind==='world'?'Sıradaki dünya':r.kind==='bonus'?(stepped?'Kutlama bölümü açıldı':'Final bölümü açıldı'):'Albüm'} · {r.title}</p>)}
    {reward}<p>{mastery.label}. {mastery.rule}</p>
    {best?.complete&&<p>Önceki en iyi turun · {best.stars} yıldız · {timeLabel(best.elapsed)}</p>}
   </div>
  </details>
 </div>;
}
