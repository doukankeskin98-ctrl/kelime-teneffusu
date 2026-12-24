'use client';
import {LOCALE} from '@/lib/i18n/language';
// Arena lobby (18 December 2026): the pre-match twin of the result podium. Same stadium,
// gold title, green action and white "leave" pill; players sit in seats. On a shared board
// each seat shows the color its owner inks words with in the match (server `seat`).
import {inkPattern} from '@/lib/game/stroke-color';
import {useEffect,useState,type CSSProperties,type ReactNode} from 'react';
import {ArrowRight,Check,Clock,Copy,Globe,Grid3x3,HelpCircle,LoaderCircle,Puzzle,Share2,Swords,Trophy} from '@/components/ui/icons';
import type {ArenaParticipant,RoomView} from '@/lib/game/server';
import {lobbySeats,SHARED_BOARD_MAX} from '@/lib/game/arena-lobby';
import {foreignLanguage} from '@/lib/i18n/play-language';
import {serverText} from '@/lib/i18n/server-text';
import {PlayerSafety} from './PlayerSafety';

const clock=(ms:number)=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
/** Ticks once a second only while it is on screen; the arena clock does not tick in the lobby. */
function WaitClock({since}:{since:number}){
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const id=setInterval(()=>{if(!document.hidden)setNow(Date.now());},1000);return ()=>clearInterval(id);},[]);
 return <span className="arena-lobby-live">Bekleme <b>{clock(now-since)}</b></span>;
}

/** Seats with their own page state (12 a page), so the lobby itself stays a plain function. */
function LobbyBench({room,members,group,shared,friend,searching,onInvite}:{room:RoomView;members:ArenaParticipant[];group:boolean;shared:boolean;friend:boolean;searching:boolean;onInvite?:()=>void}){
 const page=12,[want,setCurrent]=useState(0);
 const seats=lobbySeats(members,{group,shared}),pages=Math.ceil(seats.length/page),current=Math.min(want,pages-1),shown=seats.slice(current*page,current*page+page);
 const readyCount=members.filter(p=>p.ready).length,capped=!group||seats.some(s=>s.color);
 return <div className="arena-lobby-bench">
    <div className="arena-lobby-bench-head"><span>Oyuncular <b>{members.length}{capped?'/'+seats.length:''}</b></span><span>{readyCount} hazır</span></div>
    <ol className={'arena-lobby-seats'+(seats.length===2?' is-duo':'')} aria-label="Odadaki oyuncular">{shown.map((s,i)=>s.player
     ?<li key={s.player.id} className={'arena-seat'+(s.color?'':' is-plain')+(s.player.id===room.you.id?' is-you':'')+(s.player.ready?' is-ready':'')} style={s.color?{'--seat':s.color,'--seat-pattern':`var(--pat-${inkPattern(s.color)})`} as CSSProperties:undefined}>
       <span className="arena-seat-avatar" aria-hidden="true">{[...s.player.name][0]?.toLocaleUpperCase(LOCALE)??'?'}{s.player.ready&&<i className="arena-seat-ok"><Check/></i>}{s.player.id===room.you.id&&<i className="arena-seat-you">SEN</i>}</span>
       <b>{s.player.name}{s.player.id===room.you.id&&<span className="sr-only"> · Sen</span>}</b>
       <small>{!s.player.online?'Bağlantı yok':s.player.ready?'Hazır':'Bekliyor'}</small>
       {s.player.id!==room.you.id&&<PlayerSafety id={s.player.id} name={s.player.name}/>}
      </li>
     :<li key={'open'+i} className={'arena-seat is-open'+(s.color?'':' is-plain')+(searching?' is-searching':'')} style={s.color?{'--seat':s.color,'--seat-pattern':`var(--pat-${inkPattern(s.color)})`} as CSSProperties:undefined}>
       <span className="arena-seat-avatar" aria-hidden="true">{(searching||friend)&&<><i/><i/></>}{friend?'+':searching?'?':''}</span>
       <b>{searching?'Aranıyor':'Boş'}</b>
       {friend?<><small>Davet et</small>{onInvite&&<button type="button" className="arena-seat-add" aria-label="Bu koltuğa arkadaşını davet et" onClick={onInvite}/>}</>:searching&&<small aria-hidden="true"><span className="arena-lobby-dots"><i/><i/><i/></span></small>}
      </li>)}</ol>
    {pages>1&&<nav className="arena-lobby-pages" aria-label="Oyuncu sayfaları"><button className="text-button" disabled={current===0} onClick={()=>setCurrent(current-1)}>Önceki</button><span>{current+1}/{pages}</span><button className="text-button" disabled={current>=pages-1} onClick={()=>setCurrent(current+1)}>Sonraki</button></nav>}
   </div>;
}

