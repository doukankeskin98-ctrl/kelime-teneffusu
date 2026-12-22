import {playableJourney} from './journey-revisions.ts';
import {discoveryState,worldGate} from './discovery.ts';
import type {Progress} from './progress.ts';

/** Presentation only: never writes progress or invents an award for a standard level. */
export function journeyGoal(progress:Pick<Progress,'saves'>,journeyId?:string){
 if(!journeyId)return null;
 const states=discoveryState(progress),index=states.findIndex(s=>s.chapters.some(j=>j.id===journeyId)||s.bonus.id===journeyId);
 if(index<0)return null;
 const state=states[index]!,chapters=[...state.chapters,state.bonus],position=chapters.findIndex(j=>j.id===journeyId),chapter=playableJourney(journeyId,progress)??chapters[position]!,nextWorld=states[index+1];
 const steps=state.expedition.pieceSteps,gate=worldGate(state.expedition),entry=index?worldGate(states[index-1]!.expedition):gate;
 const milestone=!state.unlocked?{label:`${state.previousTitle}: ${state.remaining} bölüm daha`,value:entry-state.remaining,total:entry}
  :nextWorld&&!nextWorld.unlocked?{label:`${nextWorld.expedition.title} için ${Math.max(0,gate-state.done)} ${steps?'bölüm':'durak'} daha`,value:Math.min(gate,state.done),total:gate}
  :!state.bonusUnlocked?{label:`Albümün son bölümüne ${state.chapters.length-state.done} bölüm kaldı`,value:state.done,total:state.chapters.length}
  :!state.complete?{label:'Son bölüm açık · Albümünü tamamla',value:state.pieces,total:6}
  :{label:'Altı çıkartma da albümünde',value:6,total:6};
 // Longer worlds give a piece every few chapters: show the next one still to come.
 const waiting=state.earned.indexOf(false),pieceIndex=steps?(waiting<0?state.earned.length-1:waiting):position;
 return {state,chapter,piece:state.expedition.pieces[pieceIndex]!,pieceIndex,position,earned:state.earned[pieceIndex]!,
  /** Chapters left until that piece; zero once it is in the album. */
  untilPiece:steps&&waiting>=0?steps[waiting]!-state.completed:0,milestone};
}

export function masteryCopy(hints:number){
 const stars=3-Math.min(2,Math.max(0,hints));
 return {stars,label:stars===3?'İpucusuz bitirdin':stars===2?'Bir ipucuyla bitirdin':'Bölümü tamamladın',rule:'0 ipucu: 3 yıldız · 1 ipucu: 2 yıldız · 2–3 ipucu: 1 yıldız. Süre yıldızı etkilemez.'};
}
