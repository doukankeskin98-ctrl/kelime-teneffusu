'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Check} from '@/components/ui/icons';
import {Segmented} from '@/components/ui/GameUI';
import type {ChallengeChoice} from '@/lib/game/challenge-content';
import {challengeWorlds,chosenChapter,type ChallengeTab} from '@/lib/game/challenge-worlds';
import {chapterTier} from '@/lib/game/difficulty-wave';
import {cardImage} from '@/lib/game/scene';
import {MAP_REGIONS} from '@/lib/game/world-places';
import {Bird} from './GameArt';

/* Small, already sized WebP art that ships inside the app: next/image has nothing to add. */
/* eslint-disable @next/next/no-img-element */
/** First a world by its picture, then a chapter by its number. */
export function ChallengePicker({catalogue,value,onChange}:{catalogue:readonly ChallengeChoice[];value:string;onChange:(id:string)=>void}){
 const worlds=useMemo(()=>challengeWorlds(catalogue),[catalogue]),chosen=chosenChapter(worlds,value);
 const [picked,setPicked]=useState<ChallengeTab|null>(null),shelf=useRef<HTMLDivElement>(null);
 const tab=picked??chosen?.world.tab??'baslangic',here=chosen?.world.id;
 // Open where the chosen world is, not at the first of fifty.
 useEffect(()=>{const box=shelf.current,card=box?.querySelector<HTMLElement>('[aria-pressed=true]');if(!box)return;box.scrollLeft=card?card.offsetLeft-(box.clientWidth-card.offsetWidth)/2:0;},[tab]);
 if(!chosen)return null;
 const {world,chapter}=chosen,tier=chapter.number===undefined?undefined:chapterTier(chapter.id);
 const tabs=[{id:'baslangic' as ChallengeTab,label:'Başlangıç'},...MAP_REGIONS].filter(t=>worlds.some(w=>w.tab===t.id));
 return <div className="challenge-picker">
  {tabs.length>1&&<Segmented label="Dünya grupları" items={tabs} value={tab} onChange={setPicked}/>}
  <div className="challenge-worlds" ref={shelf} role="tabpanel" id={'collection-panel-'+tab} aria-labelledby={'collection-tab-'+tab} tabIndex={-1}>
   {worlds.filter(w=>w.tab===tab).map(w=><button key={w.id} type="button" aria-pressed={w.id===here} aria-label={`${w.title} · ${w.range}`} onClick={()=>{setPicked(w.tab);if(w.id!==here)onChange(w.chapters[0]!.id);}}>
    <img src={cardImage(w.scene)} alt="" aria-hidden="true" width="336" height="384" loading="lazy" decoding="async" draggable="false"/><span><b>{w.label}</b><small>{w.range}</small></span>{w.id===here&&<i><Check aria-hidden="true"/></i>}</button>)}
  </div>
  <section className="travel-paper challenge-chapter" aria-label={world.title}>
   <header><h3>{chapter.number===undefined?chapter.title:'Bölüm '+chapter.number}</h3>{tier==='zor'?<span data-tone="hard">ZOR</span>:tier==='final'&&<span>FİNAL</span>}</header>
   <p>{chapter.number===undefined?world.title:chapter.title} · {chapter.words} kelime</p>
   <div className="challenge-numbers" data-few={world.chapters.length<=6||undefined}>{world.chapters.map((c,i)=><button key={c.id} type="button" aria-pressed={c.id===chapter.id} aria-label={`${c.number===undefined?`${i+1}. bölüm`:'Bölüm '+c.number}: ${c.title}`} onClick={()=>onChange(c.id)}>{c.number??i+1}</button>)}</div>
   <div className="challenge-courier"><Bird pose="fly"/><b>Mektubu ben götürürüm!</b></div>
  </section>
 </div>;
}
