'use client';
import {LOCALE} from '@/lib/i18n/language';
import {useState,type CSSProperties,type ReactNode} from 'react';
import {readBird} from '@/lib/game/medal-claims';
import {Bird,type BirdPose} from './GameArt';
import {ReactionFace} from './MatchVersus';
import {seatStyle} from '@/lib/game/stroke-color';
import {Crown} from '@/components/ui/icons';
import type {ArenaParticipant,ArenaSeries} from '@/lib/game/server';
import {PlayerSafety} from './PlayerSafety';

/** A head-to-head card only for a two-player match. In a bigger room someone who left
 * stays on the board, so every other player can still be reported. */
export const arenaDuel=(people:ArenaParticipant[])=>people.length===2;
/** The headline a player reads first. Server ranks decide; ties share a rank. An unknown
 * rank (the player is missing from the result) never reads as a podium place. */
export function arenaOutcomeTitle(winner:string|null,you:string,rank:number|undefined,duel:boolean){
 if(winner===you)return 'Kazandın!';
 if(winner===null&&rank===1)return 'Berabere';
 if(!duel&&rank!==undefined&&rank<=3)return `${rank}. oldun`;
 return duel?'İyi mücadele':'Maç bitti';
}

const initial=(name:string)=>name.trim().slice(0,1).toLocaleUpperCase(LOCALE)||'?';
const PAGE=10;
/** Your own passport bird, everybody else's initial; a reaction sent after the match lands on the same face. */
function Portrait({p,mine,crowned}:{p:ArenaParticipant;mine:boolean;crowned:boolean}){
 const [bird]=useState<BirdPose>(readBird);
 return <span className="arena-avatar" aria-hidden="true" style={p.seat===undefined?undefined:{...seatStyle(p.seat),background:'var(--seat-pattern,none),var(--seat)',color:'var(--cell-ink,var(--k-letter))'} as CSSProperties}>{mine?<Bird pose={bird}/>:initial(p.name)}{crowned&&<Crown/>}{p.react&&<i key={p.react.at} className="react-pop"><ReactionFace kind={p.react.kind}/></i>}</span>;
}

/**
 * The finished-match board: a head-to-head card for two players, a podium plus the rest
 * of the field for groups. Reporting stays one tap away for every other player.
 */
export function ArenaOutcome({people,you,winner,round,reason,total,series,reactions,children}:{people:ArenaParticipant[];you:string;winner:string|null;round:number;reason:string;total:number;series?:ArenaSeries;/** The faces to send, right under the result so they never fall below the fold. */reactions?:ReactNode;children?:ReactNode}){
 const ranked=[...people].sort((a,b)=>a.rank-b.rank),me=ranked.find(p=>p.id===you);
 const rival=ranked.find(p=>p.id!==you),duel=arenaDuel(people)&&!!me&&!!rival;
 return <div className="arena-outcome">
  <p className="arena-outcome-kicker">Maç {round} · {reason}</p>
  {!duel&&me&&me.rank>3&&<p className="arena-outcome-me">Sıran <b>{me.rank}/{people.length}</b> · <b>{me.score}</b> puan</p>}
  {duel?<Versus me={me!} rival={rival!} winner={winner} total={total}/>:<Field ranked={ranked} you={you} winner={winner} total={total} reactions={reactions}/>}
  {duel&&reactions}
  {children}
  {series&&series.rounds>0&&<SeriesLine series={series} you={you} duel={duel} rival={rival}/>}
 </div>;
}

