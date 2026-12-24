'use client';
import {useMemo,useState} from 'react';
import {MapCard,WorldMap,tabOfWorld,type MapTab} from './WorldMap';
import {Button} from '../ui/GameUI';
import {chapterPace} from '@/lib/game/journey-flow';
import {Album,Check,ChevronLeft,ChevronRight,LayoutGrid,Lock,Play,Star} from '@/components/ui/icons';
import type {Progress} from '@/lib/game/progress';
import {EXPEDITIONS,expeditionTheme} from '@/lib/game/discovery';
import {mainJourneyChapters,mainJourneyState} from '@/lib/game/main-journey';
import {worldChapter} from '@/lib/game/world-presentation';
import type {SoloConfig} from './Solo';
import {SceneArt} from './SceneArt';
import {Modal} from './common';
import {SPECIAL_NAMES,chapterSpecial} from '@/lib/game/special-boards';

export function ChapterPicker({progress,onPlay,onClose,worldId,onAlbums}:{progress:Progress;onPlay:(config:SoloConfig)=>void;onClose:()=>void;worldId?:string;onAlbums?:()=>void}){
 const chapters=mainJourneyChapters(progress),state=mainJourneyState(progress);
 const currentWorld=chapters.find(c=>c.chapter.id===state.current?.chapter.id)?.world.expedition.id??EXPEDITIONS.at(-1)!.id;
 const [selected,setSelected]=useState<string|null>(worldId??null),[chosen,setChosen]=useState(worldId??currentWorld),[tab,setTab]=useState<MapTab>(()=>tabOfWorld(worldId??currentWorld));
 const states=useMemo(()=>new Map(chapters.map(c=>[c.world.expedition.id,c.world])),[chapters]);
 const world=selected?EXPEDITIONS.find(w=>w.id===selected):undefined;
 const items=world?chapters.filter(c=>c.world.expedition.id===world.id):[];
 const status=items[0]?.world;
 const play=(item:typeof chapters[number])=>{if(!item.unlocked)return;onClose();onPlay({themeId:item.chapter.themeId,level:0,journey:item.chapter.id,campaign:true,...(item.complete?{practice:true}:{})});};
 const firstOpen=(list:typeof chapters)=>list.find(item=>item.number===state.current?.number)??list.find(item=>item.unlocked&&!item.complete);
 const next=firstOpen(items),target=states.get(chosen)!,start=firstOpen(chapters.filter(c=>c.world.expedition.id===chosen));
 if(!world)return <Modal title="Yolculuğum" className="chapter-picker game-library-sheet journey-map map-window" onClose={onClose} footer={<>
   <MapCard state={target}/>
   <div className="map-actions">{start&&<Button kind="play" onClick={()=>play(start)}>{start.continuing?'Devam et':`Bölüm ${start.number}`}</Button>}
    <Button kind="secondary" onClick={()=>setSelected(chosen)}><LayoutGrid size={18} aria-hidden="true"/>Bölümler</Button>
    {onAlbums&&<Button kind="secondary" className="map-albums" aria-label="Albümlerim" onClick={onAlbums}><Album size={20} aria-hidden="true"/></Button>}</div>
  </>}>
  <p className="sr-only">{state.completed}/{state.total} bölüm tamamlandı</p>
  <WorldMap states={states} currentWorld={currentWorld} chosen={chosen} onChoose={setChosen} tab={tab} onTab={setTab}/>
 </Modal>;
 return <Modal title={world.title} className="chapter-picker game-library-sheet journey-map" onClose={onClose}><div className="grid min-w-0 gap-3">
  {status&&<>
   <button className="text-button journey-map-back" onClick={()=>setSelected(null)}><ChevronLeft size={18}/>Dünyalar</button>
   <section className={'grid min-w-0 gap-3'+(!status.unlocked?' is-locked':'')}>
    <div className="chapter-world-cover relative min-h-24 overflow-hidden rounded-2xl"><SceneArt theme={expeditionTheme(world)} worldId={world.id}/><div><span>Dünya {EXPEDITIONS.indexOf(world)+1} · {status.completed}/{status.total} tamamlandı</span></div></div>
    {!status.unlocked&&<p className="chapter-lock-note"><Lock size={15}/>{status.previousTitle}: {status.remaining} bölüm daha tamamla.</p>}
    <div className="chapter-picker-grid grid gap-2">{items.map(item=>{const special=chapterSpecial(item.chapter);return <button key={item.chapter.id} disabled={!item.unlocked} onClick={()=>play(item)} data-chapter-state={item.complete?'complete':!item.unlocked?'locked':item.number===state.current?.number?'current':'playable'} className={item.complete?'is-complete':''} aria-label={`Bölüm ${item.number}: ${worldChapter(item.chapter.id,item.chapter.revision)?.topic??item.chapter.title}${special?` · ${SPECIAL_NAMES[special]}`:''} · ${item.complete?'Tekrar oyna':item.continuing?'Devam et':item.unlocked?'Oyna':'Kilitli'}`}>
     <span>{item.complete?<Check size={15}/>:!item.unlocked?<Lock size={15}/>:<Play size={15}/>}<b>{item.number}</b></span><em>{worldChapter(item.chapter.id,item.chapter.revision)?.topic??item.chapter.title}</em><small>{item.complete?<span aria-label={`${item.stars} yıldız`}>{[0,1,2].map(i=><Star key={i} size={11} fill={i<item.stars?'currentColor':'none'}/>)}</span>:item.continuing?'Devam et':special?SPECIAL_NAMES[special]:chapterPace(item.chapter.id,item.chapter.revision)?.kind==='challenge'?chapterPace(item.chapter.id,item.chapter.revision)?.label:item.chapter.clues?'Bilmece':`${item.chapter.words.length} kelime`}</small>
    </button>;})}</div>
    {next&&<button className="button primary full journey-map-play" onClick={()=>play(next)}><Play size={18}/>Bölüm {next.number} · {next.continuing?'Devam et':'Oyna'}<ChevronRight size={20}/></button>}
   </section>
  </>}
 </div></Modal>;
}
