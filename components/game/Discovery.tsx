'use client';
import {playableJourney} from '@/lib/game/journey-revisions';
import {worldChapter} from '@/lib/game/world-presentation';
import {useState} from 'react';
import {ArrowRight,BookOpen,Check,Compass,Gift,Sparkles} from 'lucide-react';
import {mainChapter} from '@/lib/game/main-journey';
import {discoveryState,expeditionTheme,type ExpeditionState,type DiscoveryReward} from '@/lib/game/discovery';
import type {Progress} from '@/lib/game/progress';
import {SceneArt} from './SceneArt';
import {Modal} from './common';

export function CollectionScene({state,compact=false}:{state:ExpeditionState;compact?:boolean}){
 return <div className={'collection-scene relative overflow-hidden'+(compact?' compact':'')+(state.complete?' assembled':'')} role="img" aria-label={`${state.album.title}, ${state.pieces}/6 parça tamamlandı`}>
  <SceneArt theme={expeditionTheme(state.expedition)} worldId={state.expedition.id}/>
  <div className="collection-mosaic">{state.earned.map((earned,i)=><span className={earned?'revealed':'covered'} key={state.expedition.pieces[i]}>{earned?<i><Check size={12}/></i>:<b>{i+1}</b>}</span>)}</div>
  {state.complete&&<span className="collection-ribbon absolute right-2 bottom-2"><Check size={13}/>Albüm tamam</span>}
 </div>;
}

export function DiscoveryResult({progress,themeId,rewards}:{progress:Progress;themeId:string;rewards:DiscoveryReward[]}){
 const state=discoveryState(progress).find(s=>s.expedition.id===themeId);if(!state)return null;
 return <div className="my-3 grid gap-2 rounded-xl bg-violet-50 p-3 text-slate-900" aria-label="Albüm parçaların"><div className="grid grid-cols-2 items-center gap-2 [&_b]:block"><CollectionScene state={state} compact/><span><small>{state.complete?'ALBÜM TAMAM':rewards.length?'ALBÜM PARÇAN':'PARÇAN ALBÜMÜNDE'}</small><b>{state.album.title}</b><em>{state.pieces}/6 parça · Kalıcı koleksiyonun</em></span></div>{rewards.length>0&&<ul>{rewards.map(r=><li key={r.id}><span className={'kt-icon reward-'+r.kind}>{r.kind==='piece'?<Gift size={18}/>:r.kind==='world'?<Compass size={18}/>:r.kind==='album'?<BookOpen size={18}/>:<Sparkles size={18}/>}</span><span><b>{r.title}</b><small>{r.description}</small></span><Check size={15}/></li>)}</ul>}{!rewards.length&&<p>Bu parçayı daha önce keşfettin. En iyi sonucun ve parçan korunuyor.</p>}</div>;
}

export function DiscoveryAlbums({progress,onMap}:{progress:Progress;onMap:(worldId?:string)=>void}){
 const states=discoveryState(progress),[selectedId,setSelectedId]=useState<string|null>(null),selected=states.find(s=>s.expedition.id===selectedId);
 return <><div className="discovery-album-grid grid min-w-0 gap-3">{states.map(s=><button className={'discovery-album-card'+(s.complete?' complete':'')} key={s.expedition.id} onClick={()=>setSelectedId(s.expedition.id)}><CollectionScene state={s}/><div><span className="eyebrow">{s.complete?'TAMAMLANDI':s.bonusUnlocked?'SON PARÇA AÇIK':'ALBÜM'}</span><h3>{s.album.title}</h3><p>{s.album.description}</p><span className="album-piece-dots flex items-center gap-1" aria-label={`${s.pieces}/6 parça`}>{s.earned.map((earned,i)=><i className={earned?'earned':''} key={i}>{earned?<Check size={12}/>:i+1}</i>)}</span><small>{s.pieces}/6 parça <span>Parçaları gör <ArrowRight size={14}/></span></small></div></button>)}</div>{selected&&<Modal className="game-library-sheet text-start" title={selected.album.title} onClose={()=>setSelectedId(null)}><CollectionScene state={selected}/><p className="my-2 block text-sm">{selected.pieces}/6 parça tamamlandı. Her parçanın nasıl açılacağı belli; kazandıkların kalıcı.</p><ol className="collection-piece-list">{selected.expedition.pieceSteps?selected.expedition.pieceSteps.map((step,i)=><li className={selected.earned[i]?'earned':''} key={step}><span>{selected.earned[i]?<Check size={16}/>:i+1}</span><div><b>{selected.expedition.pieces[i]}</b><small>{selected.earned[i]?'Albümünde':`${step} bölüm bitince · ${selected.completed}/${step}`}</small></div>{i===5&&<Sparkles size={17}/>}</li>):[...selected.chapters,selected.bonus].map((j,i)=><li className={selected.earned[i]?'earned':''} key={j.id}><span>{selected.earned[i]?<Check size={16}/>:i+1}</span><div><b>{selected.expedition.pieces[i]}</b><small>{selected.earned[i]?'Albümünde':`Bölüm ${mainChapter(j.id)?.number??i+1} · ${worldChapter(j.id,playableJourney(j.id,progress)?.revision)?.topic??j.title}`}</small></div>{i===5&&<Sparkles size={17}/>}</li>)}</ol><button className="button primary full" onClick={()=>{setSelectedId(null);onMap(selected.expedition.id);}}>Bölümleri aç<ArrowRight size={17}/></button></Modal>}</>;
}
