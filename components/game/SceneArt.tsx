'use client';
import {useEffect,type CSSProperties} from 'react';
import type {SceneKind} from '@/lib/game/scene';
import {pinImage,sceneForJourney,sceneForRoute,sceneImage} from '@/lib/game/scene';

export function SceneArt({theme,scene,journeyId,worldId,className='',eager=false,pin=false}:{theme?:string;scene?:SceneKind;journeyId?:string;worldId?:string;className?:string;eager?:boolean;/** The small square cut around the landmark, for a thumbnail. */pin?:boolean}){
 const kind=scene??(worldId?sceneForRoute(worldId,theme):sceneForJourney(journeyId,theme));
 return <img className={'scene-art '+className} src={pin?pinImage(kind):sceneImage(kind)} alt="" aria-hidden="true" loading={eager?'eager':'lazy'} decoding="async" width={pin?192:1024} height={pin?192:1536}/>;
}
export function GameScene({scene,stage=1,nextScene}:{scene:SceneKind;stage?:number;nextScene?:SceneKind}){
 useEffect(()=>{if(!nextScene||nextScene===scene||(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;const timer=setTimeout(()=>{const image=new Image();image.decoding='async';image.src=sceneImage(nextScene);},600);return ()=>clearTimeout(timer);},[scene,nextScene]);
 return <div className={'game-scenery scenery-'+scene} aria-hidden="true" style={{'--scene-light':Math.min(1,Math.max(.76,stage))} as CSSProperties}><SceneArt scene={scene} eager/><div className="scenery-shade"/><div className="hidden"><i/><i/><i/></div></div>;
}
