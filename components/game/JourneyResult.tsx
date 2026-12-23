'use client';
import {Star} from '@/components/ui/icons';
import {useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {journeyGoal,masteryCopy} from '@/lib/game/achievement-view';
import type {DiscoveryReward} from '@/lib/game/discovery';
import type {Progress,SavedLevel} from '@/lib/game/progress';
import {chapterCard} from '@/lib/game/word-notebook';
import {TRIAL_LANGUAGE} from '@/lib/game/features';
import {mainChapter} from '@/lib/game/main-journey';
import {istanbulDay,timeLabel} from '@/lib/game/engine';
import {datePostcard} from '@/lib/game/postcards';
import {PostcardArt} from './Postcard';
import type {SceneKind} from '@/lib/game/scene';
import {SceneArt} from './SceneArt';
import {Bird,StickerArt,WorldAir} from './GameArt';
import {ringArc} from '@/lib/game/world-ring';
import {WordCardLine,WordCardMini} from './WordNotebook';
import {playResultSequence} from '@/lib/game/result-motion';

/** Light and the world's own petals or snow, behind the result of a chapter that gave a sticker. */
export function StickerGlow({scene}:{scene:SceneKind}){return <div className="result-glow" aria-hidden="true"><span className="result-rays"/><WorldAir scene={scene} count={14}/></div>;}
/** Aims the rays, which sit behind the whole window, at the medallion once it has its place, and plays the reward once. */
export function useResultMotion(root:RefObject<HTMLDivElement|null>,id:string|undefined,animated:boolean){
 useLayoutEffect(()=>{
  const medal=root.current?.querySelector('.result-world-medallion'),dialog=root.current?.closest('dialog');
  if(!medal||!dialog||typeof ResizeObserver==='undefined')return;
  const aim=()=>{const a=medal.getBoundingClientRect(),b=dialog.getBoundingClientRect();if(a.height)dialog.style.setProperty('--glow-y',Math.round(a.y+a.height/2-b.y)+'px');};
  const seen=new ResizeObserver(aim);seen.observe(medal);return ()=>seen.disconnect();
 },[root,id]);
 useLayoutEffect(()=>root.current&&animated?playResultSequence(root.current,true):undefined,[root,id,animated]);
}
/** The three stars of this run. */
export function ResultStars({stars,children}:{stars:number;children?:ReactNode}){
 return <div className="result-star-stage" aria-label={`Bu tur ${stars} / 3 yıldız`}>{[0,1,2].map(i=><div className={'result-star'+(i<stars?' earned':'')} key={i}><Star fill={i<stars?'currentColor':'none'} aria-hidden="true"/></div>)}{children}</div>;
}
export function JourneyResult({before,after,rewards,save,best,reward,nextStop,saves,animateReward=true}:{/** Everything finished so far, for the word notebook. */saves?:Progress['saves'];/** The world that comes next, once this one is finished. */nextStop?:string;animateReward?:boolean;reward?:ReactNode;before:ReturnType<typeof journeyGoal>;after:ReturnType<typeof journeyGoal>;rewards:DiscoveryReward[];save:SavedLevel;best?:SavedLevel}){
 const root=useRef<HTMLDivElement>(null);
 useResultMotion(root,after?.chapter.id,animateReward);
 // The world this very chapter finished: its dated postcard takes the place of the world ring.
 const finishedWorld=after&&rewards.some(r=>r.kind==='album')?after.state.expedition.id:null;
 const [postDay]=useState(()=>finishedWorld?datePostcard(finishedWorld,istanbulDay()):undefined);
 if(!after)return null;
 const pieceReward=rewards.find(r=>r.id.startsWith(`piece:${after.state.expedition.id}:`)),newPiece=!!pieceReward;
 // Twenty-chapter worlds: the ring still fills every chapter, a piece arrives at each step.
 const stepped=!!after.state.expedition.pieceSteps,newChapter=stepped?!!before&&after.state.completed>before.state.completed:newPiece;
 // The sticker just won, or the next one on its way.
 const world=after.state.expedition,stickerAt=pieceReward?Number(pieceReward.id.split(':').at(-1)):after.pieceIndex;
 const pieceName=pieceReward?.title??after.piece,{finished,completed,total}=after.state;
 const unlocks=rewards.filter(r=>r.kind!=='piece'),openedWorld=unlocks.find(r=>r.kind==='world');
 const mastery=masteryCopy(save.hints),chapter=mainChapter(after.chapter.id);
 const subtitle=!newPiece?(newChapter?`Bölüm ${chapter?.number} tamamlandı.`:'Bölümü yeniden tamamladın.'):after.state.pieces===6?'Albüm tamamlandı.':`${['','İlk','İkinci','Üçüncü','Dördüncü','Beşinci'][after.state.pieces]} çıkartma senin!`;
 // A little-known word of this chapter goes into the notebook, the first time the chapter is finished.
 const wordCard=!TRIAL_LANGUAGE&&saves&&newChapter?chapterCard(after.chapter.id):undefined,cardPlace=wordCard&&!newPiece&&!openedWorld;
 if(finishedWorld){
  const {chapters,bonus}=after.state,all=[...chapters,bonus];
  return <div ref={root} className={'journey-result world-reward has-postcard has-new-piece'+(nextStop?' has-next-stop':'')}>
   <p className="result-subtitle">Kartpostalın hazır</p>
   <ResultStars stars={save.stars}/>
   <details className="journey-result-details">
    <summary className="result-postcard" aria-label={`${world.title} kartpostalı · Albüm ve tur ayrıntıları`}><PostcardArt worldId={world.id} chapters={total} words={all.reduce((sum,c)=>sum+c.words.length,0)} day={postDay}/><Bird pose="fly" className="postcard-courier"/></summary>
    <div className="result-record">{chapter&&<p>Bölüm {chapter.number} tamamlandı</p>}{newPiece&&<p>Son çıkartman · {pieceName}</p>}<p>{timeLabel(save.elapsed)} · {save.hints} ipucu</p>{reward}<p>{mastery.label}. {mastery.rule}</p></div>
   </details>
   {nextStop&&<p className="postcard-next"><span>Sıradaki dünya</span><b>{nextStop}</b></p>}
  </div>;
 }
 return <div ref={root} className={'journey-result world-reward'+(newChapter?' has-new-piece':'')+(newPiece?' has-new-sticker':'')+(wordCard&&!cardPlace?' has-word-line':'')}>
  <p className="result-subtitle">{subtitle}</p>
  <ResultStars stars={save.stars}>{best?.complete&&<small className="result-best">En iyi: {'★'.repeat(Math.max(best.stars,save.stars))}</small>}</ResultStars>
  <details className="journey-result-details">
   <summary className="result-world" aria-label={`${pieceName} · Albüm ve tur ayrıntıları`}>
    <span className="result-world-medallion" aria-label={stepped?`${after.state.expedition.title}: ${completed} / ${total} bölüm`:`${after.state.album.title}: ${after.state.pieces} / 6 albüm çıkartması`}>
     <span className="result-world-art"><SceneArt theme={after.chapter.themeId} journeyId={after.chapter.id} eager/></span>
     <svg className="result-world-pieces" viewBox="0 0 200 200" aria-hidden="true">{finished.map((earned,i)=>{const arc=ringArc(i,total,51,4);return <circle key={i} cx="100" cy="100" r="93" pathLength="360" strokeDasharray={arc.strokeDasharray} data-arc={arc.dash} transform={`rotate(${arc.angle} 100 100)`} className={'world-piece'+(earned?' earned':'')+(newChapter&&i===after.position?' just-earned':'')}/>;})}</svg>
     {newPiece&&<><StickerArt worldId={world.id} index={stickerAt} className="result-sticker"/><Bird pose="cheer" className="result-bird"/></>}
     <span className="result-world-count" aria-hidden="true">{completed}/{total}</span>
    </span>
    {!cardPlace&&<><span className="result-world-caption"><b>{pieceName}</b>{newPiece?<small>Albümüne eklendi</small>:stepped&&after.untilPiece>0&&<small>{after.untilPiece} bölüm sonra albümünde</small>}{openedWorld&&<small className="result-unlock-notice">Sıradaki dünyanın yolu açıldı</small>}</span>
    <span className="result-stickers" aria-hidden="true">{after.state.earned.map((earned,i)=><span key={i} className={'result-slot'+(earned?' is-earned':'')+(newPiece&&i===stickerAt?' is-new':'')}>{earned?<StickerArt worldId={world.id} index={i}/>:'?'}</span>)}</span></>}
   </summary>
   <div className="result-record">
    {chapter&&<p>Bölüm {chapter.number} tamamlandı</p>}
    {!newPiece&&<p>{stepped&&!after.earned?'Sıradaki çıkartma':'Albümündeki çıkartma'} · {after.piece}</p>}
    <p>{timeLabel(save.elapsed)} · {save.hints} ipucu</p>
    <p>Albüm: {before?.state.pieces??after.state.pieces}/6 → {after.state.pieces}/6 çıkartma</p>
    {unlocks.map(r=><p key={r.id}>{r.kind==='world'?'Sıradaki dünya':r.kind==='bonus'?(stepped?'Kutlama bölümü açıldı':'Final bölümü açıldı'):'Albüm'} · {r.title}</p>)}
    {reward}<p>{mastery.label}. {mastery.rule}</p>
    {best?.complete&&<p>Önceki en iyi turun · {best.stars} yıldız · {timeLabel(best.elapsed)}</p>}
   </div>
  </details>
  {saves&&wordCard&&(cardPlace?<WordCardMini card={wordCard} saves={saves}/>:<WordCardLine card={wordCard} saves={saves}/>)}
 </div>;
}
