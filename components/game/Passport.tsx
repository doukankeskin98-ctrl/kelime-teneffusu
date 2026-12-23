'use client';
import {LOCALE} from '@/lib/i18n/language';
import {useState} from 'react';
import {Check} from '@/components/ui/icons';
import {EXPEDITIONS,type ExpeditionState} from '@/lib/game/discovery';
import {postcardLines,postmarkDay,readPostcards} from '@/lib/game/postcards';
import {PASSPORT_BIRDS,readBird,writeBird} from '@/lib/game/medal-claims';
import {PROFILE_STEPS,profileTitle} from '@/lib/game/glossary';
import {Window} from '../ui/GameUI';
import {STAMP_INKS} from '../ui/art-palette';
import {Bird,type BirdPose} from './GameArt';
import {PostcardArt,SharePostcard} from './Postcard';
import {TrailBadge} from './WordTrail';

/** One finished world, stamped in the passport. The same ink and tilt every time it is opened. */
export function WorldStamp({title,index,day}:{title:string;index:number;day?:string}){
 const lines=postcardLines(title,true).map(l=>l.toLocaleUpperCase(LOCALE)),ink=STAMP_INKS[(index*7)%STAMP_INKS.length],tilt=((index*37)%19)-9,size=Math.min(13.5,96/Math.max(...lines.map(l=>l.length)));
 return <svg className="world-stamp" viewBox="0 0 120 120" aria-hidden="true"><g transform={`rotate(${tilt} 60 60)`} fill="none" stroke={ink} strokeWidth="2.6">
  <circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="49" strokeWidth="1.2"/>
  <path d="M60 47l3.7 8.3 9 1-6.7 6.1 1.9 8.9-7.9-4.5-7.9 4.5 1.9-8.9-6.7-6.1 9-1Z" transform={lines.length>1?'':'translate(0 6)'} fill={ink} stroke="none"/>
  <g fill={ink} stroke="none" fontWeight="900" textAnchor="middle" fontSize={size}>
   <text x="60" y={lines.length>1?39:44}>{lines[0]}</text>{lines[1]&&<text x="60" y="87">{lines[1]}</text>}
   {day&&<text x="60" y={lines[1]?99:88} fontSize="9.5" fontWeight="800">{postmarkDay(day)}</text>}</g>
 </g></svg>;
}

export function PassportCard({name,username,badge,completed,worlds,stars}:{name:string;username?:string;badge?:string;completed:number;worlds:number;stars:number}){
 const [bird,setBird]=useState<BirdPose>(readBird),[choosing,setChoosing]=useState(false);
 const next=PROFILE_STEPS.find(step=>completed<step.at);
 return <section className="passport-card" aria-label="Pasaport">
  <button type="button" className="passport-photo" aria-expanded={choosing} aria-label="Pasaport kuşunu değiştir" onClick={()=>setChoosing(!choosing)}><Bird pose={bird}/>{badge&&<i><TrailBadge id={badge} size={17}/></i>}<em>Değiştir</em></button>
  <div className="passport-who"><small>GEZGİN</small><h3>{name}</h3>{username&&<span>@{username}</span>}<b>{profileTitle(completed)}</b>
   <dl><div><dt>bölüm</dt><dd>{completed}</dd></div><div><dt>dünya</dt><dd>{worlds}</dd></div><div><dt>yıldız</dt><dd>{stars}</dd></div></dl></div>
  {choosing&&<div className="passport-birds" role="radiogroup" aria-label="Pasaport kuşu">{PASSPORT_BIRDS.map((pose,i)=><button key={pose} type="button" role="radio" aria-checked={pose===bird} aria-label={`${i+1}. kuş`} onClick={()=>{setBird(pose);writeBird(pose);setChoosing(false);}}><Bird pose={pose}/>{pose===bird&&<Check aria-hidden="true"/>}</button>)}</div>}
  {next&&<div className="passport-next"><span>Sıradaki: {next.title}</span><span>{completed}/{next.at}</span><progress max={next.at} value={completed} aria-label={`${next.title} için ${next.at-completed} bölüm`}/></div>}
 </section>;
}

/** Stamps of the finished worlds. Each one opens that world's postcard. */
export function StampPages({states,limit}:{states:readonly ExpeditionState[];limit?:number}){
 const [dates]=useState(readPostcards),[card,setCard]=useState<ExpeditionState|null>(null);
 const done=states.filter(s=>s.complete),shown=limit?done.slice(-limit).reverse():done,current=states.find(s=>s.unlocked&&!s.complete);
 return <div className="stamp-page">
  <div className="stamp-grid">{shown.map(s=>{const {id,title}=s.expedition;return <button key={id} type="button" aria-label={`${title} damgası, kartpostalını aç`} onClick={()=>setCard(s)}><WorldStamp title={title} index={EXPEDITIONS.indexOf(s.expedition)} day={dates[id]}/></button>;})}
   {current&&(!limit||shown.length<limit)&&<span className="stamp-next"><b>{current.expedition.title}</b>{current.completed}/{current.total}</span>}</div>
  {card&&<PostcardWindow state={card} day={dates[card.expedition.id]} onClose={()=>setCard(null)}/>}
 </div>;
}

export function PostcardWindow({state,day,onClose}:{state:ExpeditionState;day?:string;onClose:()=>void}){
 return <Window title="Kartpostal" className="postcard-window" onClose={onClose} footer={<SharePostcard wide title={state.expedition.title}/>}>
  <PostcardArt worldId={state.expedition.id} chapters={state.total} words={[...state.chapters,state.bonus].reduce((sum,c)=>sum+c.words.length,0)} day={day}/>
 </Window>;
}
