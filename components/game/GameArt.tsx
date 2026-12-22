import {sceneForRoute,sceneImage,type SceneKind} from '@/lib/game/scene';
import {STICKER_CUTS,stickerImage} from '@/lib/game/stickers';
import {AIR_PATHS,worldAir} from '@/lib/game/world-air';
import type {CSSProperties} from 'react';

/* Small, already sized WebP art that ships inside the app: next/image has nothing to add. */
/* eslint-disable @next/next/no-img-element */
export type BirdPose='fly'|'cheer'|'wave'|'sleep'|'spyglass'|'sad';
export type ItemKind='suitcase'|'suitcase-open'|'album'|'trophy'|'blocks'|'lantern';
export const birdImage=(pose:BirdPose)=>`/art/bird/${pose}-v1.webp`;
export const itemImage=(item:ItemKind)=>`/art/items/${item}-v1.webp`;

/** The courier swallow. Decorative: whatever it says is always written next to it as text. */
export function Bird({pose,className=''}:{pose:BirdPose;className?:string}){
 return <img className={'kt-bird '+className} src={birdImage(pose)} alt="" aria-hidden="true" width="360" height="360" decoding="async" draggable="false"/>;
}
export function ItemArt({item,className=''}:{item:ItemKind;className?:string}){
 return <img className={'kt-item '+className} src={itemImage(item)} alt="" aria-hidden="true" width="300" height="300" decoding="async" draggable="false"/>;
}

/** One album piece: its painted sticker, or a die-cut circle of the world's scene until the set is drawn. */
export function StickerArt({worldId,theme,index,className=''}:{worldId:string;theme?:string;index:number;className?:string}){
 const painted=stickerImage(worldId,index),[x,y]=STICKER_CUTS[index]??STICKER_CUTS[2];
 return painted?<img className={'kt-sticker '+className} src={painted} alt="" aria-hidden="true" width="300" height="300" decoding="async" draggable="false"/>
  :<span className={'kt-sticker is-cut '+className} aria-hidden="true"><i style={{backgroundImage:`url("${sceneImage(sceneForRoute(worldId,theme))}")`,backgroundPosition:`${x}% ${y}%`}}/></span>;
}

/** Fixed, scattered starting points: the same picture every time, no clock and no random source. */
const seat=(i:number,step:number)=>((i*step)%100)/100;
/** What drifts in the air of this world. CSS moves it (transform and opacity only) and stops it
 * with the player's reduced-motion setting; nothing is left on screen then. */
export function WorldAir({scene,count=12}:{scene:SceneKind;count?:number}){
 const air=worldAir(scene);
 return <div className="world-air" data-motion={air.motion} aria-hidden="true">{Array.from({length:count},(_,i)=><i key={i} style={{
  '--x':(seat(i+1,37)*100).toFixed(1)+'%','--y':(seat(i+1,53)*100).toFixed(1)+'%','--size':(11+seat(i,61)*13).toFixed(1)+'px',
  '--time':(11+seat(i,43)*10).toFixed(1)+'s','--late':(-seat(i,71)*20).toFixed(1)+'s','--sway':((seat(i,29)-.5)*90).toFixed(0)+'px','--turn':(180+seat(i,17)*420).toFixed(0)+'deg'} as CSSProperties}>
  <svg viewBox="0 0 24 24"><path d={AIR_PATHS[air.shape]} fill={air.colors[i%air.colors.length]} fillRule="evenodd"/></svg></i>)}</div>;
}
