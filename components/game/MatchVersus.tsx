'use client';
import {LOCALE} from '@/lib/i18n/language';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {timeLabel,type Cell} from '@/lib/game/engine';
import {seatColor,seatStyle} from '@/lib/game/stroke-color';
import {REACTIONS,REACTION_REST_MS,reactionImage,tugShare,type ScoreGain,type TakenWord} from '@/lib/game/match-feel';
import {readBird} from '@/lib/game/medal-claims';
import type {ArenaParticipant,ArenaReaction} from '@/lib/game/server';
import {Bird,type BirdPose} from './GameArt';

/* Small, already sized WebP art that ships inside the app: next/image has nothing to add. */
/* eslint-disable @next/next/no-img-element */
const initial=(name:string)=>name.trim().slice(0,1).toLocaleUpperCase(LOCALE)||'?';
export const ReactionFace=({kind,className=''}:{kind:number;className?:string})=><img className={'react-face '+className} src={reactionImage(kind)} alt="" aria-hidden="true" width="144" height="144" decoding="async" draggable="false"/>;

/** One player's portrait: your own passport bird, everybody else their initial in their seat color. */
export function PlayerFace({name,seat,mine=false,react}:{name:string;seat?:number;mine?:boolean;react?:ArenaReaction}){
 const [bird]=useState<BirdPose>(readBird);
 return <span className={'match-face'+(mine?' is-you':'')} aria-hidden="true" style={seatStyle(seat??(mine?0:1)) as CSSProperties}>
  {mine?<Bird pose={bird}/>:<b>{initial(name)}</b>}
  {react&&<i key={react.at} className="react-pop"><ReactionFace kind={react.kind}/></i>}
 </span>;
}
/** Two faces, two scores, one clock and the bar they push against each other. */
export function MatchVersus({me,rival,players,seconds,urgent,gains}:{me:ArenaParticipant;rival?:ArenaParticipant;players:number;seconds:number;urgent:boolean;gains:readonly ScoreGain[]}){
 const group=players>2,share=tugShare(me.score,rival?.score??0);
 const side=(p:ArenaParticipant,mine:boolean)=>{const gain=gains.find(g=>g.id===p.id);return <div className={'match-side'+(mine?' is-you':'')}>
  <PlayerFace name={p.name} seat={p.seat} mine={mine} react={p.react}/>
  <span className="match-who"><small key={gain?.key} data-away={!!gain||undefined}>{mine?group?`Sen · ${p.rank}/${players}`:'Sen':p.left?'Ayrıldı':p.name}</small><strong key={p.score}>{p.score.toLocaleString(LOCALE)}<span className="sr-only"> puan</span></strong></span>
  {gain&&<em key={gain.key} aria-hidden="true">+{gain.points}</em>}
 </div>;};
 return <div className="match-versus" data-lead={me.score===(rival?.score??0)?undefined:me.score>(rival?.score??0)?'me':'rival'}>
  {side(me,true)}
  <span className={'arena-clock match-clock'+(urgent?' is-urgent':'')} role="timer" aria-label={`Kalan süre ${timeLabel(seconds)}`}>{timeLabel(seconds)}</span>
  {rival?side(rival,false):<div className="match-side"/>}
  <i className="match-tug" aria-hidden="true" style={{'--share':share+'%','--mine':seatColor(me.seat??0),'--theirs':seatColor(rival?.seat??1),'--mine-pattern':`var(--pat-${me.seat??0})`,'--theirs-pattern':`var(--pat-${rival?.seat??1})`} as CSSProperties}><i/></i>
 </div>;
}
/** The word somebody else just took, named where it lies on the board. */
export function TakenFlag({taken,rows,columns,at}:{taken:TakenWord;rows:number;columns:number;at:(cell:Cell)=>Cell}){
 const a=at(taken.a),b=at(taken.b),x=(a[1]+b[1]+1)/2/columns*100,y=(a[0]+b[0]+1)/2/rows*100;
 // Pushed back by the same share as it is moved in, so even a long name never hangs over the edge of the board.
 return <span className="taken-flag" aria-hidden="true" style={{...seatStyle(taken.seat),left:x+'%',translate:-x+'% -50%',top:Math.max(6,Math.min(94,y))+'%'} as CSSProperties}>{taken.name} kaptı!{taken.points>0&&<b> +{taken.points}</b>}</span>;
}
/** Four faces and no text. On a short screen they wait behind one button. */
export function ReactionTray({onSend,inline=false}:{onSend:(kind:number)=>void;inline?:boolean}){
 const [open,setOpen]=useState(false),[resting,setResting]=useState(false),timer=useRef<ReturnType<typeof setTimeout>>(undefined);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const send=(kind:number)=>{if(resting)return;setOpen(false);setResting(true);clearTimeout(timer.current);timer.current=setTimeout(()=>setResting(false),REACTION_REST_MS);onSend(kind);};
 return <div className={'react-dock'+(inline?' is-inline':'')} data-open={open||undefined}>
  {!inline&&<button type="button" className="react-toggle" aria-expanded={open} aria-label="Tepki gönder" onClick={()=>setOpen(!open)}><ReactionFace kind={0}/></button>}
  <div className="react-tray" role="group" aria-label="Tepkiler">{REACTIONS.map((r,kind)=><button key={r.id} type="button" aria-label={r.name} aria-disabled={resting||undefined} onClick={()=>send(kind)}><ReactionFace kind={kind}/></button>)}</div>
 </div>;
}
