'use client';
import {inviteLink,shareMessage,shareSucceeded} from '@/lib/platform/sharing';
import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import {ArrowLeft,ArrowRight,Check,Globe,Play,RefreshCw,Share2,Trophy,Users} from '@/components/ui/icons';
import {Button,Notice,Row,RowGroup,Window} from '@/components/ui/GameUI';
import {BirdState} from './BirdState';
import {Bird} from './GameArt';
import {ChallengePicker} from './ChallengePicker';
import {findTheme} from '@/lib/game/catalog';
import {match,wordAccent,timeLabel,type Cell,type Stroke} from '@/lib/game/engine';
import type {Progress} from '@/lib/game/progress';
import type {ChallengeView,SocialOverview} from '@/lib/game/social';
import {track} from '@/lib/game/telemetry';
import {getSocial,MatchTools,Modal,PlayLayout,shareLink,socialApi,TurnBoardButton,useChime} from './common';
import {sceneForTheme} from '@/lib/game/scene';
import {useResultPresentation} from './useResultPresentation';
import {CompetitionHud} from './CompetitionHud';
import {WorldBar} from './WorldBar';
import {newerChallenge} from '@/lib/game/challenge-state';
import type {ChallengeChoice} from '@/lib/game/challenge-content';
import type {Language} from '@/lib/i18n/language';
import {foreignLanguage,IN_LANGUAGE,LANGUAGE_QUERY,playerName} from '@/lib/i18n/play-language';
import {MYSTERY_ENABLED} from '@/lib/game/features';
import {LAST_WORLD} from '@/lib/game/progress-catalogue';

