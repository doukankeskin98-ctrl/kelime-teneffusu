'use client';
import {useState} from 'react';
import {Button,Window} from '@/components/ui/GameUI';
import {ChevronRight} from '@/components/ui/icons';
import {sceneImage} from '@/lib/game/scene';
import {SEASON_WINDOWS,seasonState,type SeasonEvent,type SeasonProgress,type SeasonState,type SeasonWindow} from '@/lib/game/season';
import {Bird,ItemArt,StickerPicture,WorldAir} from './GameArt';
import {useGameDay} from './useGameDay';

const spokenDay=(date:string)=>new Date(date+'T12:00:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'long',timeZone:'UTC'});
/** What the home button and the album card say about the calendar, most useful thing first. */
function invitation(state:SeasonState){
 const next=state.windows.find(w=>w.n===state.next),waiting=state.windows.filter(w=>w.state==='today'||w.state==='open').length;
 if(state.complete)return 'Bütün pencereler açıldı';
 if(!next)return `Yarın ${state.opened+1}. pencere`;
 return next.started?`${next.n}. pencerede kaldın`:next.state==='today'?`${next.n}. pencere açıldı`:`${waiting} pencere bekliyor`;
}
/** The calendar's place on the home screen: a windowsill under the world, only while the season lasts. */
export function SeasonEntry({state,onOpen}:{state:SeasonState;onOpen:()=>void}){
 const line=invitation(state);
 return <button type="button" className="season-entry" onClick={onOpen} aria-haspopup="dialog" aria-label={`${state.event.title} · ${line} · ${state.found} / ${SEASON_WINDOWS} çıkartma`}>
  <ItemArt item="bahar-pencere"/>
  <span><b>{state.event.title}</b><small>{line}</small></span>{state.next&&<em className="kt-day-count" data-ready="true" aria-hidden="true">Yeni</em>}
 </button>;
}
/** The calendar's page in the album. It stays there after the season. */
export function SeasonCard({state,onOpen}:{state:SeasonState;onOpen:()=>void}){
 const shown=state.windows.filter(w=>w.state==='found').slice(-6);
 return <button type="button" className="album-card season-card" data-complete={state.complete||undefined} onClick={onOpen} aria-label={`${state.event.title} · ${state.complete?'tamamlandı':`${state.found}/${SEASON_WINDOWS} çıkartma`}`}>
  <span className="album-card-head"><b>{state.event.title}</b>{state.complete?<span className="album-stamp is-small">TAMAM</span>:<i>{state.found}/{SEASON_WINDOWS}</i>}<ChevronRight aria-hidden="true"/></span>
  <span className="album-row" aria-hidden="true">{shown.map(w=><StickerPicture key={w.n} src={w.sticker.art}/>)}{Array.from({length:6-shown.length},(_,i)=><StickerPicture key={'x'+i} src={state.event.stickers[shown.length+i]!.art} className="is-missing"/>)}</span>
 </button>;
}

function Tile({item,picked,fresh,onPick}:{item:SeasonWindow;picked:boolean;fresh:boolean;onPick:()=>void}){
 const {n,state,sticker,started}=item,found=state==='found';
 return <button type="button" className="season-tile" data-state={state} data-fresh={fresh||undefined} aria-pressed={picked} onClick={onPick}
  aria-label={`${n}. pencere · ${found?sticker.name:state==='closed'?spokenDay(item.date)+' günü açılacak':started?'yarım kaldı':state==='today'?'bugün açıldı':'seni bekliyor'}`}>
  <i aria-hidden="true"/>{found?<StickerPicture src={sticker.art}/>:<b>{n}</b>}<i aria-hidden="true"/>
 </button>;
}
/** Sixteen shutters, one opens each day. A touch on a waiting window plays it; every other touch explains itself. */
export function SeasonCalendar({event,seasons,fresh,onPlay,onClose}:{event:SeasonEvent;seasons:SeasonProgress|undefined;/** The window finished just now. */fresh?:number;onPlay:(window:number,again:boolean)=>void;onClose:()=>void}){
 const state=seasonState(event,seasons,useGameDay()),[picked,setPicked]=useState<number|null>(fresh??null);
 const item=state.windows.find(w=>w.n===picked),next=state.windows.find(w=>w.n===state.next);
 const pick=(w:SeasonWindow)=>{if(w.state==='today'||w.state==='open')onPlay(w.n,false);else setPicked(w.n);};
 const won=item?.state==='found'?item.sticker:state.complete?event.special:null,justNow=!!fresh&&picked===fresh&&item?.state==='found',justAll=justNow&&state.complete;
 const [head,line]=justAll?[`${event.special.name} da senin!`,'On altı pencerenin hepsini açtın']
  :justNow?[`${item.sticker.name} takvimde!`,next?`Sırada ${next.n}. pencere var`:`Yarın ${state.opened+1}. pencere açılacak`]
  :item?.state==='found'?[item.sticker.name,`${item.n}. pencere · ${spokenDay(item.date)}`]
  :item?.state==='closed'?[`${item.n}. pencere kapalı`,`${spokenDay(item.date)} günü açılacak`]
  :next?.started?[`${next.n}. pencerede kaldın`,'Kaldığın yerden sürer']
  :next?.state==='today'?[`${next.n}. pencere bugün açıldı`,'İçinde bir bölüm ve bir çıkartma var']
  :next?[`${next.n}. pencere seni bekliyor`,'Kaçırdığın pencere kapanmaz']
  :state.complete?[event.special.name,'On altı pencerenin hepsini açtın']
  :[`Yarın ${state.opened+1}. pencere açılacak`,'Bugünkü çıkartman hazır'];
 const again=!next&&!justNow&&item?.state==='found';
 return <Window title={event.title} badge={state.complete?'Takvim tamam':state.daysLeft>1?`${state.daysLeft} gün kaldı`:state.daysLeft===1?'Son pencere':'Bütün pencereler açık'} className="season-calendar" panelArt={sceneImage(event.scene)} onClose={onClose}>
  <WorldAir scene={event.scene}/>
  <p className="season-place">{event.place}</p>
  <div className="season-grid" role="group" aria-label={`Pencereler, ${state.found} / ${SEASON_WINDOWS} çıkartma`}>{state.windows.map(w=><Tile key={w.n} item={w} picked={picked===w.n} fresh={fresh===w.n} onPick={()=>pick(w)}/>)}</div>
  <div className="season-note"><p role="status"><b>{head}</b><small>{line}</small></p>{won?<StickerPicture key={won.art} src={(justAll?event.special:won).art} className="season-won"/>:<Bird pose={item?.state==='closed'?'spyglass':'cheer'}/>}</div>
  {next?<button type="button" className="kt-hero season-go" onClick={()=>onPlay(next.n,false)}><b>{next.started?'Devam et':`${next.n}. günü oyna`}</b></button>
   :again?<Button kind="play" onClick={()=>onPlay(item.n,true)}>Yeniden oyna</Button>
   :<Button kind="secondary" onClick={onClose}>{state.phase==='over'?'Kapat':'Yolculuğa dön'}</Button>}
 </Window>;
}
