'use client';
import {Check} from '@/components/ui/icons';
import {expeditionTheme,type ExpeditionState} from '@/lib/game/discovery';
import {SceneArt} from './SceneArt';

export function CollectionScene({state,compact=false}:{state:ExpeditionState;compact?:boolean}){
 return <div className={'collection-scene relative overflow-hidden'+(compact?' compact':'')+(state.complete?' assembled':'')} role="img" aria-label={`${state.album.title}, ${state.pieces}/6 çıkartma tamamlandı`}>
  <SceneArt theme={expeditionTheme(state.expedition)} worldId={state.expedition.id}/>
  <div className="collection-mosaic">{state.earned.map((earned,i)=><span className={earned?'revealed':'covered'} key={state.expedition.pieces[i]}>{earned?<i><Check size={12}/></i>:<b>{i+1}</b>}</span>)}</div>
  {state.complete&&<span className="collection-ribbon absolute right-2 bottom-2"><Check size={13}/>Albüm tamam</span>}
 </div>;
}