function Versus({me,rival,winner,total}:{me:ArenaParticipant;rival:ArenaParticipant;winner:string|null;total:number}){
 const sum=me.score+rival.score,share=sum?Math.round(me.score/sum*100):50;
 const side=(p:ArenaParticipant,mine:boolean)=><div className={'arena-vs-side'+(winner===p.id?' is-winner':'')+(mine?' is-you':'')}>
  <Portrait p={p} mine={mine} crowned={winner===p.id}/>
  <b className="arena-vs-name">{p.name}</b>
  <small className="arena-vs-tag">{mine?'Sen':p.left?'Ayrıldı':'Rakip'}</small>
  <strong className="arena-vs-score">{p.score}<small> puan</small></strong>
  <span className="arena-vs-words">{p.count}/{total} kelime</span>
  {!mine&&<PlayerSafety id={p.id} name={p.name}/>}
 </div>;
 return <section className="arena-versus" aria-label="Düello sonucu">
  {side(me,true)}<span className="arena-vs-mark" aria-hidden="true">VS</span>{side(rival,false)}
  <div className="arena-vs-bar" aria-hidden="true"><i style={{'--share':share+'%'} as CSSProperties}/></div>
 </section>;
}

function Field({ranked,you,winner,total,reactions}:{ranked:ArenaParticipant[];you:string;winner:string|null;total:number;reactions?:ReactNode}){
 const podium=ranked.slice(0,3),rest=ranked.slice(3);
 // Open on the page that holds the player, so their own rank is always on screen.
 const [page,setPage]=useState(()=>Math.max(0,Math.floor(rest.findIndex(p=>p.id===you)/PAGE)));
 const pages=Math.max(1,Math.ceil(rest.length/PAGE)),current=Math.min(page,pages-1);
 // Read in rank order; CSS stands the winner in the middle (second, first, third).
 return <>
  <ol className="arena-podium" aria-label="İlk üç">{podium.map(p=><li key={p.id} className={(p.id===you?'is-you ':'')+(winner===p.id?'is-winner':'')} data-place={Math.min(p.rank,3)}>
   <Portrait p={p} mine={p.id===you} crowned={winner===p.id}/>
   <b className="arena-podium-name">{p.name}</b>{p.id===you&&<small className="arena-vs-tag">Sen</small>}
   <strong>{p.score}<small> puan</small></strong>
   <small className="arena-podium-words">{p.left?'Ayrıldı':`${p.count}/${total} kelime`}</small>
   <span className="arena-podium-step"><em>{p.rank}</em></span>
   {p.id!==you&&<PlayerSafety id={p.id} name={p.name}/>}
  </li>)}</ol>
  {reactions}
  {rest.length>0&&<ol className="arena-field" aria-label="Diğer oyuncular" start={4}>{rest.slice(current*PAGE,current*PAGE+PAGE).map(p=><li key={p.id} className={p.id===you?'is-you':''}>
   <em>{p.rank}</em><b>{p.name}{p.id===you&&<small> · Sen</small>}</b><span>{p.left?'Ayrıldı':`${p.count}/${total}`}</span><strong>{p.score}</strong>
   {p.id!==you&&<PlayerSafety id={p.id} name={p.name}/>}
  </li>)}</ol>}
  {pages>1&&<nav className="arena-field-pages" aria-label="Oyuncu sayfaları"><button className="text-button" disabled={current===0} onClick={()=>setPage(current-1)}>Önceki</button><span>{current+1}/{pages}</span><button className="text-button" disabled={current===pages-1} onClick={()=>setPage(current+1)}>Sonraki</button></nav>}
 </>;
}

function SeriesLine({series,you,duel,rival}:{series:ArenaSeries;you:string;duel:boolean;rival?:ArenaParticipant}){
 const mine=series.players.find(p=>p.id===you)?.wins??0;
 if(duel&&rival){
  const theirs=series.players.find(p=>p.id===rival.id)?.wins??0;
  return <p className="arena-outcome-series">Oda serisi <b>Sen {mine} – {theirs} {rival.name}</b></p>;
 }
 const leader=series.players.find(p=>p.rank===1);
 return <p className="arena-outcome-series">Oda galibiyetleri <b>Sen {mine}{leader&&leader.id!==you?` · Lider ${leader.name} ${leader.wins}`:''}</b></p>;
}
