'use client';
import {gameIsActive} from '@/lib/platform/runtime';
import {useEffect,useRef} from 'react';
import {GameSound,readSoundLevel,setSoundLevel,DEFAULT_SOUND_LEVEL,SOUND_LEVEL_EVENT,type SoundCue} from '@/lib/game/sound';
import {playHaptic,stopHapticSelection,type HapticDetail} from '@/lib/game/haptics';
export type SoundAction=SoundCue|boolean|'enable'|'mute';
// The document keeps one audio context across Solo/Arena/settings transitions.
// Closing it on every component unmount loses iOS activation and races the next screen.
let sharedEngine:GameSound|null=null;
/** Booleans preserve the existing success/completion callers and haptic preference. */
export function useChime(enabled:boolean,haptics=false){
 const engine=useRef<GameSound|null>(null),alive=useRef(true),pageActive=useRef(true),settings=useRef({enabled,haptics});
 settings.current={enabled,haptics};
 const get=()=>{const sound=engine.current??=(sharedEngine??=new GameSound());sound.setEnabled(settings.current.enabled);sound.setVisible(!document.hidden&&gameIsActive()&&pageActive.current);return sound;};
 useEffect(()=>{
  alive.current=true;
  const unlock=(event:Event)=>{if(event.isTrusted&&settings.current.enabled)get().unlock();};
  const hide=()=>{const active=!document.hidden&&gameIsActive();engine.current?.setVisible(active);if(!active)stopHapticSelection();};
  const pageHide=()=>{pageActive.current=false;engine.current?.setVisible(false);stopHapticSelection();};
  const pageShow=()=>{pageActive.current=true;engine.current?.setVisible(!document.hidden&&gameIsActive());};
  const volume=()=>engine.current?.refreshVolume();
  const gestures=['pointerdown','pointerup','touchstart','touchend','mousedown','keydown','click'];
  for(const type of gestures)document.addEventListener(type,unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',pageHide);window.addEventListener('pageshow',pageShow);
  window.addEventListener('blur',stopHapticSelection);
  window.addEventListener(SOUND_LEVEL_EVENT,volume);
  return ()=>{alive.current=false;stopHapticSelection();for(const type of gestures)document.removeEventListener(type,unlock,true);document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',pageHide);window.removeEventListener('pageshow',pageShow);window.removeEventListener('blur',stopHapticSelection);window.removeEventListener(SOUND_LEVEL_EVENT,volume);engine.current?.stop();engine.current=null;};
 },[]);
 useEffect(()=>{engine.current?.setEnabled(enabled);},[enabled]);
 useEffect(()=>{if(!haptics)stopHapticSelection();},[haptics]);
 /** detail: the found word's length and accent, so the haptic ripple matches the letter wave. */
 return (action:SoundAction=false,step=0,detail?:HapticDetail)=>{
  if(!alive.current)return;
  if(action==='mute'){settings.current.enabled=false;engine.current?.setEnabled(false);return;}
  if(action==='enable'){settings.current.enabled=true;if(readSoundLevel()===0)setSoundLevel(DEFAULT_SOUND_LEVEL);} // Explicit unmute also recovers from a zero slider.
  const cue:SoundCue=action==='enable'?'start':typeof action==='boolean'?(action?'complete':'word'):action;
  if(document.hidden||!gameIsActive()||!pageActive.current)return;
  if(cue==='pause'||cue==='miss')stopHapticSelection();
  if(cue==='miss')playHaptic('menu',settings.current.haptics);
  if(cue==='letter'||cue==='select'||cue==='word'||cue==='complete'||cue==='reveal')playHaptic(cue==='letter'||cue==='select'?'selection':cue==='word'?'word':'complete',settings.current.haptics,cue==='word'||cue==='complete'?detail:undefined);
  if(settings.current.enabled){const sound=get();if(action==='enable')sound.unlock();sound.play(cue,step);}
 };
}