type Preview={title?:string;language?:Language;code:string;themeId:string;nickname:string;ready:boolean};
export function Challenges({authenticated,onLogin,onHome,progress,onProgress,inviteCode='',onPlaying,onClose}:{onHome?:()=>void;onClose?:()=>void;authenticated:boolean;onLogin:()=>void;progress:Progress;onProgress:Dispatch<SetStateAction<Progress>>;inviteCode?:string;onPlaying?:(playing:boolean)=>void}){
 const [view,setView]=useState<ChallengeView|null>(null),[chapterId,setChapterId]=useState(progress.last?.journey??'uzay-1'),[catalogue,setCatalogue]=useState<ChallengeChoice[]>([]),[catalogueError,setCatalogueError]=useState(''),[catalogueAttempt,setCatalogueAttempt]=useState(0),[preview,setPreview]=useState<Preview|null>(null),[overview,setOverview]=useState<SocialOverview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[now,setNow]=useState(Date.now()),[selection,setSelection]=useState(''),[pending,setPending]=useState<Stroke|null>(null),[share,setShare]=useState(''),[code,setCode]=useState(inviteCode),[review,setReview]=useState(false),[exit,setExit]=useState<false|true|'home'>(false),[help,setHelp]=useState(false);
 const [clueGroup,setClueGroup]=useState<number|null>(null),[turnedFor,setTurnedFor]=useState('');
 const result=useResultPresentation(view?.finished!==null&&!!view,view?.id??'none');
 const claimLock=useRef(false),startLock=useRef(false);
 useEffect(()=>{const c=new AbortController();getSocial<{chapters:ChallengeChoice[]}>('?action=catalogue&frame=1&lastWorld='+LAST_WORLD+LANGUAGE_QUERY,c.signal).then(data=>{if(!c.signal.aborted){if(!Array.isArray(data.chapters))throw new Error('Invalid catalogue');setCatalogue(MYSTERY_ENABLED?data.chapters:data.chapters.filter(c=>!c.id.startsWith('mystery:')));}}).catch(e=>{if(e.name!=='AbortError')setCatalogueError('Bölümler alınamadı. Bağlantını kontrol edip yeniden dene.');});return ()=>c.abort();},[catalogueAttempt]);
 const selected=catalogue.find(c=>c.id===chapterId)??catalogue[0];
 const offset=useRef(0),chime=useChime(progress.sound,progress.haptics),mounted=useRef(true);
 const currentView=useRef(view);currentView.current=view;
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
 const accept=(next:ChallengeView,allowSwitch=false)=>{if(!mounted.current||!newerChallenge(currentView.current,next,allowSwitch))return;offset.current=next.serverNow-Date.now();currentView.current=next;setView(next);setNow(Date.now()+offset.current);};
 useEffect(()=>{onPlaying?.(!!view);return ()=>onPlaying?.(false);},[!!view]);
 useEffect(()=>{if(!inviteCode)return;const c=new AbortController();setCode(inviteCode);getSocial<Preview>('?action=preview&code='+inviteCode,c.signal).then(setPreview).catch(e=>{if(e.name!=='AbortError')setError(e.message);});return ()=>c.abort();},[inviteCode]);
 useEffect(()=>{if(!authenticated)return;const c=new AbortController();getSocial<SocialOverview>('',c.signal).then(setOverview).catch(()=>{});return ()=>c.abort();},[authenticated,view?.finished]);
 const recover=async()=>{
  const current=currentView.current;if(!current)return;
  try{const next=await challengeRequest(signal=>getSocial<ChallengeView>('?action=challenge&code='+current.code,signal));if(mounted.current&&currentView.current?.id===current.id){accept(next);setError('');}}catch{if(mounted.current&&currentView.current?.id===current.id)setError('Oyun durumu alınamadı. Bağlantını kontrol edip yeniden dene.');}
 };
 useEffect(()=>{
  if(!view||view.finished!==null)return;
  // Only what is on screen redraws the board: the whole second and the rival's words.
  const shown=(at:number)=>{const passed=Math.max(0,at-view.starts);return Math.floor(passed/1000)+':'+(view.ghost?.timeline.filter(t=>t<=passed).length??0);};
  const t=setInterval(()=>setNow(old=>{const next=Date.now()+offset.current;return shown(next)===shown(old)?old:next;}),200),online=()=>void recover(),visible=()=>{if(!document.hidden)void recover();};
  window.addEventListener('online',online);window.addEventListener('kt-app-resume',online);document.addEventListener('visibilitychange',visible);
  return ()=>{clearInterval(t);window.removeEventListener('online',online);window.removeEventListener('kt-app-resume',online);document.removeEventListener('visibilitychange',visible);};
 },[view?.id,view?.finished]);
 const start=async(nextCode?:string)=>{
  if(!authenticated){onLogin();return;}if(startLock.current||claimLock.current||!nextCode&&!selected)return;
  startLock.current=true;setBusy(true);setError('');
  try{const next=await challengeRequest(signal=>socialApi<ChallengeView>(nextCode?'start':'create',nextCode?{code:nextCode}:{chapterId:selected!.id,...IN_LANGUAGE},signal));if(!mounted.current)return;accept(next,true);setReview(false);setSelection('');track('challenge_start');window.scrollTo({top:0});}
  catch(e){if(mounted.current)setError((e as Error).message);}finally{startLock.current=false;if(mounted.current)setBusy(false);}
 };
 const claim=async(a:Cell,b:Cell)=>{
  if(!view||claimLock.current||view.finished!==null)return;const target=match(view.board,a,b);if(!target){chime('miss');setSelection('Bir başka yönden bak.');track('selection_miss');return;}if(view.strokes.some(s=>s.id===target.id))return;
  if(view.strokes.length+1===view.board.targets.length)result.prepare();
  claimLock.current=true;setPending({id:target.id,a,b});setBusy(true);setError('');chime(false,0,{letters:[...target.text].length,accent:wordAccent(target)!==null});
  try{const next=await challengeRequest(signal=>socialApi<ChallengeView>('claim',{code:view.code,a,b},signal));if(!mounted.current||currentView.current?.id!==view.id)return;const confirmed=currentView.current.finished===null&&!currentView.current.strokes.some(s=>s.id===target.id)&&next.id===view.id&&next.strokes.some(s=>s.id===target.id);accept(next);if(confirmed&&next.finished!==null)chime(true);if(next.finished!==null){setReview(false);track('challenge_complete',next.duration);}}
  catch(e){if(mounted.current&&currentView.current?.id===view.id){result.skip();setError((e as Error).message);void recover();}}finally{claimLock.current=false;if(mounted.current){setPending(null);setBusy(false);}}
 };
 const copy=async()=>{if(!view)return;const id=view.id;setShare('');const result=await shareLink('Aynı tahtada sürelerimizi kapıştıralım!',inviteLink('meydan',view.code));if(!mounted.current||currentView.current?.id!==id||result==='busy')return;setShare(shareMessage(result));if(shareSucceeded(result))track('invite_share');};
 if(view){
  const seconds=view.finished!==null?view.duration/1000:Math.max(0,(now-view.starts)/1000),ghostCount=view.ghost?.timeline.filter(t=>t<=seconds*1000).length??0,done=view.finished!==null;
  const displayed=!done&&pending&&!view.strokes.some(s=>s.id===pending.id)?[...view.strokes,pending]:view.strokes;
  const openGroup=(group:number|null)=>group!==null&&view.board.targets.some(t=>t.group===group&&!view.strokes.some(s=>s.id===t.id))?group:null;
  const wordList={board:view.board,strokes:view.strokes,clues:view.clues,...(view.clues?{definition:{selected:openGroup(clueGroup),select:setClueGroup,reveals:{},success:null,miss:0}}:{})};
  const total=view.board.targets.length,turned=turnedFor===view.id,leave=()=>{if(done)setView(null);else setExit(true);};
  return <><div className="game-app journey-session arena-match"><PlayLayout competition quietHeader turned={turned} headerLead={<button className="icon-button" onClick={leave} aria-label="Geri"><ArrowLeft/></button>} headerCenter={<span className="arena-clock" role="timer" aria-label={`Geçen süre ${timeLabel(seconds)}`}><small>Süre</small>{' '}{timeLabel(seconds)}</span>} worldStrip={<div className="kt-world-progress arena-strip" aria-hidden="true"><span className="kt-world-name">{view.ghost?`Rakip: ${view.ghost.nickname}`:'Süreni oluştur'}</span><b>{view.ghost?`${ghostCount}/${total}`:'İpucusuz'}</b>{view.ghost&&(total>7?<WorldBar value={ghostCount} total={total} width={36}/>:<span>{view.board.targets.map((t,i)=><i key={t.id} data-earned={i<ghostCount}/>)}</span>)}</div>} headerAction={<MatchTools onHome={()=>{setExit('home');}} sound={progress.sound} onSound={()=>{chime(progress.sound?'mute':'enable');onProgress(p=>({...p,sound:!p.sound}));}} zoom={progress.zoom} onZoom={()=>onProgress(p=>({...p,zoom:!p.zoom}))} onHelp={()=>setHelp(true)} finished={done} review={done&&result.ready}/>} departing={result.departing&&!review&&!exit&&!help} onSelectLetter={depth=>chime('letter',depth)} wordList={wordList} wordListKey={view.id} wordListUnavailable={!!exit||help||done&&!review} feedbackPaused={!!exit||help} localFeedback={done?null:pending} scene={sceneForTheme(view.themeId)} celebrating={done&&result.ready&&!review&&!exit&&!help} readOnly={done} busy={busy} inputBlocked={busy} inputStatus="Kelimen doğrulanıyor. Süre devam ediyor." title={view.title??findTheme(view.themeId).title} kicker="Meydan okuma" onBack={leave} board={view.board} strokes={displayed} paused={false} zoom={progress.zoom} onCommit={(a,b)=>void claim(a,b)} preview={selection} onPreview={setSelection} footer={<div className="solo-control-dock arena-control-dock"><div className={'play-controls'+(done?' is-review':'')}><TurnBoardButton onTurn={()=>setTurnedFor(id=>id===view.id?'':view.id)} disabled={busy} turned={turned}/>{view.ghost&&!done&&<span className="rival-pill" aria-hidden="true">Rakip <b>{ghostCount}/{total}</b></span>}{done&&<button type="button" className="button journey-skip-reward" onClick={()=>{result.skip();setReview(false);}}>{result.ready?'Sonuç ve davet':'Sonuca geç'}<ArrowRight size={16} aria-hidden="true"/></button>}</div>{error&&<p className="error-box arena-frame-error" role="alert">{error}<button className="text-button" onClick={()=>void recover()}>Kontrol et</button></p>}</div>} aside={progress.zoom&&<div className="game-note"><Users size={18}/><p>{view.ghost?'Rakibin daha önce oynadı. Burada onun gerçek oyun kaydıyla yarışıyorsun.':'Önce kendi süreni oluştur. Sonra arkadaşlarına gönder; aynı anda çevrimiçi olmanız gerekmez.'}</p></div>}>
   <CompetitionHud seconds={seconds} elapsed leftLabel={new Set(view.board.targets.map(t=>t.group)).size<view.board.targets.length?'Sen · parçalar':'Sen'} leftValue={`${view.strokes.length} / ${view.board.targets.length}`} rightLabel={view.ghost?.nickname??'Rakip yok'} rightValue={view.ghost?`${ghostCount} / ${view.board.targets.length}`:'—'}/>
  </PlayLayout></div>
  {help&&<Modal title="Meydan okuma kuralları" onClose={()=>setHelp(false)}><p>Aynı kodla oynayan herkes aynı tahtayı görür. Kelimeleri istediğin sırayla bulabilirsin; ipucu yoktur.</p><p>Süre tahtayı açınca başlar ve ara verdiğinde de devam eder. Her oyuncunun bir kodda tek süre hakkı vardır.</p><p>Rakip gösteriliyorsa gördüğün çizelge onun daha önce tamamladığı gerçek oyundur.</p><button className="button primary full" onClick={()=>setHelp(false)}>Oyuna dön</button></Modal>}
  {done&&result.ready&&!review&&!exit&&!help&&<Modal title={view.ghost&&view.duration<view.ghost.duration?'Bu turda daha hızlıydın!':'Meydan okuma tamam!'} onClose={()=>setReview(true)} footer={<><button className="button primary full" onClick={()=>void copy()}><Share2 size={18}/>Arkadaşıma meydan oku</button>{share&&<p className="center share-notice" role="status">{share}</p>}<button className="button secondary full" onClick={()=>{setView(null);setPreview(null);}}>Meydan okumalara dön</button></>}><div className="mx-auto my-3 grid size-20 place-items-center rounded-full bg-amber-200 text-amber-900"><Trophy size={46}/></div><p className="center">Senin süren <b>{timeLabel(view.duration/1000)}</b></p>{view.ghost&&<p className="center muted">{view.ghost.nickname}: {timeLabel(view.ghost.duration/1000)}</p>}<p className="center muted">Aynı tahtayı bir arkadaşına gönder. Kimin daha hızlı bulduğunu görün.</p><p className="center my-3">Meydan okuma kodu <b>{view.code}</b></p>{view.results.length>0&&<ol className="grid list-none gap-1 p-0">{view.results.map((r,i)=><li key={i} className="flex justify-between gap-3"><span className="min-w-0 truncate">{i+1}. {r.nickname}</span><b>{timeLabel(r.duration/1000)}</b></li>)}</ol>}</Modal>}
  {exit&&<Modal title="Sonra devam edebilirsin" onClose={()=>setExit(false)}><p>Bu meydan okumada süre ara verdiğinde de devam eder. Döndüğünde aynı kodla tahtanı açabilirsin.</p><div className="button-row"><button className="button secondary" onClick={()=>setExit(false)}>Oyuna dön</button><button className="button primary" onClick={()=>{setExit(false);setView(null);if(exit==='home')onHome?.();}}>{exit==='home'?'Ana ekran':'Meydan okumalara dön'}</button></div></Modal>}
  </>;
 }
 const nudge=<p className="travel-line">Süre tahtayı açınca başlar. Her kodda tek süre hakkın var.</p>;
 return <Window title="Meydan okuma" surface="arena" className="travel-window challenge-window" onClose={onClose??onHome??(()=>{})} footer={catalogueError&&!preview?undefined:preview?<><Button kind="play" disabled={busy} onClick={()=>void start(preview.code)}>{authenticated?'Meydan okumayı aç':'Bir ad seç ve katıl'}</Button><Button kind="text" onClick={()=>setPreview(null)}>Kendim meydan okuyayım</Button></>:<Button kind="play" disabled={busy||!selected} onClick={()=>void start()}>{busy?'Hazırlanıyor…':'Önce ben oynayayım'}</Button>}>
  {preview?<><section className="travel-paper challenge-letter"><Bird pose="fly"/><h3>{playerName(preview.nickname)} sana meydan okudu</h3><p>{preview.title??findTheme(preview.themeId).title} bölümünde aynı kelimeleri kim daha hızlı bulacak?</p>{foreignLanguage(preview.language)&&<p><Globe size={16} aria-hidden="true"/> <b>{foreignLanguage(preview.language)}</b></p>}</section>{nudge}</>
  :catalogueError?<BirdState pose="sad" title="Bölümler gelmedi" action={<Button onClick={()=>{setCatalogueError('');setCatalogueAttempt(n=>n+1);}}><RefreshCw size={19} aria-hidden="true"/>Yeniden dene</Button>}>Bağlantın kopmuş olabilir. Bir daha uçup bakayım mı?</BirdState>
  :!catalogue.length?<Notice running>Bölümler hazırlanıyor…</Notice>
  :<><p className="travel-line">Bir dünya seç, bölümü oyna, süreni arkadaşına yolla.</p><ChallengePicker catalogue={catalogue} value={selected?.id??''} onChange={setChapterId}/></>}
  {error&&<p className="error-box" role="alert">{error}</p>}
  {overview&&overview.challenges.length>0&&<RowGroup title="Senin meydan okumaların"><>{overview.challenges.map(c=><Row key={c.code} icon={c.finished?<Check/>:<Play/>} title={c.title??findTheme(c.themeId).title} note={c.code+' · '+(c.finished?'Tamamlandı':'Süre devam ediyor')} end={<b className="friend-score">{c.finished?timeLabel(c.duration/1000):'Devam et'}</b>} onClick={()=>void start(c.code)}/>)}</></RowGroup>}
  {!preview&&<form className="kt-code-form" onSubmit={e=>{e.preventDefault();void start(code);}}><label htmlFor="challenge-code">Bir kodun mu var?</label><div><input id="challenge-code" value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,'').slice(0,10))} maxLength={10} autoCapitalize="characters" autoComplete="off" placeholder="10 karakterli kod" required/><button className="kt-go" type="submit" aria-label="Meydan okumaya katıl" disabled={busy||code.length!==10}><ArrowRight size={22}/></button></div></form>}
  {!preview&&nudge}
 </Window>;
}

async function challengeRequest<T>(request:(signal:AbortSignal)=>Promise<T>):Promise<T>{
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;
 try{return await Promise.race([request(controller.signal),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(new Error('Sunucu yanıtı gecikti. Oyun durumunu kontrol edebilirsin.'));controller.abort();},12000);})]);}finally{clearTimeout(timer!);}
}
