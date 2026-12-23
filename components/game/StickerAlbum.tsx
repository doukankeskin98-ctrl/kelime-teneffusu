'use client';
import {useEffect,useMemo,useState} from 'react';
import {Check,ChevronRight} from '@/components/ui/icons';
import {discoveryState,expeditionTheme,type ExpeditionState} from '@/lib/game/discovery';
import {earnedMask,firstSeen,freshPieces,readSeen,writeSeen} from '@/lib/game/album-seen';
import {stickerNote} from '@/lib/game/sticker-notes';
import type {Progress} from '@/lib/game/progress';
import type {SoloConfig} from './Solo';
import {albumSeasons,type SeasonEvent} from '@/lib/game/season';
import {SeasonCard} from './SeasonCalendar';
import {useGameDay} from './useGameDay';
import {Bird,StickerArt} from './GameArt';
import {SceneArt} from './SceneArt';
import {Button} from '../ui/GameUI';
import {Modal} from './common';

/** Finished chapters this piece still needs, in the player's words. */
function pieceStatus(state:ExpeditionState,index:number){
 if(state.earned[index])return 'Senin';
 const step=state.expedition.pieceSteps?.[index];
 if(step===undefined)return `${index+1}. bölümde`;
 const left=step-state.completed;return left===1?'1 bölüm kaldı':state.completed?`${left} bölüm kaldı`:`${step} bölüm bitince`;
}
function Sheet({state}:{state:ExpeditionState}){
 return <span className="album-row" aria-hidden="true">{state.earned.map((on,i)=><StickerArt key={i} worldId={state.expedition.id} index={i} className={on?'':'is-missing'}/>)}</span>;
}
function AlbumCard({state,fresh,onOpen}:{state:ExpeditionState;fresh:boolean;onOpen:()=>void}){
 return <button type="button" className="album-card" data-complete={state.complete||undefined} data-locked={!state.unlocked||undefined} onClick={onOpen}
  aria-label={`${state.album.title} · ${state.complete?'tamamlandı':state.unlocked?`${state.pieces}/6 çıkartma`:'henüz açılmadı'}${fresh?' · yeni çıkartma var':''}`}>
  <span className="album-card-head"><b>{state.expedition.title}</b>{fresh?<em>YENİ</em>:state.complete?<span className="album-stamp is-small">TAMAM</span>:<i>{state.pieces}/6</i>}<ChevronRight aria-hidden="true"/></span>
  <Sheet state={state}/>
 </button>;
}

export function StickerAlbum({state,fresh,onClose,onMap,onPlay}:{state:ExpeditionState;fresh:readonly boolean[];onClose:()=>void;onMap:()=>void;onPlay?:(config:SoloConfig)=>void}){
 const newest=fresh.lastIndexOf(true),last=state.earned.lastIndexOf(true),[picked,setPicked]=useState(newest>=0?newest:last>=0?last:0);
 const world=state.expedition,name=world.pieces[picked]!,note=state.earned[picked]?stickerNote(world.id,picked):null,next=state.next;
 return <Modal className="sticker-album" title="Albüm" onClose={onClose} footer={<>
   {next&&onPlay&&<Button kind="play" onClick={()=>onPlay({themeId:next.themeId,level:0,journey:next.id,campaign:true})}><small>Sıradaki çıkartma</small>{state.nextPiece}</Button>}
   {!(next&&onPlay)&&<Button kind="primary" onClick={onMap}>Bölümleri aç</Button>}</>}>
  <figure className="album-photo"><SceneArt theme={expeditionTheme(world)} worldId={world.id} eager/><figcaption><h3>{world.title}</h3><span>{state.pieces}/6 çıkartma</span></figcaption>
   {state.completed>0&&<span className="album-stamp" aria-hidden="true">{state.complete?<><b>ALBÜM</b><i>★</i><b>TAMAM</b></>:<><b>{state.completed} BÖLÜM</b><i>★</i><b>GEÇİLDİ</b></>}</span>}</figure>
  <div className="album-grid">{world.pieces.map((piece,i)=><button type="button" key={piece} aria-pressed={picked===i} onClick={()=>setPicked(i)} data-earned={state.earned[i]||undefined}>
   <span><StickerArt worldId={world.id} index={i} className={state.earned[i]?'':'is-missing'}/>{fresh[i]&&<em>YENİ</em>}</span>
   <b>{piece}</b><small>{state.earned[i]&&<Check aria-hidden="true"/>}{pieceStatus(state,i)}</small></button>)}</div>
  <div className="album-note" role="status"><Bird pose={state.earned[picked]?'wave':'spyglass'}/><p><b>{name}</b>{state.earned[picked]?note??'Bu çıkartma artık hep senin.':state.unlocked?`${pieceStatus(state,picked)}. Yıldız şartı yok, ipucu kullanabilirsin.`:'Bu dünya açılınca toplamaya başlayacaksın.'}</p></div>
  {next&&onPlay&&<button type="button" className="album-chapters" onClick={onMap}>Bölümleri aç</button>}
 </Modal>;
}

