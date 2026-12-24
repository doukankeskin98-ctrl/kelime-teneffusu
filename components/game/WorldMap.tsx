'use client';
import {useLayoutEffect,useRef,type CSSProperties} from 'react';
import {Check,Lock} from '@/components/ui/icons';
import {EXPEDITIONS,expeditionTheme,type Expedition,type ExpeditionState} from '@/lib/game/discovery';
import {pinImage,sceneForRoute} from '@/lib/game/scene';
import {roadHeight,roadPath,roadPlace,ROAD_ROW} from '@/lib/game/home-road';
import {MAP_REGIONS,mapImage,worldPlace,type MapRegion} from '@/lib/game/world-places';
import {Segmented} from '../ui/GameUI';
import {Bird} from './GameArt';
import {WorldBar} from './WorldBar';

export type MapTab=MapRegion|'baslangic';
/** Worlds that are not a real place are the road to the tour: they wait on the first page. */
export const tabOfWorld=(worldId:string):MapTab=>worldPlace(worldId)?.region??'baslangic';
/** Only pages that hold a world. */
const PAGES=[{id:'baslangic' as MapTab,label:'Başlangıç'},...MAP_REGIONS].filter(page=>EXPEDITIONS.some(world=>tabOfWorld(world.id)===page.id));
export type WorldStates=ReadonlyMap<string,ExpeditionState>;
const condition=(state:ExpeditionState)=>state.complete?'complete':state.unlocked?'open':'locked';
const spoken=(world:Expedition,state:ExpeditionState)=>`Dünya ${EXPEDITIONS.indexOf(world)+1}: ${world.title} · ${state.complete?'Tamamlandı':state.unlocked?`${state.completed}/${state.total} bölüm`:'Kilitli'}`;

/* eslint-disable @next/next/no-img-element */
export function WorldPin({world,className=''}:{world:Expedition;className?:string}){
 return <img className={className} src={pinImage(sceneForRoute(world.id,expeditionTheme(world)))} alt="" aria-hidden="true" width="192" height="192" loading="lazy" decoding="async" draggable="false"/>;
}