export function ArenaLobby({room,members,group,host,busy,joinedAt,share,error,reconnecting,waitAlternative,onLeave,onReady,onStart,onShare,onRecover,onRules,onSeries,onPrevious,onChallenge}:{
 room:RoomView;members:ArenaParticipant[];group:boolean;host:boolean;busy:boolean;joinedAt:number;share:string;error:string;reconnecting:boolean;waitAlternative:boolean;
 onLeave:()=>void;onReady:()=>void;onStart:()=>void;onShare:()=>void;onRecover:()=>void;onRules:()=>void;onSeries?:()=>void;onPrevious?:()=>void;onChallenge:()=>void;
}){
 const friend=room.kind==='friend',waiting=room.phase==='waiting',cancelled=room.phase==='cancelled';
 // A quick room only finds new players in its first round; after a rematch the others have left for good.
 const deserted=waiting&&room.kind==='quick'&&(room.round>1||!!room.lastResult),searching=waiting&&!friend&&!deserted;
 const shared=group&&room.boardMode!=='separate';
 const sharedNow=shared&&members.length<=SHARED_BOARD_MAX;
 const kicker=`${friend?'Özel oda':group?'Birlikte Arena':'Dereceli düello'} · Maç ${room.round}`;
 const title=cancelled?'Oda kapandı':waiting?(friend?(host?'Odan hazır':'Odaya katıldın'):deserted?'Oyuncular ayrıldı':'Rakip aranıyor'):room.you.ready?'Hazırsın':'Maça hazırlan';
 const sub:ReactNode=cancelled?serverText(room.reason):waiting?(friend?(host?'Kodu paylaş, arkadaşların katılsın':'Diğer oyuncular bekleniyor'):deserted?'Yeni maç için Arena’ya dön':<WaitClock since={joinedAt}/>)
  :room.you.ready?(group&&room.kind==='quick'?'Herkes hazır olunca maç 5 saniyede başlar':group&&!host?'Oda sahibinin başlatması bekleniyor':group?'Herkes hazır olunca maçı başlat':'Rakibin hazır olunca düello başlar'):'Hazır olunca aşağıya dokun';
 const clue=group&&room.roundKind==='clue',language=foreignLanguage(room.language);
 const rule=!group?'İlk bitiren kazanır · süre dolarsa en yüksek puan':sharedNow?'Kelimeyi ilk çizen kapar · en yüksek puan kazanır':'Herkes kendi tahtasında · ilk bitiren kazanır';
 const startable=!cancelled&&!waiting&&group&&host&&room.kind!=='quick'&&room.you.ready;
 return <section className="arena-lobby" aria-labelledby="arena-lobby-title">
  <header className="arena-lobby-top">
   <button className="arena-lobby-back" aria-label={cancelled?'Arena’ya dön':'Odadan ayrıl'} disabled={busy} onClick={onLeave}><ArrowRight style={{transform:'rotate(180deg)'}}/></button>
   <p className="arena-lobby-kicker">{kicker}</p>
   <button className="arena-lobby-help" aria-label="Arena kuralları" onClick={onRules}><HelpCircle/></button>
  </header>
  <div className="arena-lobby-stage">
   <h1 id="arena-lobby-title" className="arena-lobby-title">{title}</h1>
   {/* The wait clock ticks every second, so it stays out of the live region. */}
   <p className="arena-lobby-sub" role={searching?undefined:'status'}>{sub}</p>
   {!cancelled&&<LobbyBench room={room} members={members} group={group} shared={shared} friend={friend} searching={searching} onInvite={friend&&!busy?onShare:undefined}/>}
   {!cancelled&&<ul className="arena-lobby-facts" aria-label="Maç">
    <li>{clue?<Puzzle aria-hidden="true"/>:<Swords aria-hidden="true"/>}{!group?'Kelime düellosu':clue?'Bilmeceli tur':'Normal tur'}</li>
    <li><Clock aria-hidden="true"/>120 sn</li>
    {group&&<li><Grid3x3 aria-hidden="true"/>{sharedNow?'Ortak tahta':'Ayrı tahtalar'}</li>}
    {language&&<li className="is-language"><Globe aria-hidden="true"/>{language}</li>}
   </ul>}
   {!cancelled&&<p className="arena-lobby-rule">{rule}</p>}
   {group&&!cancelled&&room.nextRoundKind&&room.nextRoundKind!==room.roundKind&&<p className="arena-lobby-rule">Sonraki maç · <b>{room.nextRoundKind==='clue'?'Bilmeceli tur':'Normal kelime turu'}</b></p>}
   {friend&&!cancelled&&<div className="arena-lobby-code-wrap"><p className="arena-lobby-label">Oda kodu</p>
    <div className="arena-lobby-code"><span className="sr-only">{[...room.code].join(' ')}</span><span aria-hidden="true">{[...room.code].map((c,i)=><i key={i}>{c}</i>)}</span>
     {!waiting&&<button className="arena-lobby-copy" aria-label="Davet bağlantısını paylaş" disabled={busy} onClick={onShare}><Copy/></button>}</div></div>}
   {(onSeries||onPrevious)&&<div className="arena-lobby-links">{onSeries&&<button className="text-button" onClick={onSeries}><Trophy size={17}/>Oda galibiyetleri</button>}{onPrevious&&<button className="text-button" onClick={onPrevious}>Önceki maç sonucu</button>}</div>}
  </div>
  <footer className="arena-lobby-foot">
   {room.roundUnavailable&&<p className="error-box" role="status">{serverText(room.roundUnavailable)}</p>}
   {waitAlternative&&<div className="arena-lobby-alt"><p>Beklemek istemezsen aynı bulmacada farklı saatlerde yarışabilirsin.</p><button className="arena-lobby-pill" disabled={busy} onClick={onChallenge}>Meydan okumaya geç <ArrowRight size={18}/></button></div>}
   {cancelled?null:waiting?(friend
     ?<button className="arena-lobby-cta" disabled={busy} onClick={onShare}><Share2/>Arkadaş davet et</button>
     :!waitAlternative&&searching&&<p className="arena-lobby-hint">Bir oyuncu daha gelince hazırlık başlar</p>)
    :startable
     ?<button className="arena-lobby-cta is-gold" disabled={!(room.canStart??(members.length>=2&&members.every(p=>p.ready)))||busy} onClick={onStart}>{busy?<LoaderCircle className="spin"/>:null}Maçı başlat <ArrowRight/></button>
     :<button className="arena-lobby-cta" disabled={room.you.ready||busy} onClick={onReady}>{busy?<LoaderCircle className="spin"/>:<Check/>}{room.you.ready?'Hazırsın':'Hazırım'}</button>}
   {share&&<p className="arena-lobby-hint" role="status">{share}</p>}
   {reconnecting&&<p className="arena-lobby-hint" role="status">Bağlantı yenileniyor…</p>}
   {error&&<div className="error-box" role="alert">{error}<button className="text-button" disabled={busy} onClick={onRecover}>Odayı kontrol et</button></div>}
   <button className="arena-lobby-pill" disabled={busy} onClick={onLeave}>{cancelled||deserted?'Arena’ya dön':'Odadan ayrıl'}</button>
  </footer>
 </section>;
}
