'use client';
import {Row,Group} from '../ui/GameUI';
import {Lock} from '@/components/ui/icons';
import {discoveryState,expeditionTheme} from '@/lib/game/discovery';
import {BONUS_WORDS} from '@/lib/game/journey-bonus';
import {SceneArt} from './SceneArt';
import type {Progress} from '@/lib/game/progress';
import type {SoloConfig} from './Solo';
export function BonusLibrary({progress,onPlay}:{progress:Progress;onPlay:(config:SoloConfig)=>void}){
 const states=discoveryState(progress),available=states.filter(s=>s.complete),next=states.find(s=>!s.complete);
 return <div className="bonus-library"><p>Bir kelimeyi farklı yerlerde bul. Her bonus 60 saniye; ara verdiğinde süre durur.</p><div className="event-menu world-rows"><Group>{available.map(({expedition:w})=>{const saved=progress.bonuses?.[w.id];return <Row key={w.id} icon={<SceneArt pin worldId={w.id} theme={expeditionTheme(w)}/>} title={BONUS_WORDS[w.id]!} note={w.title+(saved?` · ${saved.finished?`En iyi: ${saved.best}`:saved.elapsed>0?'Kaldığın yerden':'Hazır'}`:'')} onClick={()=>onPlay({themeId:expeditionTheme(w),level:0,bonusWorld:w.id})}/>;})}</Group></div>{next&&<div className="kt-notice"><Lock size={22}/><span><b>{next.expedition.title}</b><p>Bu dünyanın {next.total===6?'altı':next.total} bölümünü tamamla, bonusu aç. {next.completed}/{next.total} tamamlandı.</p></span></div>}</div>;
}