export function WorldMap({states,currentWorld,chosen,onChoose,tab,onTab}:{states:WorldStates;currentWorld:string;chosen:string;onChoose:(id:string)=>void;tab:MapTab;onTab:(tab:MapTab)=>void}){
 const field=useRef<HTMLDivElement>(null);
 // The page opens where the player is, not at its top edge.
 useLayoutEffect(()=>{
  const box=field.current,pin=box?.querySelector<HTMLElement>('[aria-current]')??box?.querySelector<HTMLElement>('[data-state=open]');
  if(!box)return;
  if(!pin){box.scrollTop=0;return;}
  // The window opens after this effect, so the field has no size yet the first time: watch for it.
  const centre=()=>{const a=box.getBoundingClientRect(),b=pin.getBoundingClientRect();if(!a.height||box.scrollHeight<=box.clientHeight)return false;
   box.scrollTop+=b.top+b.height/2-a.top-a.height*.46;box.scrollLeft+=b.left+b.width/2-a.left-a.width/2;return true;};
  if(centre()||typeof ResizeObserver==='undefined')return;
  const watch=new ResizeObserver(()=>{if(centre())watch.disconnect();});watch.observe(box);return ()=>watch.disconnect();
 },[tab]);
 const number=(id:string)=>EXPEDITIONS.findIndex(w=>w.id===id),here=number(currentWorld);
 const worlds=EXPEDITIONS.filter(world=>tabOfWorld(world.id)===tab);
 const pin=(world:Expedition,label:string,style?:CSSProperties)=>{const state=states.get(world.id)!;
  return <button key={world.id} type="button" className="map-pin" style={style} data-state={condition(state)} aria-current={world.id===currentWorld?'location':undefined} aria-pressed={world.id===chosen} aria-label={spoken(world,state)} onClick={()=>onChoose(world.id)}>
   <span><WorldPin world={world}/>{state.complete?<i data-done><Check aria-hidden="true"/></i>:!state.unlocked&&<i><Lock aria-hidden="true"/></i>}</span><b>{label}</b></button>;};
 // The last flight: from the world before to the one the player is in, when both are on this page.
 const to=worldPlace(currentWorld),before=here>0?worldPlace(EXPEDITIONS[here-1]!.id):undefined,from=to&&before?.region===to.region?before:undefined;
 // The opening worlds lie along one road, which ends where the tour begins. It is gold as far as the player has come.
 const tour=PAGES.find(page=>page.id!=='baslangic'),gate=roadPlace(worlds.length),place=worlds.findIndex(w=>w.id===currentWorld);
 const walked=place<0?worlds.length:place,bird=place<0?undefined:roadPlace(place);
 return <div className="world-map">
  <Segmented label="Harita sayfaları" items={PAGES} value={tab} onChange={onTab}/>
  <div className="map-field" ref={field} data-page={tab} role="tabpanel" id={'collection-panel-'+tab} aria-labelledby={'collection-tab-'+tab} tabIndex={-1}>
   {tab==='baslangic'?<>
    <p className="map-intro"><Bird pose="wave"/><span><b>Yola çıkmadan önce</b>Dünya turu Amsterdam&apos;da başlıyor. Önce bu {worlds.length} küçük dünya.</span></p>
    <div className="map-road" style={{height:roadHeight(worlds.length+(tour?1:0)),gridAutoRows:ROAD_ROW}}>
     <svg viewBox={`0 0 100 ${roadHeight(worlds.length+(tour?1:0))}`} preserveAspectRatio="none" aria-hidden="true"><path d={roadPath(worlds.length-(tour?0:1))}/><path className="is-walked" d={roadPath(walked)}/></svg>
     {worlds.map((world,i)=>{const at=roadPlace(i);return pin(world,world.title,{gridRow:at.row,gridColumn:at.column});})}
     {tour&&<button type="button" className="map-pin map-gate" style={{gridRow:gate.row,gridColumn:gate.column}} data-state={walked<worlds.length?'locked':'open'} onClick={()=>onTab(tour.id)} aria-label="Dünya turu haritası"><span><Bird pose="fly"/></span><b>Dünya turu</b></button>}
     {bird&&<span className="map-bird" data-side={bird.x<30?'right':'left'} style={{left:bird.x+'%',top:bird.y+4}}><Bird pose="fly"/></span>}
    </div>
   </>:<div className="map-sheet"><img src={mapImage(tab)} alt="" aria-hidden="true" width="1080" height="1620" decoding="async" draggable="false"/>
    {from&&to&&to.region===tab&&<svg className="map-flight" viewBox="0 0 100 150" aria-hidden="true"><path d={`M${from.x} ${from.y*1.5}Q${(from.x+to.x)/2+(to.y-from.y)*.3} ${(from.y+to.y)*.75-Math.abs(to.x-from.x)*.3-6} ${to.x} ${to.y*1.5}`}/></svg>}
    {worlds.map(world=>{const place=worldPlace(world.id)!;return pin(world,place.name,{left:place.x+'%',top:place.y+'%'});})}
    {to?.region===tab&&<span className="map-bird" data-side={to.x<22?'right':'left'} style={{left:to.x+'%',top:to.y+'%'}}><Bird pose="fly"/></span>}
   </div>}
  </div>
 </div>;
}

/** What is known about the chosen world, with the way in. */
export function MapCard({state}:{state:ExpeditionState}){
 const world=state.expedition;
 return <div className="map-card" data-state={condition(state)}><WorldPin world={world}/><div>
  <small>Dünya {EXPEDITIONS.indexOf(world)+1}</small><b>{world.title}</b>
  {state.unlocked?<><span>{state.completed}/{state.total} bölüm · {state.pieces}/6 çıkartma</span><WorldBar value={state.completed} total={state.total} width={150}/></>
   :<span className="map-lock"><Lock size={14} aria-hidden="true"/>{state.previousTitle}: {state.remaining} bölüm daha tamamla.</span>}
 </div></div>;
}
