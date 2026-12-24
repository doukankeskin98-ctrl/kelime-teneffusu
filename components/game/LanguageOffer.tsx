'use client';
import {useState} from 'react';
import {Button,Window} from '../ui/GameUI';
import {Bird} from './GameArt';
import {offeredLanguage} from '@/lib/i18n/offer';
import type {TrialLanguage} from '@/lib/i18n/language';
import {chooseLanguage,languageAsked,rememberLanguageAsked} from '@/lib/platform/language-storage';

/** In the language it offers: whoever needs it cannot read Turkish. */
const WORDS:Readonly<Record<TrialLanguage,{title:string;text:string;yes:string}>>={
 en:{title:'Play in English?',text:'Ten worlds and 200 levels, made with English words from the start. You can change the language in Settings at any time.',yes:'Play in English'},
 de:{title:'Auf Deutsch spielen?',text:'Zehn Welten und 200 Level, von Anfang an mit deutschen Wörtern gebaut. Die Sprache kannst du jederzeit in den Einstellungen ändern.',yes:'Auf Deutsch spielen'},
 es:{title:'¿Jugar en español?',text:'Diez mundos y 200 niveles, creados desde el principio con palabras en español. Puedes cambiar el idioma cuando quieras en los ajustes.',yes:'Jugar en español'},
 fr:{title:'Jouer en français\u00a0?',text:'Dix mondes et 200 niveaux, conçus dès le départ avec des mots français. Tu peux changer de langue à tout moment dans les réglages.',yes:'Jouer en français'},
};
const phoneLanguages=()=>typeof navigator==='undefined'?[]:navigator.languages?.length?navigator.languages:[navigator.language];
const timeZone=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone??'';}catch{return '';}};
/** Phone build only, once, before the very first chapter. */
export function LanguageOffer({fresh}:{/** Nothing has been played on this phone yet. */fresh:boolean}){
 const [offer,setOffer]=useState<TrialLanguage|null>(()=>fresh&&!languageAsked()?offeredLanguage(phoneLanguages(),timeZone()):null),[busy,setBusy]=useState(false);
 // A save that arrives late (Game Center, the account) or an opened invitation answers the question by itself.
 if(!offer||!fresh)return null;
 const words=WORDS[offer];
 const stay=()=>{rememberLanguageAsked();setOffer(null);};
 const go=()=>{setBusy(true);rememberLanguageAsked();if(chooseLanguage(offer))location.reload();else setOffer(null);};
 return <Window compact title={words.title} titleLang={offer} className="travel-window letter-offer" onClose={stay} footer={<><Button kind="play" lang={offer} disabled={busy} onClick={go}>{words.yes}</Button><Button kind="text" disabled={busy} onClick={stay}>Türkçe devam et</Button></>}>
  <Bird pose="fly"/>
  <p className="travel-line" lang={offer}>{words.text}</p>
 </Window>;
}
