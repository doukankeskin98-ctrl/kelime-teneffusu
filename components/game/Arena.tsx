'use client';
import {seatColor,type WordInk} from '@/lib/game/stroke-color';
import {RULES_COPY} from '@/lib/game/rules-copy';
import {Window,Button,Tile,RowGroup,Row,Toggle,Hero,Group} from '../ui/GameUI';
import {PlayerSafety} from './PlayerSafety';
import {ArenaOutcome,arenaDuel,arenaOutcomeTitle} from './ArenaOutcome';
import {inviteLink,shareMessage,shareSucceeded} from '@/lib/platform/sharing';
import {useResultPresentation} from './useResultPresentation';
import {startArenaClock} from '@/lib/game/arena-clock';
import {gameIsActive} from '@/lib/platform/runtime';
import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Check,Clock,Copy,Grid3x3,Link2,LoaderCircle,Puzzle as PuzzleIcon,Radio,RefreshCw,Share2,ShieldCheck,Star,Swords,Trophy,Users,Volume2,VolumeX,WifiOff,ZoomIn} from 'lucide-react';
import {findTheme} from '@/lib/game/catalog';
import {goldenId,match,wordAccent,timeLabel,type Cell,type Stroke} from '@/lib/game/engine';
import type {Progress} from '@/lib/game/progress';
import type {ArenaParticipant,ArenaSeries,RoomView} from '@/lib/game/server';
import {track} from '@/lib/game/telemetry';
import {api,getApi,Modal,PlayLayout,MatchTools,TurnBoardButton,shareLink,useChime} from './common';
import {SceneArt,GameScene} from './SceneArt';
import {CompetitionHud} from './CompetitionHud';
import {useLiveRoom} from './useLiveRoom';

const CompassIcon=()=> <Radio size={19}/>;
const roundLabel=(kind?:string)=>kind==='clue'?'Bilmeceli tur':'Normal kelime turu';

