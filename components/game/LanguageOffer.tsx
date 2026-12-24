'use client';
import {useState} from 'react';
import {Button,Window} from '../ui/GameUI';
import {Bird} from './GameArt';
import {offeredLanguage} from '@/lib/i18n/offer';
import type {TrialLanguage} from '@/lib/i18n/language';
import {chooseLanguage} from '@/lib/platform/language-storage';

const ASKED='kt-language-asked-v1';
/** In the language it offers: whoever needs it cannot read Turkish. */
const WORDS:Readonly<Record<TrialLanguage,{title:string;text:string;yes:string}>>={
 en:{title:'Play in English?',text:'Ten worlds and 200 levels, made with English words from the start. You can change the language in Settings at any time.',yes:'Play in English'},
 de:{title:'Auf Deutsch spielen?',text:'Zehn Welten und 200 Level, von Anfang an mit deutschen Wörtern gebaut. Die Sprache kannst du jederzeit in den Einstellungen ändern.',yes:'Auf Deutsch spielen'},
 es:{title:'¿Jugar en español?',text:'Diez mundos y 200 niveles, creados desde el principio con palabras en español. Puedes cambiar el idioma cuando quieras en los ajustes.',yes:'Jugar en español'},
 fr:{title:'Jouer en français\u00a0?',text:'Dix mondes et 200 niveaux, conçus dès le départ avec des mots français. Tu peux changer de langue à tout moment dans les réglages.',yes:'Jouer en français'},
};
const wasAsked=()=>{try{return localStorage.getItem(ASKED)!==null;}catch{return true;}};
const phoneLanguages=()=>typeof navigator==='undefined'?[]:navigator.languages?.length?navigator.languages:[navigator.language];
/** Phone build only, once, before the very first chapter. */
export function LanguageOffer({fresh}:{/** Nothing has been played on this phone yet. */fresh:boolean}){
 const [offer,setOffer]=useState<TrialLanguage|null>(()=>fresh&&!wasAsked()?offeredLanguage(phoneLanguages()):null),[busy,setBusy]=useState(false);
 if(!offer)return null;
 const words=WORDS[offer],asked=()=>{try{localStorage.setItem(ASKED,offer);}catch{/* Asked again next time at worst. */}};
 const stay=()=>{asked();setOffer(null);};
 const go=()=>{setBusy(true);asked();if(chooseLanguage(offer))location.reload();else setOffer(null);};
 return <Window compact title={words.title} titleLang={offer} className="travel-window letter-offer" onClose={stay} footer={<><Button kind="play" lang={offer} disabled={busy} onClick={go}>{words.yes}</Button><Button kind="text" disabled={busy} onClick={stay}>Türkçe devam et</Button></>}>
  <Bird pose="fly"/>
  <p className="travel-line" lang={offer}>{words.text}</p>
 </Window>;
}