/** Every album, the player's current one first. */
export function AlbumShelf({progress,onMap,onPlay,onSeason}:{onSeason?:(event:SeasonEvent)=>void;progress:Progress;onMap:(worldId?:string)=>void;onPlay?:(config:SoloConfig)=>void}){
 const states=useMemo(()=>discoveryState(progress),[progress]);
 const [seen,setSeen]=useState(()=>readSeen()??firstSeen(states.map(s=>({id:s.expedition.id,earned:s.earned}))));
 const [openId,setOpenId]=useState<string|null>(null),[fresh,setFresh]=useState<readonly boolean[]>([]),[all,setAll]=useState(false);
 useEffect(()=>{writeSeen(seen);},[seen]);
 const opened=states.filter(s=>s.unlocked),locked=states.filter(s=>!s.unlocked),current=opened.find(s=>s.next)??opened.at(-1)!;
 const mine=[current,...opened.filter(s=>s!==current).reverse()],coming=all?locked:locked.slice(0,2);
 const total=states.reduce((n,s)=>n+s.pieces,0),selected=states.find(s=>s.expedition.id===openId);
 const open=(s:ExpeditionState)=>{setFresh(freshPieces(seen,s.expedition.id,s.earned));setSeen({...seen,[s.expedition.id]:earnedMask(s.earned)});setOpenId(s.expedition.id);};
 const card=(s:ExpeditionState)=><AlbumCard key={s.expedition.id} state={s} fresh={freshPieces(seen,s.expedition.id,s.earned).some(Boolean)} onOpen={()=>open(s)}/>;
 // Season calendars: on top while their windows open, below the player's own albums afterwards.
 const seasons=albumSeasons(progress.seasons,useGameDay()),running=seasons.some(s=>s.phase==='running');
 const seasonShelf=onSeason&&seasons.length>0&&<section className="album-shelf" aria-label="Mevsim takvimleri">{seasons.map(s=><SeasonCard key={s.event.id} state={s} onOpen={()=>onSeason(s.event)}/>)}</section>;
 return <>
  <p className="album-total"><Bird pose="cheer"/><span><b>{total} çıkartman var</b><small>Toplam {states.length*6} çıkartma, {states.filter(s=>s.complete).length} dolu albüm</small></span></p>
  {running&&seasonShelf}
  <section className="album-shelf" aria-label="Albümlerin">{mine.map(card)}</section>
  {!running&&seasonShelf}
  {locked.length>0&&<section className="album-shelf" aria-label="Sıradaki albümler"><h3 className="kt-caption">Sıradaki albümler</h3>{coming.map(card)}{!all&&locked.length>2&&<Button kind="secondary" onClick={()=>setAll(true)}>{locked.length-2} albüm daha gör</Button>}</section>}
  {selected&&<StickerAlbum state={selected} fresh={fresh} onClose={()=>setOpenId(null)} onMap={()=>{setOpenId(null);onMap(selected.expedition.id);}} onPlay={onPlay&&(config=>{setOpenId(null);onPlay(config);})}/>}
 </>;
}
