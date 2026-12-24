'use client';
import {useState} from 'react';
import {Check} from '@/components/ui/icons';
import {LANGUAGE,LANGUAGES,type Language} from '@/lib/i18n/language';
import {chooseLanguage,rememberLanguageAsked} from '@/lib/platform/language-storage';
import {progressBackup} from '@/lib/platform/progress-backup';
import {Button,Group,Row} from '../ui/GameUI';

/** Always in the language it opens, so a player can find the way back from any of them. */
const START:Readonly<Record<Language,string>>={tr:'Türkçe devam et',en:'Play in English',de:'Auf Deutsch spielen',es:'Jugar en español',fr:'Jouer en français'};

/** Phone build only. Each language is its own journey; the choice restarts the game after the open one is written. */
export function LanguageSettings(){
 const [chosen,setChosen]=useState<Language>(LANGUAGE),[state,setState]=useState<'idle'|'busy'|'failed'>('idle');
 const start=async()=>{
  setState('busy');
  try{await progressBackup().flush();}catch{/* The first copy is already on this phone. */}
  rememberLanguageAsked();
  if(chooseLanguage(chosen))location.reload();else setState('failed');
 };
 return <>
  <Group>{LANGUAGES.map(({id,name})=><Row key={id} icon={<b className="language-mark">{id.toUpperCase()}</b>} title={name} note={id==='tr'?'Bütün dünyalar':'Deneme · on dünya'} pressed={chosen===id} end={chosen===id?<Check size={20} aria-hidden="true"/>:<span/>} onClick={()=>{setChosen(id);setState('idle');}}/>)}</Group>
  <p className="language-note">Her dilin tahtaları kendi kelimeleriyle kuruldu, bu yüzden her dilin ayrı bir yolculuğu var. Türkçe yolculuğun olduğu gibi kalır; istediğin zaman geri dönebilirsin.</p>
  {chosen!==LANGUAGE&&<Button kind="play" disabled={state==='busy'} onClick={()=>void start()}>{START[chosen]}</Button>}
  {state==='failed'&&<p role="alert">Dil değiştirilemedi. Yeniden deneyebilirsin.</p>}
 </>;
}
