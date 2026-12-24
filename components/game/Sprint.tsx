'use client';
import {boardIsHeld} from '@/lib/game/viewport';
import {useEffect,useReducer,useRef,useState,type CSSProperties,type Dispatch,type SetStateAction} from 'react';
import {Grid2X2} from '@/components/ui/icons';
import {Window} from '@/components/ui/GameUI';
import {LOCALE} from '@/lib/i18n/language';
import {sceneImage} from '@/lib/game/scene';
import {Bird} from './GameArt';
import {MedalArt} from './Medals';
import {CHAIN_WINDOW,freshSprint,parseSprintBest,sprintBestKey,parseSprintHistory,sprintHistoryKey,mergeSprintHistory,sprintReducer,SPRINT_DURATION} from '@/lib/game/sprint';
import {collectionStats,type Progress} from '@/lib/game/progress';
import {match,timeLabel} from '@/lib/game/engine';
import {PlayerFace} from './MatchVersus';
import {ModeStrip} from './ModeStrip';
import {Modal,PlayLayout,MatchTools,TurnBoardButton,useChime} from './common';
export function Sprint({owner,progress,onProgress,onBack,onHome}:{owner?:string;progress:Progress;onProgress:Dispatch<SetStateAction<Progress>>;onBack:()=>void;onHome?:()=>void}){
 const [seed,setSeed]=useState(1),[run,setRun]=useState(0);
 useEffect(()=>setSeed(crypto.getRandomValues(new Uint32Array(1))[0]!),[]);
 return <SprintRun key={run+':'+seed} seed={seed+run*7919} owner={owner} progress={progress} onProgress={onProgress} onBack={onBack} onHome={onHome??onBack} onReplay={()=>setRun(r=>r+1)}/>;
}
const HELD_TICK_MS=250;
function SprintRun({seed,owner,progress,onProgress,onBack,onHome,onReplay}:{seed:number;owner?:string;progress:Progress;onProgress:Dispatch<SetStateAction<Progress>>;onBack:()=>void;onHome:()=>void;onReplay:()=>void}){
 const [state,dispatch]=useReducer(sprintReducer,seed,freshSprint),[preview,setPreview]=useState(''),[best,setBest]=useState(0),[before,setBefore]=useState(0),[exit,setExit]=useState<false|true|'home'>(false),[storageError,setStorageError]=useState(false),[missed,setMissed]=useState(0),[turnedRound,setTurnedRound]=useState(0);
 const started=useRef(false),preparedRound=useRef(-1),stored=useRef(false),chime=useChime(progress.sound,progress.haptics),lastWords=useRef(0),recordKey=sprintBestKey(owner);
 const stateRef=useRef(state);stateRef.current=state;
 const readHistory=()=>{try{return mergeSprintHistory(stateRef.current.history,parseSprintHistory(localStorage.getItem(sprintHistoryKey(owner))));}catch{setStorageError(true);return stateRef.current.history;}};
 const persistHistory=(value:typeof state.history)=>{try{const merged=mergeSprintHistory(parseSprintHistory(localStorage.getItem(sprintHistoryKey(owner))),value);localStorage.setItem(sprintHistoryKey(owner),JSON.stringify(merged));}catch{setStorageError(true);}};
 useEffect(()=>{try{const value=parseSprintBest(localStorage.getItem(recordKey));setBest(value);setBefore(value);}catch{setStorageError(true);}},[recordKey]);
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
 const wordList={board:state.board,strokes:state.strokes},record=state.score>before&&before>0;
 const missing=missed>0&&state.now-missed<1600&&!state.award,notice=missing?state.label:state.nextAt?state.label:state.phase==='active'&&!state.words&&state.now-state.starts<2600?'İlk kelimeyi yakala!':undefined;
 const multiplier=comboLeft?Math.min(3,1+Math.floor((state.chain-1)/3)):1,boardNumber=state.round+(state.nextAt?0:1),blocked=state.phase!=='active'||!!state.nextAt||!!exit;
 return <><PlayLayout competition framed quietHeader chain={false} turned={turnedRound===boardNumber} boardNotice={notice} worldStrip={<ModeStrip plain label="Biten her tahta +100 puan" scene="court" pieces={state.board.targets.map(t=>state.strokes.some(s=>s.id===t.id))}/>}
  headerVersus={<div className="match-versus">
   <div className="match-side is-you"><PlayerFace name="" seat={0} mine/><span className="match-who"><small key={state.words} data-away={state.award>0||undefined}>Puan</small><strong key={state.score}>{state.score.toLocaleString(LOCALE)}</strong></span>{state.award>0&&<em key={state.words} aria-hidden="true">+{state.award}</em>}</div>
   <span className={'arena-clock match-clock'+(seconds<=10?' is-urgent':'')} role="timer" aria-label={`${seconds} saniye kaldı`}>{timeLabel(state.phase==='countdown'?SPRINT_DURATION/1000:seconds)}</span>
   <div className="match-side"><span className="match-face" style={{'--seat':'var(--k-gold)'} as CSSProperties} role="img" aria-label={`Seri çarpanı ×${multiplier}`}><b>×{multiplier}</b></span><span className="match-who"><small>Rekorun</small><strong>{best.toLocaleString(LOCALE)}</strong></span></div>
   <i className="match-tug is-chain" aria-hidden="true" style={{'--share':comboLeft} as CSSProperties}><i/></i>
  </div>}
  headerAction={<MatchTools onHome={()=>setExit('home')} finished={state.phase!=='active'} sound={progress.sound} onSound={()=>{chime(progress.sound?'mute':'enable');onProgress(p=>({...p,sound:!p.sound}));}}/>} scene="court" celebrating={state.phase==='finished'} onSelectLetter={depth=>chime('letter',depth)} wordList={wordList} wordListKey={'sprint:'+boardNumber} wordListUnavailable={blocked} title={`Tahta ${boardNumber}`} kicker="Hızlı tur" onBack={()=>playing?setExit(true):onBack()} board={state.board} strokes={state.strokes} paused={blocked} zoom={false} onCommit={(a,b)=>{if(blocked)return;const now=performance.now();if(now<state.ends&&!match(state.board,a,b)){chime('miss');setMissed(now);}dispatch({type:'select',a,b,now});}} preview={preview} onPreview={setPreview} footer={<div className="solo-control-dock"><div className="play-controls"><TurnBoardButton onTurn={()=>setTurnedRound(r=>r===boardNumber?0:boardNumber)} disabled={blocked} turned={turnedRound===boardNumber}/></div></div>} aside={<></>}>
 {storageError&&<p role="status">Kelime geçmişi bu cihazda saklanamıyor.</p>}<div className="sr-only" role="status">{state.label}{state.award>0&&<b> +{state.award}</b>}</div>
 </PlayLayout>{state.phase==='countdown'&&<div className="sprint-countdown" aria-live="polite"><b key={Math.ceil((state.starts-state.now)/1000)}>{Math.max(1,Math.ceil((state.starts-state.now)/1000))}</b><span>Hazır mısın?</span></div>}
 {state.phase==='finished'&&<Modal scene="court" className={'scene-result bonus-outcome sprint-outcome berrak-result'+(record?' celebration-outcome':'')} title={record?'Yeni kişisel rekor!':'Güzel bir turdu!'} resultStars={collectionStats(progress).stars} onClose={onHome}
  footer={<><button className="button primary full result-continue" onClick={onReplay}>Yeni bir tur</button>
   <div className="result-shortcuts"><button type="button" aria-label="Oyunlara dön" onClick={onBack}><Grid2X2 aria-hidden="true"/><small>Oyunlar</small></button></div></>}>
  <p className="result-subtitle">{state.words===0?'İlk ve son harfe dokunarak da seçebilirsin.':record?`Önceki rekorun: ${before.toLocaleString(LOCALE)}`:`Rekorun: ${best.toLocaleString(LOCALE)}`}</p>
  <div className="bonus-discovery-medal" aria-label={`${state.score} puan`}>
   <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="89"/><circle className="bonus-medal-fill" cx="100" cy="100" r="89" pathLength="100" strokeDasharray={`${best>0?Math.min(100,state.score/best*100):0} 100`}/></svg>
   <b>{state.score.toLocaleString(LOCALE)}</b><span>puan</span>
  </div>
  <div className="result-details"><div><strong>{state.words}</strong><small>Kelime</small></div><div><strong>{state.round}</strong><small>Tahta</small></div><div><strong>{state.bestChain}</strong><small>En uzun seri</small></div></div>
  {storageError&&<p role="status">Bu cihazda rekor veya kelime geçmişi kaydedilemedi.</p>}</Modal>}
 {exit&&playing&&<Modal title="Turdan ayrılsın mı?" onClose={()=>setExit(false)}><p>Süre devam ediyor. Ayrılırsan bu turun puanı rekoruna yazılmaz.</p><button className="button primary full" onClick={()=>setExit(false)}>Oyuna dön</button><button className="text-button full" onClick={exit==='home'?onHome:onBack}>Turdan ayrıl</button></Modal>}</>;
}
