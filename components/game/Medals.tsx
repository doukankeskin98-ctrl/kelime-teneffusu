'use client';
import {LOCALE} from '@/lib/i18n/language';
import {useState} from 'react';
import {playHaptic} from '@/lib/game/haptics';
import type {Progress} from '@/lib/game/progress';
import {medalStates,medalTotal,MEDALS,type MedalState} from '@/lib/game/medals';
import {readClaims,writeClaims} from '@/lib/game/medal-claims';
import {Button} from '../ui/GameUI';

/* eslint-disable @next/next/no-img-element */
export function MedalArt({art,struck,className=''}:{art:number;struck:boolean;className?:string}){
 return <img className={'medal-art '+(struck?'':'is-shadow ')+className} src={`/art/medals/${art}-v1.webp`} alt="" aria-hidden="true" width="260" height="260" decoding="async" draggable="false"/>;
}
/** I, II, III under the medal: how many times it has been struck. */
function Grades({tier}:{tier:number}){return <span className="medal-grades" role="img" aria-label={`${tier} / 3 derece`}>{[1,2,3].map(n=><i key={n} data-on={n<=tier||undefined}/>)}</span>;}

export function Medals({progress}:{progress:Progress}){
 const [claims,setClaims]=useState(readClaims),[picked,setPicked]=useState<string|null>(null);
 const states=medalStates(progress,claims),waiting=states.filter(s=>s.waiting>0);
 const take=(list:MedalState[])=>{const next={...claims};for(const s of list)next[s.family.id]=s.tier;writeClaims(next);setClaims(next);setPicked(list.length===1?list[0]!.family.id:'hepsi');playHaptic('complete',progress.haptics);};
 return <section className="medal-wall" aria-label="Madalyalar">
  <p className="medal-total"><b>{medalTotal(states)}/{MEDALS.length*3}</b> madalya senin</p>
  <div className="medal-grid">{states.map(s=>{const {family,value,tier,next}=s,ready=s.waiting>0;
   return <article key={family.id} data-state={ready?'ready':tier?'struck':'shadow'} data-picked={picked===family.id||picked==='hepsi'&&tier>0||undefined}>
    <MedalArt art={family.art} struck={tier>0}/><Grades tier={tier}/><h3>{family.title}</h3>
    {ready?<><p>{family.unit(family.at[tier-1]!)}</p><Button kind="play" aria-label={`${family.title} madalyasını topla`} onClick={()=>take([s])}>Topla</Button></>
     :next?<><p>{family.unit(next)}</p><progress max={next} value={value} aria-label={`${value} / ${next}`}/><small>{value.toLocaleString(LOCALE)} / {next.toLocaleString(LOCALE)}</small></>
     :<p>Üç derecesi de senin</p>}
   </article>;})}</div>
  {waiting.length>1&&<Button kind="secondary" className="medal-all" onClick={()=>take(waiting)}>Hepsini topla ({waiting.length})</Button>}
 </section>;
}
