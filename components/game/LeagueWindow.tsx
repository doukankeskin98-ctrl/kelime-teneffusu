'use client';
import {LOCALE} from '@/lib/i18n/language';
import {ChevronUp} from '@/components/ui/icons';
import {Button,Window} from '@/components/ui/GameUI';
import {LEAGUE_OPENS_AT,LEAGUE_TIERS,TOP_TIER,leagueArt,timeLeft,toNextPlace,type LeaguePlayer,type LeagueView} from '@/lib/game/league-rules';
import {Bird} from './GameArt';
import {PlayerFace} from './MatchVersus';

/* Small, already sized WebP art that ships inside the app: next/image has nothing to add. */
/* eslint-disable @next/next/no-img-element */
export const LeagueBadge=({tier}:{tier:number})=><img className="league-badge" src={leagueArt(tier)} alt="" aria-hidden="true" width="288" height="288" decoding="async" draggable="false"/>;
export const leagueTitle=(league:LeagueView)=>league.open?LEAGUE_TIERS[league.tier]!.name:'Haftalık yarış';
export const promotionLine=({open,promotes,tier,opensAt=LEAGUE_OPENS_AT}:LeagueView)=>!open?`Bir haftada ${opensAt} oyuncu olunca ligler açılır`:tier>=TOP_TIER?'En üst ligdesin, yerini koru':promotes>0?`İlk ${promotes} kişi ${LEAGUE_TIERS[tier+1]!.to} çıkar`:'Ligine oyuncu bekleniyor';

/** One row of the race, the same on the entrance card and in the full list. */
export const LeagueRow=({player,tag:Tag='li'}:{player:LeaguePlayer;tag?:'li'|'span'})=><Tag className={'league-row'+(player.you?' is-you':'')}>
 <em>{player.rank}</em><PlayerFace name={player.name} seat={player.rank%4} mine={player.you}/><b>{player.you?'Sen':player.name}</b><strong>{player.points.toLocaleString(LOCALE)}<span className="sr-only"> puan</span></strong>
</Tag>;

export function LeagueWindow({league,onPlay,onClose}:{league:LeagueView;onPlay:()=>void;onClose:()=>void}){
 const {players,open,tier}=league,up=open?players.filter(p=>p.rank<=league.promotes):[],rest=players.slice(up.length),next=toNextPlace(players);
 return <Window title={leagueTitle(league)} surface="arena" className="travel-window league-window" onClose={onClose} footer={<Button kind="play" onClick={onPlay}>Hızlı eşleş</Button>}>
  <p className="travel-line">Hafta bitimine {timeLeft(league.ends-league.serverNow)}</p>
  <ol className="league-badges" data-closed={!open||undefined} aria-label="Ligler">{LEAGUE_TIERS.map((t,i)=><li key={t.id} aria-current={open&&i===tier?'step':undefined}><LeagueBadge tier={i}/><span>{t.short}</span></li>)}</ol>
  {!open&&players.length>0&&<div className="travel-note"><Bird pose="spyglass"/><p><b>Ligler henüz kapalı</b><small>{promotionLine(league)}. Bu hafta {league.active??players.length} oyuncu yarıştı.</small></p></div>}
  {players.length===0?<div className="league-empty"><Bird pose="spyglass"/><b>Haftanın ilk puanı seni bekliyor</b><small>Bir maç oyna, listenin başına adını yazdır.{!open&&' '+promotionLine(league)+'.'}</small></div>
  :<div className="league-sheet">
   {up.length>0&&<><ol className="league-list is-up" aria-label="Lig atlayan sıralar">{up.map((p,i)=><LeagueRow key={i} player={p}/>)}</ol><p className="league-line"><ChevronUp aria-hidden="true"/>{promotionLine(league)}</p></>}
   {rest.length>0&&<ol className="league-list" aria-label="Haftalık sıralama" start={up.length+1}>{rest.map((p,i)=><LeagueRow key={i} player={p}/>)}</ol>}
   <p className="league-gap">{next?`${next.rank}. sıraya ${next.points.toLocaleString(LOCALE)} puan kaldı`:league.me?'Bu hafta en önde sen varsın!':'İlk maçınla bu listeye girersin'}</p>
  </div>}
  <p className="travel-line">Dereceli düelloda puanının tamamı, hızlı maçta yarısı yazılır. Özel oda bu yarışa yazılmaz.</p>
 </Window>;
}

/** Once, after a week that ended with a promotion. */
export function LeagueWelcome({last,onClose}:{last:NonNullable<LeagueView['last']>;onClose:()=>void}){
 const tier=Math.min(TOP_TIER,last.tier+1);
 return <Window compact title="Lig atladın!" surface="arena" className="travel-window league-welcome" onClose={onClose} footer={<Button kind="play" onClick={onClose}>Harika!</Button>}>
  <div className="league-rise"><LeagueBadge tier={tier}/><Bird pose="cheer"/></div>
  <p className="league-rise-text"><b>{LEAGUE_TIERS[tier]!.name}</b><small>Geçen hafta {last.rank}. oldun ve {LEAGUE_TIERS[tier]!.to} çıktın. Bu haftanın yarışı başladı.</small></p>
 </Window>;
}
