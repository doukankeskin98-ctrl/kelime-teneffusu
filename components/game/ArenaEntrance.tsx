'use client';
import {LOCALE} from '@/lib/i18n/language';
import {useState,type ReactNode} from 'react';
import {ChevronRight,Clock,Flag,RefreshCw,ShieldCheck,Trophy} from '@/components/ui/icons';
import {Button,Group,Row,Section,Tile,Window} from '@/components/ui/GameUI';
import {nearbyPlayers,timeLeft,type LeagueView} from '@/lib/game/league-rules';
import {sceneImage} from '@/lib/game/scene';
import {Bird,ItemArt} from './GameArt';
import {LeagueBadge,LeagueRow,LeagueWelcome,LeagueWindow,leagueTitle,promotionLine} from './LeagueWindow';
import {useLeague} from './useLeague';

const DAY=86400000;
const welcomeKey=(owner?:string)=>'kt-league-welcome-v1:'+(owner??'device');
const readWelcome=(owner?:string)=>{try{return localStorage.getItem(welcomeKey(owner))??'';}catch{return '';}};

/** The stadium gate: your place this week, one big way in, and everything else a step below it. */
export function ArenaEntrance({authenticated,ownerId,online,busy,notice,preferences,lastMatch,onQuick,onDuel,onRoom,onFriends,onChallenge,onRankings,onRules,onLogin,onClose,children}:{
 authenticated:boolean;ownerId?:string;online:boolean;busy:boolean;notice?:ReactNode;preferences:ReactNode;lastMatch:{score:number;round:number}|null;
 onQuick:()=>void;onDuel:()=>void;onRoom:()=>void;onFriends?:()=>void;onChallenge?:()=>void;onRankings:()=>void;onRules:()=>void;onLogin:()=>void;onClose:()=>void;children?:ReactNode}){
 const {league,failed,retry}=useLeague(authenticated&&online),[table,setTable]=useState(false),[welcomed,setWelcomed]=useState(()=>readWelcome(ownerId));
 const risen=league?.open&&league.last?.promoted&&welcomed!==String(league.last.week)?league.last:null;
 const closeWelcome=()=>{if(!risen)return;const week=String(risen.week);setWelcomed(week);try{localStorage.setItem(welcomeKey(ownerId),week);}catch{}};
 const waiting=league?.waiting??0;
 return <><Window title="Arena" surface="arena" className="arena-window arena-entrance" panelArt={sceneImage('stadium')} onClose={onClose}>
  <section className="entrance-stage">
   <span className="entrance-beams" aria-hidden="true"><i/><i/></span>
   <ItemArt item="trophy" className="entrance-cup"/>
   <h3 className="entrance-league">{league?.open&&<LeagueBadge tier={league.tier}/>}{league?leagueTitle(league):'Haftalık yarış'}</h3>
   {!authenticated?<button type="button" className="entrance-card is-note" onClick={onLogin}><Bird pose="wave"/><span><b>Adını seç, sahaya çık</b><small>Maçlarda ve haftalık yarışta bu adla görünürsün.</small></span><ChevronRight aria-hidden="true"/></button>
   :league?<StandingCard league={league} onOpen={()=>setTable(true)}/>
   :failed?<button type="button" className="entrance-card is-note" onClick={retry}><Bird pose="sad"/><span><b>Sıralama şu an gelmedi</b><small>Yine de maça girebilirsin. Yeniden denemek için dokun.</small></span><RefreshCw aria-hidden="true"/></button>
   :<div className="entrance-card is-waiting" role="status" aria-label="Haftalık sıralama geliyor"><i/><i/><i/><i/></div>}
   <button type="button" className="kt-hero entrance-go" disabled={busy||!online} onClick={onQuick}><span><b>Hızlı eşleş</b><small>2+ oyuncu · 120 saniye</small></span>{waiting>0&&<em>{waiting} kişi bekliyor</em>}</button>
   <div className="entrance-pair"><Button kind="secondary" disabled={busy||!online} onClick={onRoom}>Özel oda</Button>{onFriends&&<Button kind="secondary" onClick={onFriends}>Arkadaşlarım</Button>}</div>
   {notice}
  </section>
  <section className="entrance-more" aria-label="Diğer maçlar ve tercihler">
   <div className="kt-tiles">
    <Tile title="Dereceli düello" note="Bire bir, puanın tamamı yazılır" icon={<ShieldCheck/>} tone="gold" disabled={busy||!online} onClick={onDuel}/>
    {onChallenge&&<Tile title="Meydan okuma" note="Arkadaşın sonra oynasın" icon={<Flag/>} tone="blue" onClick={onChallenge}/>}
   </div>
   <Section title="Maç tercihleri">{preferences}</Section>
   <Group><Row icon={<Trophy/>} title="Sıralama" onClick={onRankings}/><Row icon={<Clock/>} title="Kurallar" onClick={onRules}/>{lastMatch&&<Row icon={<Trophy/>} title={`Son maç · Maç ${lastMatch.round}`} note={`${lastMatch.score.toLocaleString(LOCALE)} puan`}/>}</Group>
  </section>
  {children}
 </Window>
 {league&&table&&<LeagueWindow league={league} onClose={()=>setTable(false)} onPlay={()=>{setTable(false);onQuick();}}/>}
 {risen&&!table&&<LeagueWelcome last={risen} onClose={closeWelcome}/>}</>;
}

/** Your own place with the players just around it. The whole card opens the full list. */
function StandingCard({league,onOpen}:{league:LeagueView;onOpen:()=>void}){
 const left=Math.max(0,league.ends-league.serverNow),near=nearbyPlayers(league.players);
 return <button type="button" className={'entrance-card'+(near.length?'':' is-note')} onClick={onOpen}>
  {near.length?<><span className="entrance-card-head"><b>{league.me?`Bu hafta ${league.me.rank}. sıradasın`:'Bu hafta henüz oynamadın'}</b><small data-late={left<DAY||undefined}>{timeLeft(left,true)} kaldı</small></span>
   {near.map((p,i)=><LeagueRow key={i} player={p} tag="span"/>)}
   <small className="entrance-card-foot">{promotionLine(league)}<ChevronRight aria-hidden="true"/></small></>
  :<><Bird pose="spyglass"/><span><b>Haftanın ilk puanı seni bekliyor</b><small>Bir maç oyna, listenin başına adını yazdır.</small></span><ChevronRight aria-hidden="true"/></>}
 </button>;
}
