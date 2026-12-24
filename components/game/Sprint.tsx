'use client';
import {boardIsHeld} from '@/lib/game/viewport';
import {useEffect,useReducer,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import {RefreshCw,Trophy} from '@/components/ui/icons';
import {Window} from '@/components/ui/GameUI';
import {LOCALE} from '@/lib/i18n/language';
import {sceneImage} from '@/lib/game/scene';
import {Bird} from './GameArt';
import {MedalArt} from './Medals';
import {CHAIN_WINDOW,freshSprint,parseSprintBest,sprintBestKey,parseSprintHistory,sprintHistoryKey,mergeSprintHistory,sprintReducer,SPRINT_DURATION} from '@/lib/game/sprint';
import type {Progress} from '@/lib/game/progress';
import {match} from '@/lib/game/engine';
import {Modal,PlayLayout,MatchTools,useChime,WordList} from './common';
export function Sprint({owner,progress,onProgress,onBack,onHome}:{owner?:string;progress:Progress;onProgress:Dispatch<SetStateAction<Progress>>;onBack:()=>void;onHome?:()=>void}){
 const [seed,setSeed]=useState(1),[run,setRun]=useState(0);
 useEffect(()=>setSeed(crypto.getRandomValues(new Uint32Array(1))[0]!),[]);
 return <SprintRun key={run+':'+seed} seed={seed+run*7919} owner={owner} progress={progress} onProgress={onProgress} onBack={onBack} onHome={onHome??onBack} onReplay={()=>setRun(r=>r+1)}/>;
}
const HELD_TICK_MS=250;
function SprintRun({seed,owner,progress,onProgress,onBack,onHome,onReplay}:{seed:number;owner?:string;progress:Progress;onProgress:Dispatch<SetStateAction<Progress>>;onBack:()=>void;onHome:()=>void;onReplay:()=>void}){
 const [state,dispatch]=useReducer(sprintReducer,seed,freshSprint),[preview,setPreview]=useState(''),[best,setBest]=useState(0),[exit,setExit]=useState<false|true|'home'>(false),[storageError,setStorageError]=useState(false);
 const initialBest=useRef(0),started=useRef(false),preparedRound=useRef(-1),stored=useRef(false),chime=useChime(progress.sound,progress.haptics),lastWords=useRef(0),recordKey=sprintBestKey(owner);
 const stateRef=useRef(state);stateRef.current=state;
 const readHistory=()=>{try{return mergeSprintHistory(stateRef.current.history,parseSprintHistory(localStorage.getItem(sprintHistoryKey(owner))));}catch{setStorageError(true);return stateRef.current.history;}};
 const persistHistory=(value:typeof state.history)=>{try{const merged=mergeSprintHistory(parseSprintHistory(localStorage.getItem(sprintHistoryKey(owner))),value);localStorage.setItem(sprintHistoryKey(owner),JSON.stringify(merged));}catch{setStorageError(true);}};
 useEffect(()=>{try{const value=parseSprintBest(localStorage.getItem(recordKey));setBest(value);initialBest.current=value;}catch{setStorageError(true);}},[recordKey]);
 useEffect(()=>{if(state.phase==='ready'||state.phase==='finished')return;const tick=()=>{const now=performance.now(),current=stateRef.current;
  // Every tick draws the whole screen. While a finger draws a word a slower one is enough for the ring.
  if(boardIsHeld()&&current.phase==='active'&&now<current.ends&&now-current.now<HELD_TICK_MS)return;
  const action={type:'tick' as const,now,...(current.nextAt&&now>=current.nextAt&&now<current.ends?{history:readHistory()}:{})};if(action.history&&preparedRound.current!==current.round){preparedRound.current=current.round;persistHistory(sprintReducer(current,action).history);}dispatch(action);};const timer=setInterval(tick,80);document.addEventListener('visibilitychange',tick);return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};},[state.phase]);
 useEffect(()=>{if(state.words>lastWords.current){chime(state.nextAt?'reveal':'word');lastWords.current=state.words;}},[state.words]);
 useEffect(()=>{if(state.phase!=='finished'||stored.current)return;stored.current=true;try{const value=Math.max(state.score,parseSprintBest(localStorage.getItem(recordKey)));localStorage.setItem(recordKey,JSON.stringify(value));setBest(value);}catch{setStorageError(true);}},[state.phase]);
 const soundPhase=useRef(state.phase);
 useEffect(()=>{const previous=soundPhase.current;soundPhase.current=state.phase;if(previous==='countdown'&&state.phase==='active')chime('start');if(previous==='active'&&state.phase==='finished')chime('finish');},[state.phase]);
 useEffect(()=>{if(state.phase!=='ready')persistHistory(state.history);},[state.history,owner]);
 const start=()=>{if(started.current||stateRef.current.phase!=='ready')return;started.current=true;const action={type:'start' as const,now:performance.now(),history:readHistory()};persistHistory(sprintReducer(state,action).history);dispatch(action);};
 const playing=state.phase==='active'||state.phase==='countdown',seconds=Math.ceil(Math.max(0,state.ends-state.now)/1000),comboLeft=state.chain?Math.max(0,1-(state.now-state.lastAt)/CHAIN_WINDOW):0;
 if(state.phase==='ready')return <Window title="Hızlı tur" surface="arena" className="arena-window arena-entrance" panelArt={sceneImage('rio')} onClose={onBack}>
  <section className="entrance-stage">
   <span className="entrance-beams" aria-hidden="true"><i/><i/></span>
   <MedalArt art={3} struck className="entrance-cup"/>
   <h3 className="entrance-league">{best>0?`Rekorun: ${best.toLocaleString(LOCALE)}`:'60 saniyelik fırtına'}</h3>
   <div className="entrance-card is-note"><Bird pose="fly"/><span><b>4 kelimeyi bul, yeni tahta gelsin</b><small>7 saniye içinde yeni kelime bulursan çarpanın ×3’e çıkar. Biten her tahta +100 puan.</small></span></div>
   <button type="button" className="kt-hero entrance-go" onClick={start}><span><b>Hızlı turu başlat</b><small>İpucu yok, süre durmaz</small></span></button>
   <p className="entrance-notice">Yanlış seçim seriyi sıfırlar. Rekorun bu cihazda kalır, Arena puanını etkilemez.</p>
   {storageError&&<p className="error-box" role="status">Kelime geçmişi bu cihazda saklanamıyor; yeniden girişte kelimeler tekrarlanabilir.</p>}
  </section></Window>;
 const wordList={board:state.board,strokes:state.strokes};
 return <><PlayLayout headerAction={<MatchTools onHome={()=>setExit('home')} finished={state.phase!=='active'} sound={progress.sound} onSound={()=>{chime(progress.sound?'mute':'enable');onProgress(p=>({...p,sound:!p.sound}));}}/>} scene="court" onSelectLetter={depth=>chime('letter',depth)} wordList={wordList} wordListUnavailable={state.phase!=='active'||!!state.nextAt||!!exit} title="Hızlı tur" kicker={`60 SANİYE · TAHTA ${state.round+(state.nextAt?0:1)}`} onBack={()=>playing?setExit(true):onBack()} board={state.board} strokes={state.strokes} paused={state.phase!=='active'||!!state.nextAt||!!exit} zoom={false} onCommit={(a,b)=>{if(state.phase!=='active'||state.nextAt||exit)return;const now=performance.now();if(now<state.ends&&!match(state.board,a,b))chime('miss');dispatch({type:'select',a,b,now});}} preview={preview} onPreview={setPreview} footer={<div className="sprint-footer"><span>Tahta bitir: <b>+100</b></span><span><Trophy size={15}/>{best}</span></div>} aside={<></>}>
 <div className="sprint-hud"><div><small>PUAN</small><b>{state.score}</b></div><div className={'sprint-clock'+(seconds<=10?' urgent':'')} role="timer" aria-label={`${seconds} saniye kaldı`}><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26"/><circle cx="30" cy="30" r="26" style={{strokeDashoffset:163.4*(1-Math.min(1,(state.ends-state.now)/SPRINT_DURATION))}}/></svg><b>{state.phase==='countdown'?'60':seconds}</b></div><div><small>SERİ ÇARPANI</small><b>×{comboLeft?Math.min(3,1+Math.floor((state.chain-1)/3)):1}</b><div className="chain-meter"><i style={{width:comboLeft*100+'%'}}/></div></div></div>
 {storageError&&<p className="error-box" role="status">Kelime geçmişi bu cihazda saklanamıyor.</p>}<div className="min-h-7 text-center" role="status"><span key={state.words+':'+state.award} className={state.award?'awarded':''}>{state.label||'İlk kelimeyi yakala!'}{state.award>0&&<b> +{state.award}</b>}</span></div>
 </PlayLayout>{state.phase==='countdown'&&<div className="sprint-countdown" aria-live="polite"><b key={Math.ceil((state.starts-state.now)/1000)}>{Math.max(1,Math.ceil((state.starts-state.now)/1000))}</b><span>Hazır mısın?</span></div>}
 {state.phase==='finished'&&<Modal scene="court" className="scene-result" title={state.score>initialBest.current&&initialBest.current>0?'Yeni kişisel rekor!':'Güzel bir turdu!'} onClose={onBack}><div className="grid justify-items-center gap-1 p-3 text-3xl font-bold"><Trophy/><strong>{state.score}</strong><span>puan</span></div><div className="result-details"><div><strong>{state.words}</strong><small>Kelime</small></div><div><strong>{state.round}</strong><small>Tahta</small></div><div><strong>{state.bestChain}</strong><small>En uzun seri</small></div></div><p className="center">{state.words===0?'İlk ve son harfe dokunarak da seçebilirsin.':'Bir tur daha, başka kelimeler.'}</p>{storageError&&<p role="status">Bu cihazda rekor veya kelime geçmişi kaydedilemedi.</p>}<button className="button primary full" onClick={onReplay}><RefreshCw size={18}/>Yeni bir tur</button><button className="text-button full" onClick={onBack}>Dünyalara dön</button></Modal>}
 {exit&&playing&&<Modal title="Turdan ayrılsın mı?" onClose={()=>setExit(false)}><p>Süre devam ediyor. Ayrılırsan bu turun puanı rekoruna yazılmaz.</p><button className="button primary full" onClick={()=>setExit(false)}>Oyuna dön</button><button className="text-button full" onClick={exit==='home'?onHome:onBack}>Turdan ayrıl</button></Modal>}</>;
}
