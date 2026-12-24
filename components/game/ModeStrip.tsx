import type {ReactNode} from 'react';
import type {SceneKind} from '@/lib/game/scene';
import {SceneArt} from './SceneArt';

/** The bar under the tools in a game outside the journey: what this is and how much of it is finished. */
export function ModeStrip({label,scene,pieces,plain=false}:{label:ReactNode;scene:SceneKind;pieces:readonly boolean[];/** The words matter more than the count: a story line. */plain?:boolean}){
 const done=pieces.filter(Boolean).length,total=pieces.length;
 return <div className="kt-world-progress"><SceneArt pin scene={scene}/><span className="kt-world-name">{label}</span>
  {!plain&&<b>{done}/{total}</b>}
  <span aria-hidden="true">{pieces.map((earned,i)=><i key={i} data-earned={earned}/>)}</span>
 </div>;
}