export function Arena({authenticated,ownerId,onLogin,progress,onProgress,practice,onHome,onPlaying,onChallenge,onFriends}:{authenticated:boolean;ownerId?:string;onLogin:()=>void;progress:Progress;onProgress:(p:Progress)=>void;practice:()=>void;onHome?:()=>void;onPlaying?:(playing:boolean)=>void;onChallenge?:()=>void;onFriends?:()=>void}){
 const [online,setOnline]=useState(true);
 useEffect(()=>{const change=()=>setOnline(typeof navigator==='undefined'||navigator.onLine);change();window.addEventListener('online',change);window.addEventListener('offline',change);return ()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change);};},[]);
 const [room,setRoom]=useState<RoomView|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[code,setCode]=useState(''),[now,setNow]=useState(Date.now()),[preview,setPreview]=useState(''),[leaving,setLeaving]=useState<false|true|'home'>(false),[share,setShare]=useState(''),[rules,setRules]=useState(false),[joinedAt,setJoinedAt]=useState(Date.now()),[pending,setPending]=useState<Stroke|null>(null),[review,setReview]=useState(false),[ranking,setRanking]=useState(false),[previousResult,setPreviousResult]=useState(false),[seriesOpen,setSeriesOpen]=useState(false);
 const result=useResultPresentation(room?.phase==='finished',room?room.id+':'+room.round:'none');
 const preferenceKey='kt-arena-riddles-v1:'+(ownerId??'device');
 // Room choices are device preferences, applied to the rooms this player opens or queues for.
 const boardKey='kt-arena-board-v1:'+(ownerId??'device');
 const [choices,setChoices]=useState({riddles:false,sharedBoard:true});const {riddles,sharedBoard}=choices;
 const [clueGroup,setClueGroup]=useState<number|null>(null);
 useEffect(()=>{let next={riddles:false,sharedBoard:true};try{next={riddles:localStorage.getItem(preferenceKey)==='on',sharedBoard:localStorage.getItem(boardKey)!=='separate'};}catch{}setChoices(next);},[preferenceKey,boardKey]);
 const toggleRiddles=()=>{const next=!riddles;setChoices(c=>({...c,riddles:next}));try{localStorage.setItem(preferenceKey,next?'on':'off');}catch{}};
 const toggleBoard=()=>{const next=!sharedBoard;setChoices(c=>({...c,sharedBoard:next}));try{localStorage.setItem(boardKey,next?'shared':'separate');}catch{}};
 const roomChoices={roundPolicy:riddles?'mixed':'words',boardMode:sharedBoard?'shared':'separate'};
 const roundPreference=<Group><Toggle icon={<Grid3x3/>} title="Ortak tahta" note={sharedBoard?'Kelimeyi ilk çizen kapar.':'Herkes kendi tahtasında.'} checked={sharedBoard} disabled={busy} onChange={toggleBoard}/><Toggle icon={<PuzzleIcon/>} title="Araya bilmece ekle" note={riddles?'Önce kelime, sonra bilmece.':'Kelimeyi gör ve çiz.'} checked={riddles} disabled={busy} onChange={toggleRiddles}/></Group>;
 const [hubPanel,setHubPanel]=useState<'friend'|'rules'|'rankings'|null>(null);
 useEffect(()=>{if(room)setHubPanel(null);},[room?.id]);
 const actionLock=useRef(false),epoch=useRef(0);
 useEffect(()=>{window.scrollTo({top:0});},[room?.id]);
 const offset=useRef(0),mounted=useRef(true),chime=useChime(progress.sound,progress.haptics),tracked=useRef('');
 const currentRoom=useRef(room);currentRoom.current=room;
 const soundRound=useRef<{key:string;phase:string}|null>(null);
 const soundKey=room?room.id+':'+room.round:'',soundPhase=room?.phase==='active'?(room.starts!==null&&now>=room.starts?'playing':'countdown'):room?.phase??'none';
 useEffect(()=>{const previous=soundRound.current;soundRound.current={key:soundKey,phase:soundPhase};if(!previous||previous.key!==soundKey)return;if(previous.phase==='countdown'&&soundPhase==='playing')chime('start');if(previous.phase!=='finished'&&soundPhase==='finished')chime(room?.winner===room?.you.id?'complete':'finish');},[soundKey,soundPhase]);
 const context=()=>({epoch:epoch.current,id:currentRoom.current?.id??null,round:currentRoom.current?.round??null});
 const isCurrent=(stamp:ReturnType<typeof context>)=>mounted.current&&stamp.epoch===epoch.current&&stamp.id===(currentRoom.current?.id??null)&&stamp.round===(currentRoom.current?.round??null);
 const [lastMatch,setLastMatch]=useState<{score:number;round:number}|null>(null);
 const accept=(next:RoomView|null,allowSwitch=false)=>{
  const old=currentRoom.current;
  if(!mounted.current||next&&ownerId&&next.you.id!==ownerId)return;
  if(!allowSwitch&&(!old||!next||old.id!==next.id))return;
  if(old&&next&&old.id===next.id&&(next.revision<old.revision||(next.revision===old.revision&&next.serverNow<old.serverNow)))return;
  if(next&&old?.id===next.id&&old.round===next.round&&old.phase==='active'&&next.phase==='finished'&&!result.wasPrepared()&&!ranking&&!rules&&!leaving)result.prepare(next.you.strokes.length>old.you.strokes.length);
  if(next?.phase==='finished')setLastMatch({score:next.you.score,round:next.round});
  if(next){offset.current=next.serverNow-Date.now();setNow(next.serverNow);}if(next&&(next.phase==='active'||next.phase==='finished')){setSeriesOpen(false);setPreviousResult(false);}currentRoom.current=next;setRoom(next);
 };
 const recover=async()=>{const stamp=context();try{const next=await arenaRequest(signal=>getApi<RoomView|null>('?action=room',signal));if(isCurrent(stamp)){accept(next,true);setError('');}}catch(e){if(isCurrent(stamp))setError((e as Error).message);}};
 useEffect(()=>{const blocked=()=>{epoch.current++;accept(null,true);setRanking(false);setPreviousResult(false);setPending(null);const url=new URL(location.href);url.searchParams.delete('oda');history.replaceState(null,'',url.pathname+url.search);};window.addEventListener('kt-player-blocked',blocked);return()=>window.removeEventListener('kt-player-blocked',blocked);},[]);
 const connection=useLiveRoom(room?.id,(next,sourceId)=>{const old=currentRoom.current;if(!old||sourceId!==old.id)return;const paired=old.kind==='quick'&&old.phase==='waiting'&&next.kind==='quick'&&next.you.id===old.you.id;accept(next,paired);},time=>{offset.current=time-Date.now();});
 useEffect(()=>{
  mounted.current=true;const params=new URLSearchParams(location.search);setCode((params.get('oda')??'').toUpperCase().slice(0,8));if(params.has('oda'))setHubPanel('friend');
  if(authenticated&&online&&(typeof navigator==='undefined'||navigator.onLine)){const stamp=context(),controller=new AbortController();getApi<RoomView|null>('?action=room',controller.signal).then(async current=>{
   if(!isCurrent(stamp))return;if(current){accept(current,true);return;}
   const invited=params.get('oda')?.toUpperCase()??'';
   if(/^[A-HJ-NP-Z2-9]{8}$/.test(invited)){setBusy(true);try{const next=await api<RoomView>('enter',{kind:'friend',code:invited,...(ownerId?{expectedOwnerId:ownerId}:{})},controller.signal);if(isCurrent(stamp)){accept(next,true);setJoinedAt(Date.now());}}finally{if(mounted.current)setBusy(false);}}
  }).catch(e=>{if(isCurrent(stamp)&&e.name!=='AbortError')setError(e.message);});return ()=>{mounted.current=false;controller.abort();};}
  return ()=>{mounted.current=false;};
 },[authenticated,ownerId,online]);
 useEffect(()=>{onPlaying?.(!!room);return ()=>onPlaying?.(false);},[room?.id]);
 // Same board-turn control as the main game; every new match starts upright.
 const matchKey=room?room.id+':'+room.round:'',[turnedFor,setTurnedFor]=useState('');
 const turned=!!matchKey&&turnedFor===matchKey;
 const clockStart=room?.phase==='active'?room.starts:null;
 const waitingUntil=room?.kind==='quick'&&room.phase==='waiting'?joinedAt+15000:undefined;
 useEffect(()=>{
  let pageActive=true;
  const clock=startArenaClock({localNow:Date.now,serverNow:()=>Date.now()+offset.current,visible:()=>pageActive&&!document.hidden&&gameIsActive(),publish:setNow,schedule:(fn,ms)=>setTimeout(fn,ms),cancel:id=>clearTimeout(id as ReturnType<typeof setTimeout>)},{starts:clockStart,waitingUntil});
  document.addEventListener('visibilitychange',clock.refresh);
  const hide=()=>{pageActive=false;clock.refresh();},show=()=>{pageActive=true;clock.refresh();};
  window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);
  return ()=>{clock.stop();document.removeEventListener('visibilitychange',clock.refresh);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);};
 },[clockStart,waitingUntil]);
 useEffect(()=>{if(room?.phase==='active'&&tracked.current!==room.id+':'+room.round){tracked.current=room.id+':'+room.round;track('arena_start');setReview(false);}if(room?.phase==='finished')track('arena_complete');},[room?.phase,room?.round]);
 useEffect(()=>{setPending(null);setPreview('');setReview(false);setRanking(false);setPreviousResult(false);setSeriesOpen(false);setLeaving(false);setRules(false);},[room?.id,room?.round]);
 const run=async(action:string,data:Record<string,unknown>={})=>{
  if(!online){setError('Arena için internet bağlantısı gerekiyor.');return;}
  if(actionLock.current)return;actionLock.current=true;epoch.current++;const stamp=context();setBusy(true);setError('');
  try{const next=await arenaRequest(signal=>api<RoomView>(action,{...data,...(action==='ready'?{board:'shared'}:{}),...(room?{round:room.round,expectedOwnerId:room.you.id}:ownerId?{expectedOwnerId:ownerId}:{})},signal));if(isCurrent(stamp)){accept(next,action==='enter');if(action==='enter')setJoinedAt(Date.now());if(action==='ready'&&next.you.ready&&!room?.you.ready&&next.id===room?.id&&next.round===room?.round&&currentRoom.current?.revision===next.revision)chime('ready');}}
  catch(e){if(isCurrent(stamp))setError((e as Error).message);}finally{actionLock.current=false;if(mounted.current)setBusy(false);}
 };
 const leave=async(waitingOnly=false)=>{
  if(!room)return true;if(actionLock.current)return false;actionLock.current=true;epoch.current++;const stamp=context();setBusy(true);setError('');
  try{await arenaRequest(signal=>api('leave',{id:room.id,round:room.round,expectedOwnerId:room.you.id,...(waitingOnly?{waitingOnly:true}:{})},signal));if(!isCurrent(stamp))return false;epoch.current++;accept(null,true);setLeaving(false);setPreview('');setPending(null);const url=new URL(location.href);url.searchParams.delete('oda');history.replaceState(null,'',url.pathname+url.search);return true;}
  catch(e){if(isCurrent(stamp))setError((e as Error).message);return false;}finally{actionLock.current=false;if(mounted.current)setBusy(false);}
 };
 const waitingChallenge=async()=>{
  const current=currentRoom.current;
  if(!onChallenge||!current||current.id!==room?.id||current.round!==room?.round||current.kind!=='quick'||current.phase!=='waiting'||current.players?.some(p=>p.id!==current.you.id&&!p.left))return;
  if(await leave(true))onChallenge();
 };
 const copy=async()=>{if(!room)return;const stamp=context();setShare('');const result=await shareLink('Kelime Teneffüsü’nde birlikte yarışalım mı?',inviteLink('oda',room.code));if(!isCurrent(stamp)||result==='busy')return;setShare(shareMessage(result));if(shareSucceeded(result))track('invite_share');};
 const commit=async(a:Cell,b:Cell)=>{
  const claimNow=Date.now()+offset.current;
  if(!room?.board||actionLock.current||!gameIsActive()||document.hidden||room.phase!=='active'||room.starts===null||claimNow<room.starts||room.ends===null||claimNow>=room.ends)return;
  const target=match(room.board,a,b);if(!target){chime('miss');setPreview('Bir başka yönden bak.');track('selection_miss');return;}
  if(room.you.strokes.some(s=>s.id===target.id)){setPreview('Bu kelimeyi bulmuştun.');return;}
  const owner=room.shared?room.claims?.find(c=>c.id===target.id&&c.by!==room.you.id):undefined;
  if(owner){chime('miss');setPreview(`Bu kelimeyi ${room.players?.find(p=>p.id===owner.by)?.name??'rakibin'} kaptı.`);return;}
  if((room.shared?room.claims?.length??0:room.you.strokes.length)+1===room.board.targets.length)result.prepare();
  actionLock.current=true;const stamp=context();setBusy(true);setPending({id:target.id,a,b});setError('');chime(false,0,{letters:[...target.text].length,accent:wordAccent(target)!==null});
  try{const next=await arenaRequest(signal=>api<RoomView>('claim',{id:room.id,round:room.round,expectedOwnerId:room.you.id,a,b},signal));if(!isCurrent(stamp))return;accept(next);if(currentRoom.current?.you.strokes.some(s=>s.id===target.id))setPreview('Bir kelime daha!');}catch(e){if(isCurrent(stamp)){result.skip();const message=(e as Error).message;
   // Lost a race on the shared board: the word is simply someone else's now, not an error.
   if(/^Bu kelimeyi .+ kaptı\.$/.test(message)){chime('miss');setPreview(message);}else setError(message);}}finally{actionLock.current=false;if(mounted.current){setBusy(false);setPending(null);}}
 };
 if(!room)return <><div className="arena-stage-art" aria-hidden="true"><SceneArt scene="stadium" eager/></div><Window title="Arena" surface="arena" className="arena-window" onClose={onHome??practice}>
  <Hero title="Hızlı eşleş" note="2+ oyuncu · 120 saniye" disabled={busy||!online} onClick={authenticated?()=>void run('enter',{kind:'quick',mode:'group',...roomChoices}):onLogin}/>
  {roundPreference}
  <div className="kt-tiles">
   <Tile title="Arkadaşlarınla oyna" note="Oda kur ya da kodla katıl" icon={<Users/>} tone="blue" disabled={busy||!online} onClick={()=>setHubPanel('friend')}/>
   <Tile title="Dereceli düello" note="Bire bir yarış" icon={<ShieldCheck/>} tone="gold" disabled={busy||!online} onClick={authenticated?()=>void run('enter',{kind:'quick'}):onLogin}/>
  </div>
  <Group>
   {onChallenge&&<Row icon={<CompassIcon/>} title="Meydan okuma" onClick={onChallenge}/>}
   <Row icon={<Trophy/>} title="Sıralama" onClick={()=>setHubPanel('rankings')}/>
   <Row icon={<Clock/>} title="Kurallar" onClick={()=>setHubPanel('rules')}/>
  </Group>
  {lastMatch&&<RowGroup title="Son maç"><Row icon={<Trophy/>} title={'Maç '+lastMatch.round} note={lastMatch.score+' puan'}/></RowGroup>}
  {onFriends&&<Group><Row icon={<Users/>} title="Arkadaşlarım" onClick={onFriends}/></Group>}
  {!online&&<p role="status">Arena için internet bağlantısı gerekiyor. <button onClick={practice}>Solo oyna</button></p>}
  {error&&<p className="error-box" role="alert">{error}</p>}
  {hubPanel==='friend'&&<Modal className="game-library-sheet text-start" title="Özel oda" onClose={()=>setHubPanel(null)}><div className="room-entry-sheet"><p style={{marginBottom:14}}>Odanı oluştur, davet bağlantısını arkadaşlarınla paylaş.</p><div style={{marginBottom:14}}>{roundPreference}</div><button className="button primary full" disabled={busy||!online} onClick={authenticated?()=>void run('enter',{kind:'friend',mode:'group',...roomChoices}):()=>{setHubPanel(null);onLogin();}}><Link2 size={19}/>{busy?'Oda hazırlanıyor…':'Özel oda oluştur'}</button><div className="or-line"><span>veya oda koduyla katıl</span></div><form className="kt-code-form" onSubmit={e=>{e.preventDefault();if(!online)return;if(!authenticated){setHubPanel(null);onLogin();return;}void run('enter',{kind:'friend',code});}}><label htmlFor="room-code">Oda kodu</label><div><input id="room-code" placeholder="8 karakter" maxLength={8} autoCapitalize="characters" autoComplete="off" value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,''))}/><button className="kt-go" type="submit" aria-label="Odaya katıl" disabled={code.length!==8||busy||!online}><ArrowRight/></button></div></form><p className="muted">Herkes hazır olduğunda oda sahibi başlatır. Özel maçlar derece puanını değiştirmez.</p>{error&&<p className="error-box" role="alert">{error}</p>}</div></Modal>}
  {hubPanel==='rankings'&&<Modal className="game-library-sheet text-start" title="Derece sıralaması" onClose={()=>setHubPanel(null)} footer={<button className="button primary full" onClick={()=>setHubPanel(null)}>Arena’ya dön</button>}><p className="my-3 text-sm">Dereceli düelloların genel sıralaması. Oda maçlarının puanları bu listeyi değiştirmez.</p><Rankings/></Modal>}
  {hubPanel==='rules'&&<Modal className="game-library-sheet" title="Arena kuralları" onClose={()=>setHubPanel(null)}><p>Herkes aynı bulmacaya aynı anda başlar. 120 saniyede kelimeleri bul.</p><p>Ortak tahta açıksa 2–4 kişilik maçlarda herkes aynı tahtada oynar: bir kelimeyi ilk çizen kapar ve kelime herkesin tahtasında onun renginde görünür. Kapalıysa ya da maç daha kalabalıksa herkes kendi tahtasında oynar. Bu seçimi odayı kuran yapar; hızlı eşleşte aynı seçimi yapan oyuncular eşleşir.</p><p>{RULES_COPY.masked}</p><p>İşaretli Altın Kelime, açık olduğu sırada iki kat puan verir. İpucu ve satın alınan avantaj yok.</p><p>Hızlı grup ve özel oda maçları dereceyi değiştirmez. Dereceli düello iki kişiyle oynanır.</p><button className="button primary full" onClick={()=>setHubPanel(null)}>Anladım</button></Modal>}
 </Window></>;
 const people=room.players??[{...room.you,count:room.you.strokes.length,online:true,left:false,rank:1},...(room.opponent?[{...room.opponent,id:'opponent',left:false,rank:2}]:[])];
 const group=room.mode==='group',members=people.filter(p=>!p.left),host=room.hostId===room.you.id,allReady=members.length>=2&&members.every(p=>p.ready);
 if(room.phase==='waiting'||room.phase==='ready'||room.phase==='cancelled')return <><GameScene scene="stadium"/><section className="arena-room-lobby mx-auto grid max-w-xl gap-3 rounded-2xl p-4">
  <header className="arena-room-heading flex items-center gap-2"><button className="icon-button" aria-label="Odadan ayrıl" disabled={busy} onClick={()=>void leave()}><ArrowRight style={{transform:'rotate(180deg)'}}/></button><div><small>{group?'Birlikte Arena':'Dereceli düello'} · Maç {room.round}</small><h1>{room.phase==='cancelled'?'Oda kapandı':room.phase==='waiting'?'Rakip aranıyor':'Maça hazırlanalım'}</h1></div></header>
  {group&&<p className="room-round-policy">{room.roundPolicy==='words'?'Kelimeleri gör, tahtada bul':'Aralarda bilmece turları'} · {room.boardMode==='separate'?'Herkese ayrı tahta':'Ortak tahta'}</p>}<div className="arena-room-summary rounded-xl p-3"><Swords size={25}/><div><b>{group?roundLabel(room.roundKind):'Kelime düellosu'}</b><p>{group&&room.roundKind==='clue'?'Tanımı çöz, cevabı tahtada bul.':'Kelimeleri bul, en yüksek puanı topla.'} 120 saniye. {room.boardMode!=='separate'&&members.length<=4?'Tahta ortak: kelimeyi ilk çizen kapar. Bütün kelimeler kapılınca ya da süre dolunca en yüksek puan kazanır.':'Herkes kendi tahtasında oynar. İlk bitiren turu kazanır; süre dolarsa en yüksek puan kazanır.'}</p></div></div>
  <div className="arena-room-content space-y-3"><h2>{members.length} oyuncu<span> · {members.filter(p=>p.ready).length} hazır</span></h2><ArenaRoster people={members} you={room.you.id} lobby/>
  {room.kind==='friend'&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3"><span><small>Oda kodu</small>{' '}<b>{room.code}</b></span><button className="button secondary" disabled={busy} onClick={()=>void copy()}><Share2 size={18}/>Arkadaşlarını davet et</button>{share&&<p role="status">{share}</p>}</div>}
  {group&&room.nextRoundKind!==room.roundKind&&<p className="my-3 text-sm">Sonraki maç: {roundLabel(room.nextRoundKind)}</p>}<div className="flex flex-wrap items-center gap-2">{room.series&&room.series.rounds>0&&<button className="text-button" onClick={()=>setSeriesOpen(true)}><Trophy size={17}/>Oda galibiyetleri</button>}{room.lastResult&&<button className="text-button" onClick={()=>setPreviousResult(true)}>Önceki maç sonucu</button>}</div>
  </div>
  <footer className="arena-room-actions">
  {room.roundUnavailable&&<p className="error-box" role="status">{room.roundUnavailable}</p>}
  {onChallenge&&room.kind==='quick'&&room.phase==='waiting'&&members.length===1&&now-offset.current-joinedAt>=15000&&<div className="arena-wait-alternative"><p>Beklemek istemezsen aynı bulmacada farklı saatlerde yarışabilirsin.</p><button className="button secondary full" disabled={busy} onClick={()=>void waitingChallenge()}>Meydan okumaya geç <ArrowRight size={18}/></button></div>}
  {room.phase==='cancelled'?<p>{room.reason}</p>:room.phase==='waiting'?<p role="status"><LoaderCircle className="spin" size={16}/>{room.kind==='friend'?'Davet ettiğin oyuncular bekleniyor.':'Bir oyuncu daha katılınca hazırlanabilirsiniz.'}</p>:<><p>{room.you.ready?(group&&room.kind==='quick'?'Herkes hazır olduğunda maç 5 saniye içinde başlar.':group&&!host?'Oda sahibinin başlatması bekleniyor.':group?'Herkes hazır olduğunda maçı başlat.':'Rakibin hazır olduğunda düello başlar.'):'Hazır olduğunda aşağıya dokun.'}</p><div className="arena-ready-buttons"><button className="button primary" disabled={room.you.ready||busy} onClick={()=>void run('ready',{id:room.id})}>{busy?<LoaderCircle className="spin" size={18}/>:<Check size={18}/>} {room.you.ready?'Hazırsın':'Hazırım'}</button>{group&&host&&room.kind!=='quick'&&<button className="button gold" disabled={!(room.canStart??allReady)||busy} onClick={()=>void run('start',{id:room.id})}>Maçı başlat <ArrowRight size={18}/></button>}</div></>}
  {connection==='reconnecting'&&<p role="status">Bağlantı yenileniyor…</p>}{error&&<div className="error-box" role="alert">{error}<button className="text-button" disabled={busy} onClick={()=>void recover()}>Odayı kontrol et</button></div>}
  <button className="text-button full" disabled={busy} onClick={()=>void leave()}>{room.phase==='cancelled'?'Arena’ya dön':'Odadan ayrıl'}</button>
  </footer>
  {seriesOpen&&room.series&&<Modal scene="stadium" className="arena-scoreboard" title="Oda galibiyetleri" onClose={()=>setSeriesOpen(false)} footer={<button className="button primary full" onClick={()=>setSeriesOpen(false)}>Lobiye dön</button>}><ArenaSeriesBoard series={room.series} you={room.you.id}/></Modal>}
  {previousResult&&room.lastResult&&<Modal scene="stadium" className="arena-result arena-scoreboard achievement-modal" title={`Maç ${room.lastResult.round} · Sonuç`} onClose={()=>setPreviousResult(false)} footer={<button className="button primary full" onClick={()=>setPreviousResult(false)}>Lobiye dön</button>}><p className="center muted">{room.lastResult.reason}</p><ArenaMatchStandings people={room.lastResult.players} you={room.you.id} historical/></Modal>}
 </section></>;
 const board=room.board;if(!board)return <p role="status">Tahta hazırlanıyor…</p>;
 const countdown=room.starts!==null?Math.max(0,Math.ceil((room.starts-now)/1000)):0,seconds=room.ends!==null?Math.min(120,Math.max(0,(room.ends-now)/1000)):0,finished=room.phase==='finished',golden=room.starts!==null&&!finished?goldenId(board.targets,room.starts,now):null;
 const strokes=!finished&&pending&&!room.you.strokes.some(s=>s.id===pending.id)?[...room.you.strokes,pending]:room.you.strokes;
 const claims=room.shared?room.claims??[]:null,owners=new Map(claims?.map(c=>[c.id,c])),mySeat=people.find(p=>p.id===room.you.id)?.seat??0;
 const ink:WordInk|undefined=claims?{color:id=>{const c=owners.get(id);return c?seatColor(c.seat):pending?.id===id?seatColor(mySeat):undefined;},mine:id=>owners.has(id)?owners.get(id)!.by===room.you.id:pending?.id===id}:undefined;
 const boardStrokes=claims?[...strokes.filter(s=>(owners.get(s.id)?.by??room.you.id)===room.you.id),...claims.filter(c=>c.by!==room.you.id)]:strokes;
 const listStrokes=claims??room.you.strokes,openGroup=(group:number|null|undefined)=>group!=null&&board.targets.some(t=>t.group===group&&!listStrokes.some(s=>s.id===t.id))?group:null;
 // Riddle rounds use the same one-line definition strip as journey riddles: the slot list wraps and pushes the definition out of the fixed panel.
 const definition=room.clues?{selected:openGroup(clueGroup)??openGroup(board.targets.find(t=>t.id===golden)?.group),select:setClueGroup,reveals:{},success:null,miss:0}:undefined;
 const wordList={board,strokes:listStrokes,golden,clues:room.clues,ink,definition};
 const rival=people.find(p=>p.id!==room.you.id&&!p.left);
 const myRank=people.find(p=>p.id===room.you.id)?.rank??1,urgent=!finished&&seconds<20,duo=members.length===2&&!!rival;
 const notice=finished?undefined:connection==='reconnecting'?'Bağlantı yenileniyor…':connection!=='connected'?'Bağlanıyor…':golden?'Altın Kelime açık · ×2 puan':undefined;
 const openStandings=()=>{if(finished){result.skip();setRanking(false);setReview(false);}else setRanking(true);};
 const goldenTarget=board.targets.find(t=>t.id===golden),goldenLabel=room.clues&&goldenTarget&&!room.you.strokes.some(s=>s.id===golden)?'İşaretli tanım':goldenTarget?.label??'İşaretli kelime';
 return <><div className="game-app journey-session arena-match"><PlayLayout competition quietHeader boardNotice={notice} turned={turned} headerLead={<span className={'board-stars arena-score'+(urgent?' is-urgent':'')}><Trophy aria-hidden="true"/>{room.you.score}<span className="sr-only"> puan</span></span>} headerCenter={<span className={'arena-clock'+(urgent?' is-urgent':'')} role="timer" aria-label={`Kalan süre ${timeLabel(seconds)}`}><small>Süre</small>{' '}{timeLabel(seconds)}</span>} worldStrip={<div className="kt-world-progress arena-strip" aria-hidden="true"><span className="kt-world-name">{claims&&<i aria-hidden="true" style={{display:'inline-block',width:10,height:10,borderRadius:5,marginInlineEnd:6,background:seatColor((duo?rival!.seat:mySeat)??0)}}/>}{duo?rival!.name:'Sıralaman'}</span><b>{duo?`${rival!.count}/${board.targets.length}`:`${myRank}/${people.length}`}</b>{duo&&<span>{board.targets.map((t,i)=><i key={t.id} data-earned={i<rival!.count}/>)}</span>}</div>} headerAction={<MatchTools onHome={()=>{setLeaving('home');}} finished={finished} review={review} zoom={progress.zoom} onZoom={()=>onProgress({...progress,zoom:!progress.zoom})} sound={progress.sound} onSound={()=>{chime(progress.sound?'mute':'enable');onProgress({...progress,sound:!progress.sound});}} onHelp={()=>setRules(true)}/>} departing={result.departing&&!review&&!ranking&&!leaving&&!rules} celebrating={finished&&result.ready&&!review&&!ranking&&!leaving&&!rules} feedbackPaused={!!leaving||rules||ranking} localFeedback={finished?null:pending} scene="stadium" onSelectLetter={depth=>chime('letter',depth)} wordList={wordList} wordListKey={room.id+':'+room.round} wordListUnavailable={finished||!!leaving||rules||ranking} inputBlocked={!!pending&&!finished} busy={!!pending} inputStatus="Kelimen doğrulanıyor. Süre devam ediyor." kicker={`Maç ${room.round} · ${group?roundLabel(room.roundKind):'Dereceli düello'}`} title={findTheme(room.themeId).title} onBack={()=>{setLeaving(true);}} board={board} strokes={boardStrokes} paused={!finished&&(countdown>0||seconds<=0)} readOnly={finished} reviewStatus={group?"Maç tamamlandı · Tahtanı inceleyebilirsin.":"Düello tamamlandı · Tahtanı inceleyebilirsin."} zoom={progress.zoom} onCommit={(a,b)=>void commit(a,b)} preview={preview} onPreview={setPreview} footer={<div className="solo-control-dock arena-control-dock"><div className={'play-controls'+(finished?' is-review':'')}><TurnBoardButton onTurn={()=>setTurnedFor(t=>t===matchKey?'':matchKey)} disabled={!finished&&(countdown>0||seconds<=0||!!pending)} turned={turned}/>{finished?<button type="button" className="button journey-skip-reward" onClick={openStandings}>{result.ready?(group?'Maç sonucu':'Düello sonucu'):'Sonuca geç'}<ArrowRight size={16} aria-hidden="true"/></button>:<button type="button" className="button primary hint-button arena-standings" onClick={openStandings} aria-label={`Sıralama · ${duo?rival!.name+' '+rival!.count+'/'+board.targets.length+' · ':''}sen ${myRank}/${people.length}`}><Users aria-hidden="true"/><span aria-hidden="true">{myRank}</span></button>}</div>{error&&<p className="error-box arena-frame-error" role="alert">{error}<button className="text-button" onClick={()=>void recover()}>Kontrol et</button></p>}</div>} aside={progress.zoom&&<><div className={'golden-note'+(golden?' active':'')}><Star size={22}/><div><b>{golden?'Altın Kelime açık!':'Sıradaki fırsatı bekle.'}</b><small>{golden?`${goldenLabel} şimdi ×2 puan.`:'Her 40 saniyede 20 saniyelik çifte puan.'}</small></div></div>{finished&&result.ready&&<button className="button primary full" onClick={()=>{result.skip();setReview(false);}}>{group?'Maç sonucu':'Düello sonucu'} <Trophy size={18}/></button>}</>}>
  <CompetitionHud seconds={seconds} leftLabel={`Sen · ${room.you.strokes.length}/${board.targets.length}`} leftValue={`${room.you.score} puan`} rightLabel="Sıralaman" rightValue={`${people.find(p=>p.id===room.you.id)?.rank??1} / ${people.length}`} urgent={!finished&&seconds<20} onRank={progress.zoom?openStandings:undefined}/><div className="competition-meta" role="status">{connection==='connected'?'':connection==='reconnecting'?'Bağlantı yenileniyor…':'Bağlanıyor…'}</div><span className="sr-only" role="status">{golden?`Altın Kelime açık. ${goldenLabel} şimdi iki kat puan.`:''}</span>

 </PlayLayout></div>
 {countdown>0&&<div className="countdown-overlay"><small>Maç başlıyor</small><b key={countdown}>{countdown}</b><span>{group?roundLabel(room.roundKind)+' · ':''}Hazır ol!</span></div>}
 {finished&&result.ready&&!review&&!ranking&&!leaving&&!rules&&<Modal scene="stadium" className={'scene-result berrak-result arena-outcome-window'+(room.winner===room.you.id?' celebration-outcome':'')} title={arenaOutcomeTitle(room.winner,room.you.id,people.find(p=>p.id===room.you.id)?.rank,arenaDuel(people))} onClose={()=>setReview(true)} footer={<><button type="button" className="result-continue" disabled={busy} onClick={()=>void run('next',{id:room.id})}>{busy?'Hazırlanıyor…':'Tekrar oyna'}</button><button type="button" className="arena-outcome-leave" disabled={busy} onClick={()=>void leave()}>Arena’ya dön</button>{error&&<p className="error-box" role="alert">{error}</p>}</>}><ArenaOutcome people={people} you={room.you.id} winner={room.winner} round={room.round} reason={room.reason} total={board.targets.length} series={room.series}>{group&&<p className="arena-outcome-next">Sıradaki maç · <b>{roundLabel(room.nextRoundKind)}</b></p>}</ArenaOutcome></Modal>}
 {ranking&&!leaving&&!rules&&<Modal scene="stadium" className="arena-scoreboard" title={finished?'Maç tamamlandı':'Canlı sıralama'} onClose={()=>setRanking(false)} footer={<button className="button primary full" onClick={()=>setRanking(false)}>{finished?'Maç sonucuna dön':'Tahtaya dön'}</button>}><ArenaMatchStandings people={people} you={room.you.id} historical={finished}/>{room.series&&<ArenaSeriesBoard series={room.series} you={room.you.id}/>}</Modal>}
 {leaving&&<Modal title={finished?'Arena’ya dönelim mi?':'Düellodan ayrılacak mısın?'} onClose={()=>setLeaving(false)}><p>{finished?'Sonucun kaydedildi. Yeni bir düelloya başlayabilirsin.':'Ayrılırsan bu maçtaki yarışın sona erer. Diğer oyuncuların süresi devam eder.'}</p><div className="button-row"><button className="button secondary" onClick={()=>setLeaving(false)}>Oyunda kal</button><button className="button primary" disabled={busy} onClick={async()=>{if(await leave()&&leaving==='home')onHome?.();}}>{leaving==='home'?'Ana ekran':'Arena’ya dön'}</button></div></Modal>}
 {rules&&!leaving&&<Modal className="game-library-sheet" title="Düello kuralları" onClose={()=>setRules(false)}><p>{group&&<>{room.roundPolicy==='words'?'Her maçta kelimeler açık verilir.':room.roundPolicy==='mixed'?'İlk maç kelimelerle başlar. Sonraki maçlar bilmece ve kelime olarak dönüşür.':'Bu oda kelime ve bilmece turlarını dönüşümlü oynar.'} </>}120 saniye boyunca {room.shared?'aynı tahtada':'aynı bulmacada, herkes kendi tahtasında'} yarışın. {room.shared?'Tahta ortak: bir kelimeyi ilk çizen kapar, kelime herkesin tahtasında onun renginde görünür. Bütün kelimeler kapılınca ya da süre dolunca en yüksek puan kazanır;':'Bütün kelimeleri ilk bulan kazanır. Süre dolarsa en yüksek puan kazanır;'} birincilik puanları eşitse beraberlik olur. Eşit puanlar aynı sırayı paylaşır.</p><p>Bir kelime 100 + harf başına 10 puan değerinde. İlk 20 saniye ve her 40 saniyede açılan 20 saniyelik Altın Kelime penceresinde işaretli kelime ×2 puan verir.</p><p>İpucu yok. Yanlış seçim cezası yok. Bağlantı kesilirse süre devam eder. Yalnız iki kişilik dereceli düello Arena puanını etkiler. Hızlı grup ve özel odalar etkilemez. Oda serisindeki galibiyetler gerçek tamamlanmış maçlardan hesaplanır; beraberlik kimseye galibiyet eklemez.</p><button className="button primary full" onClick={()=>setRules(false)}>Anlaşıldı</button></Modal>}
 </>;
}
/** Server ranks are authoritative, including ties and departed players. */
export function ArenaMatchStandings({people,you,historical=false}:{people:ArenaParticipant[];you:string;historical?:boolean}){
 const me=people.find(p=>p.id===you);
 return <section className="match-standings space-y-3" aria-label="Maç sonucu sıralaması">
  <h2>Maç sıralaması <span>{people.length} oyuncu</span></h2>
  {me&&people.length>4&&<p className="standings-personal"><span>Sen · {me.rank}. sıra</span><strong>{me.score} <small>puan</small></strong></p>}
  <ArenaRoster people={people} you={you} historical={historical}/>
 </section>;
}
export function ArenaSeriesBoard({series,you}:{series:ArenaSeries;you:string;expanded?:boolean}){
 const [page,setPage]=useState(0),pages=Math.max(1,Math.ceil(series.players.length/12)),current=Math.min(page,pages-1),me=series.players.find(p=>p.id===you);
 return <section className="arena-series my-3 rounded-2xl p-3" aria-label="Bu odanın galibiyetleri"><h2><Trophy size={18}/><span>Oda galibiyetleri <small>{series.rounds} kayıtlı maç · Sen {me?.wins??0} galibiyet</small></span></h2>
  {series.rounds===0?<p>İlk tamamlanan maçtan sonra galibiyetler burada birikir.</p>:<><p>Eşit galibiyetler aynı sırayı paylaşır.</p><ol aria-label="Oda serisi galibiyetleri">{series.players.slice(current*12,current*12+12).map(p=><li key={p.id} className={p.id===you?'is-you':''}><span>{p.rank}.</span><strong>{p.name}{p.id===you?' · Sen':''}<small>{p.played} maç · {p.draws} beraberlik{!p.active?' · Odadan ayrıldı':''}</small></strong><b>{p.wins}<small>galibiyet</small></b></li>)}</ol>{pages>1&&<nav aria-label="Seri sıralaması sayfaları"><button className="text-button" disabled={current===0} onClick={()=>setPage(current-1)}>Önceki</button><span>{current+1}/{pages}</span><button className="text-button" disabled={current===pages-1} onClick={()=>setPage(current+1)}>Sonraki</button></nav>}</>}
 </section>;
}
export function ArenaRoster({people,you,lobby=false,historical=false}:{people:ArenaParticipant[];you:string;lobby?:boolean;historical?:boolean}){
 const [page,setPage]=useState(0);const pages=Math.max(1,Math.ceil(people.length/12)),current=Math.min(page,pages-1);
 return <div className="arena-roster"><ol aria-label={lobby?'Odadaki oyuncular':'Maç sıralaması'}>{people.slice(current*12,current*12+12).map(p=><li key={p.id} className={p.id===you?'is-you':''}><span className="font-bold tabular-nums">{lobby?<Users size={16}/>:p.rank}</span><strong>{p.seat!==undefined&&<i aria-hidden="true" style={{display:'inline-block',width:12,height:12,borderRadius:6,marginInlineEnd:6,verticalAlign:'middle',background:seatColor(p.seat)}}/>}{p.name}{p.id===you&&<small> · Sen</small>}</strong><span>{lobby?(p.ready?'Hazır':'Hazırlanıyor'):`${p.score} puan`}</span><small>{p.left?'Ayrıldı':!historical&&!p.online?'Bağlantı bekliyor':lobby?'':`${p.count} kelime`}</small>{p.id!==you&&<PlayerSafety id={p.id} name={p.name}/>}</li>)}</ol>{pages>1&&<nav aria-label="Oyuncu sayfaları"><button className="text-button" disabled={current===0} onClick={()=>setPage(current-1)}>Önceki</button><span>{current+1}/{pages}</span><button className="text-button" disabled={current===pages-1} onClick={()=>setPage(current+1)}>Sonraki</button></nav>}</div>;
}
type RankingsData={day:string;daily:{nickname:string;duration:number}[];arena:{nickname:string;played:number;wins:number;score:number;rating:number}[]};
export function Rankings({daily=false}:{daily?:boolean}){
 const [data,setData]=useState<RankingsData|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const c=new AbortController();setError('');getApi<RankingsData>('?action=rankings',c.signal).then(value=>{if(!c.signal.aborted)setData(value);}).catch(e=>{if(!c.signal.aborted&&e.name!=='AbortError')setError(e.message);});return ()=>c.abort();},[attempt]);
 const entries=daily?data?.daily:data?.arena;
 return <div className="rankings grid gap-3 p-4"><div className="section-title flex items-center justify-between gap-2"><h2>{daily?'Bugünün en hızlıları':'Arena’nın kelime ustaları'}</h2><Trophy size={21}/></div>{error?<div className="block p-4 text-center text-sm"><p role="status">Sıralama şu an alınamadı.</p><button className="button secondary" onClick={()=>setAttempt(n=>n+1)}><RefreshCw size={16}/>Yeniden dene</button></div>:!entries?<p className="muted" role="status">Sıralama yükleniyor…</p>:entries.length===0?<div className="block p-4 text-center text-sm"><Trophy size={29} strokeWidth={1.5}/><p>{daily?'Bugünün ilk sonucunu sen kaydet.':'İlk dereceli düelloyla sıralamayı başlat.'}</p><small>Burada tamamlanmış oyunların gerçek sonuçları görünür.</small></div>:<ol>{entries.map((p,i)=><li key={i}><span className="rank-position">{String(i+1).padStart(2,'0')}</span><span className="avatar small">{p.nickname.slice(0,1)}</span><strong>{p.nickname}</strong><b>{'duration' in p?timeLabel(p.duration/1000):`${p.rating} puan`}</b><small>{'played' in p?`${p.played} düello`:''}</small></li>)}</ol>}</div>;
}

/** Bound recovery time without retrying an uncertain mutation automatically. */
async function arenaRequest<T>(request:(signal:AbortSignal)=>Promise<T>):Promise<T>{
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;
 try{return await Promise.race([request(controller.signal),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(new Error('Sunucu yanıtı gecikti. Bağlantını kontrol edip odayı yeniden kontrol edebilirsin.'));controller.abort();},12000);})]);}
 finally{clearTimeout(timer!);}
}
