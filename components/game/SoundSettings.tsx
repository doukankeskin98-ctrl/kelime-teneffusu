'use client';
import {Toggle} from '../ui/GameUI';
import {Disclosure} from './Disclosure';
import {useEffect,useState,useId} from 'react';
import {Play,Volume2,VolumeX} from '@/components/ui/icons';
import {readSoundLevel,setSoundLevel,SOUND_LEVEL_EVENT,DEFAULT_SOUND_LEVEL} from '@/lib/game/sound';
import {useChime} from './useGameSound';
export function SoundSettings({enabled,onChange,compact=false,showLevel=false}:{showLevel?:boolean;enabled:boolean;onChange:(value:boolean)=>void;compact?:boolean}){
 const [level,setLevel]=useState(DEFAULT_SOUND_LEVEL),[saveError,setSaveError]=useState(false),chime=useChime(enabled),id=useId();
 useEffect(()=>{const refresh=()=>setLevel(readSoundLevel());refresh();window.addEventListener(SOUND_LEVEL_EVENT,refresh);return ()=>window.removeEventListener(SOUND_LEVEL_EVENT,refresh);},[]);
 const change=(value:number)=>{setLevel(value);setSaveError(!setSoundLevel(value));if(value===0){chime('mute');onChange(false);}else if(!enabled){chime('enable');onChange(true);}};
 const soundIcon=enabled?<Volume2/>:<VolumeX/>;
 return <>
  <Toggle icon={soundIcon} title={compact?'Ses':'Oyun sesleri'} note={(!compact||showLevel)?'Harf, kelime ve bölüm sesleri':undefined} checked={enabled} onChange={next=>{chime(next?'enable':'mute');onChange(next);}}/>
  {(!compact||showLevel)&&<Disclosure className="sound-options" title="Ses düzeyi" icon={compact?<Volume2/>:undefined}><div className="sound-slider-row"><label htmlFor={id}>Oyun sesi</label><output htmlFor={id}>{enabled?Math.round(level*100):0}%</output></div><input id={id} className="block min-h-11 w-full accent-violet-700" type="range" min="0" max="100" step="1" value={enabled?Math.round(level*100):0} aria-valuetext={enabled&&level>0?`Yüzde ${Math.round(level*100)}`:'Kapalı'} onChange={e=>change(Number(e.currentTarget.value)/100)}/><button type="button" className="text-button sound-preview" disabled={!enabled||level===0} onClick={()=>chime('complete')}><Play size={16} aria-hidden="true"/>Sesi dene</button><small>Ses düzeyi bu cihazda saklanır.</small>{saveError&&<p role="status" className="muted">Ayar bu oturumda uygulandı, ancak cihaza kaydedilemedi.<button className="text-button" onClick={()=>setSaveError(!setSoundLevel(level))}>Kaydetmeyi yeniden dene</button></p>}</Disclosure>}
 </>;
}
