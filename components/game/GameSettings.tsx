'use client';
import {Toggle} from '../ui/GameUI';
import {Disclosure} from './Disclosure';
import {collectionStats} from '@/lib/game/progress';
import {Check,ZoomIn,LockKeyhole} from '@/components/ui/icons';
import {useEffect,useState} from 'react';
import {Hand,Move,Palette,Pattern,ShieldCheck,Type} from '@/components/ui/icons';
import type {Progress} from '@/lib/game/progress';

import {BoardColorSettings} from './BoardColorSettings';
import {COMFORT_KEY as KEY,DEFAULT_COMFORT as DEFAULT,effectiveComfort,parseComfort,type Comfort} from '@/lib/game/comfort';
import {usePhoneComfort} from '@/lib/platform/comfort';
export function useComfort(){
 const [comfort,setComfort]=useState<Comfort>(DEFAULT),phone=usePhoneComfort();
 useEffect(()=>{try{setComfort(parseComfort(localStorage.getItem(KEY)));}catch{}},[]);
 useEffect(()=>{
  const {dataset}=document.documentElement,now=effectiveComfort(comfort,phone);
  dataset['leftHanded']=String(now.leftHanded);dataset['reduceMotion']=String(now.reduceMotion);dataset['patterns']=String(now.patterns);dataset['text']=now.largeText?'large':'normal';
  return ()=>{for(const key of ['leftHanded','reduceMotion','patterns','text'])delete dataset[key];};
 },[comfort,phone]);
 const change=(next:Comfort)=>{setComfort(next);try{localStorage.setItem(KEY,JSON.stringify(next));}catch{}};
 return {comfort,change};
}
type PreferenceKeys='contrast'|'zoom'|'palette'|'boardColor'|'haptics'|'sound';
export type PreferencePatch=Partial<Pick<Progress,PreferenceKeys>>;
type AppearanceProps={progress:Progress;onChange:(patch:PreferencePatch)=>void;comfort:Comfort;onComfort:(c:Comfort)=>void};
const palettes=[
 {id:'classic',name:'Defter',note:''},
 {id:'ocean',name:'Kıyı',note:'3 bölüm tamamla'},
 {id:'orchid',name:'Orkide',note:'10 bölüm bitir'}
] as const;

export function AppearanceSettings({progress,onChange,comfort,onComfort}:AppearanceProps){
 const completed=collectionStats(progress).completed,now=effectiveComfort(comfort,usePhoneComfort());
 return <>
  <Disclosure title="Erişilebilirlik" icon={<Hand/>} note="Yazı, desen, hareket ve sol el">
   <Toggle icon={<Type/>} title="İri yazı" note="Menüler ve pencereler daha büyük yazılır" checked={now.largeText} onChange={largeText=>onComfort({...comfort,largeText})}/>
   <Toggle icon={<Pattern/>} title="Desenli çizgiler" note="Her renk ayrıca bir desenle ayrılır" checked={now.patterns} onChange={patterns=>onComfort({...comfort,patterns})}/>
   <Toggle icon={<ShieldCheck/>} title="Belirgin harfler" note="Daha yüksek kontrast" checked={progress.contrast} onChange={contrast=>onChange({contrast})}/>
   <Toggle icon={<Hand/>} title="Sol elle oynuyorum" note="İpucu düğmesi sağda, elinin dışında kalır" checked={comfort.leftHanded} onChange={leftHanded=>onComfort({...comfort,leftHanded})}/>
   <Toggle icon={<Move/>} title="Hareketi azalt" note="Kısa ve sakin geçişler" checked={comfort.reduceMotion} onChange={reduceMotion=>onComfort({...comfort,reduceMotion})}/>
   <Toggle icon={<ZoomIn/>} title="Büyük harf modu" note="İsteğe bağlı büyük tahta" checked={progress.zoom} onChange={zoom=>onChange({zoom})}/>
  </Disclosure>
  <Disclosure title="Tahta ve çizgi renkleri" icon={<Palette/>} note="Tahtanın görünümünü seç">
   <BoardColorSettings value={progress.boardColor} onChange={boardColor=>onChange({boardColor})}/>
   <div className="palette-options">{palettes.map(p=>{
    const unlocked=p.id==='classic'||(p.id==='ocean'?completed>=3:completed>=10||progress.mysteries.length>=2);
    return <button type="button" key={p.id} disabled={!unlocked} aria-pressed={progress.palette===p.id} onClick={()=>onChange({palette:p.id})}>
     <span className="palette-swatches flex items-center justify-center gap-1 [&>i]:size-2 [&>i]:rounded-full" data-palette-choice={p.id} aria-hidden="true"><i/><i/><i/></span>
     <b>{p.name}</b><small>{unlocked?(progress.palette===p.id&&<Check size={18} aria-hidden="true"/>):<><LockKeyhole size={12}/>{p.note}</>}</small>
    </button>;
   })}</div>
  </Disclosure>
 </>;
}
