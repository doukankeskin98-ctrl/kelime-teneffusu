'use client';
import type {firstPlayStep} from '@/lib/game/first-play';
import {Bird} from './GameArt';
/** The swallow greets a new player and they draw the first word together. */
export function FirstPlayGuide({guide,feedback,onSkip}:{guide:ReturnType<typeof firstPlayStep>;feedback?:string;onSkip:()=>void}){
 const word=guide.target?.label;
 return <div className="first-play-guide"><Bird pose="wave" className="guide-bird"/>
  <div className="guide-bubble" role="status">{feedback?<span>{feedback}</span>:guide.step===1?<span>Merhaba! <b>{word}</b> kelimesini çizelim.</span>:<span>Şimdi çapraz dene: <b>{word}</b></span>}</div>
  <button type="button" className="text-button" onClick={onSkip} aria-label="İlk oyun rehberini kapat">Atla</button></div>;
}
/** A short cheer in the same place, then the usual buttons return by themselves. */
export function GuideFarewell(){
 return <div className="first-play-guide is-farewell"><Bird pose="cheer" className="guide-bird"/><div className="guide-bubble" role="status"><span><b>Harika!</b> Kalanları sen bul.</span></div></div>;
}
