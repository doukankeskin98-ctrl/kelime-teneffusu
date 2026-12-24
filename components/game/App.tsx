'use client';
import '@/lib/game/browser-compat';
import {setCollectionOwner} from '@/lib/game/collection-owner';
import {usePhoneToday} from './usePhoneToday';
import {LetterOffer} from './LetterOffer';
import {LanguageOffer} from './LanguageOffer';
import {LANGUAGE_CHOICE} from '@/lib/i18n/language';
import {useGameCenterRecords} from './useGameCenterRecords';
import {appFetch} from '@/lib/platform/runtime';
import {BrandMark} from '@/components/ui/BrandMark';
import {takeGameCenterAdopt,setGameCenterBusy,releaseGameCenterRefresh,gameCenterSettled} from '@/lib/platform/game-center';
import {Button,Window,Row,RowGroup} from '../ui/GameUI';
import {BirdState} from './BirdState';

import {completedWorldCount} from '@/lib/game/discovery';
import {errorScreen,metricsConsent} from '@/lib/game/telemetry';
import type {ErrorScreen} from '@/lib/game/error-place';
import {RefreshCw,ShieldCheck,Trophy} from '@/components/ui/icons';
import {RULES_COPY} from '@/lib/game/rules-copy';
import {encodeProgress} from '@/lib/game/progress-codec';
import {readStoredProgress,writeStoredProgress} from '@/lib/game/progress-storage';
import {readErasure} from '@/lib/auth/erasure-client';
import {rememberAdopted,wasAdopted} from '@/lib/platform/adopted-profiles';
import {forgetEverywhere,progressBackup} from '@/lib/platform/progress-backup';

import {deferredGameScreen} from './DeferredScreen';
import {SettingsWindow,type SettingsServices} from './SettingsHome';
import {BlockedPlayers} from './PlayerSafety';
import {gameRoute,gameRouteUrl} from '@/lib/game/navigation';
import {SceneArt,GameScene} from './SceneArt';
import {sceneForRoute} from '@/lib/game/scene';
import {PlayPreferencesProvider} from './PlayPreferences';
import type {ReactNode} from 'react';
import {ChapterPicker} from './ChapterPicker';
import type {LibraryPanel} from './Pages';
import {attachMenuFeedback} from '@/lib/game/menu-feedback';
import {EXPEDITIONS,discoveryState,expeditionForChapter,expeditionBonusId,expeditionTheme,nextJourneyAfter} from '@/lib/game/discovery';
import {worldNeedsWelcome,wordTrail} from '@/lib/game/journey-flow';
import {TrailBadge} from './WordTrail';
import {Bird} from './GameArt';
import {livingStory} from '@/lib/game/story-content';
import {isRiddleChapter} from '@/lib/game/riddle-content';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,Settings,ArrowRight,BookOpen,CalendarDays,Check,ChevronRight,Compass,Flame,HelpCircle,LoaderCircle,Sparkles,Star,User} from '@/components/ui/icons';
import {EntryPanel} from '@/components/auth/EntryPanel';
import type {AuthMode} from '@/components/auth/AuthPanel';
import {useMembership} from '@/components/auth/useMembership';
import {safeReturnTo} from '@/lib/auth/shared';
import {signOutMember} from '@/lib/auth/firebase-client';
import {ACTIVE_THEMES as THEMES,LEVEL_NAMES,type Theme} from '@/lib/game/catalog';
import {JOURNEYS} from '@/lib/game/content';
import {dailySpec,istanbulDay} from '@/lib/game/engine';
import {DAILY_REQUEST_TIMEOUT} from '@/lib/game/daily-action';
import {dailyBoardSignature,readDailyPending} from '@/lib/game/daily-pending';
import {requestDaily} from './daily-transport';
import {emptyProgress,loadProgress,mergeProgress,PROGRESS_KEY,collectionStats,type Progress} from '@/lib/game/progress';
import {SAVE_KEY,validateSave} from '@/lib/game/legacy';
import type {DailyView} from '@/lib/game/server';
import {Arena} from './OptionalGameScreens';
import {RewardCalendar} from './RewardCalendar';
import {SeasonCalendar} from './SeasonCalendar';
import {SeasonPlay} from './SeasonPlay';
import {seasonState,type SeasonEvent} from '@/lib/game/season';
import {DAILY_PUZZLE_ENABLED,TRIAL_LANGUAGE} from '@/lib/game/features';
import {Platform} from './Platform';
import {useCloudProgress} from './useCloudProgress';
import {ProgressAccountNotice} from './ProgressAccountNotice';
import {WorldArt} from './WorldArt';
import {PublishedPlay,PublishedChapters} from './PublishedChapters';
import type {PublishedChapter} from '@/lib/studio/content';
import type {ReleaseSummary} from '@/lib/studio/releases';
import type {ReleasePair} from '@/lib/studio/release-stamps';
import type {ChapterBrowseReturn} from '@/lib/studio/chapter-browse';
import {api,getApi,Help,Modal} from './common';
import {useComfort} from './GameSettings';
import {Solo,type SoloConfig} from './Solo';
import {Explore,DailyPage,ProfilePage,JourneyAlbums,type Account} from './Pages';
type Nav='kesfet'|'arsiv'|'arena'|'gunluk'|'profil';
const HOME_SCREENS:Record<Nav,ErrorScreen>={kesfet:'ana',arsiv:'oyunlar',arena:'arena',gunluk:'gunluk',profil:'profil'};
/** Günlük is hidden in 0.9.1 (code kept): old links and buttons land on the journey home. */
const allowedNav=(nav:Nav):Nav=>!DAILY_PUZZLE_ENABLED&&nav==='gunluk'?'kesfet':nav;
type ArenaTab='live'|'challenge'|'friends';

const Sprint=deferredGameScreen('Sprint',async()=>({default:(await import('./Sprint')).Sprint}));
const Challenges=deferredGameScreen('Challenges',async()=>({default:(await import('./Challenges')).Challenges}));
const Friends=deferredGameScreen('Friends',async()=>({default:(await import('./Friends')).Friends}));
const Mystery=deferredGameScreen('Mystery',async()=>({default:(await import('./Mystery')).Mystery}));
const BonusRound=deferredGameScreen('BonusRound',async()=>({default:(await import('./BonusRound')).BonusRound}));
const SupportReport=deferredGameScreen('SupportReport',async()=>({default:(await import('./SupportReport')).SupportReport}));
const DeleteAccount=deferredGameScreen('DeleteAccount',async()=>({default:(await import('./DeleteAccount')).DeleteAccount}));
const PrivacyInfo=deferredGameScreen('PrivacyInfo',async()=>({default:(await import('./PrivacyInfo')).PrivacyInfo}));

export function GameApp({releases=[],releaseCounts={}}:{releases?:ReleaseSummary[];releaseCounts?:Record<string,number>}){
 const [online,setOnline]=useState(true);
 useEffect(()=>{const change=()=>setOnline(typeof navigator==='undefined'||navigator.onLine);change();window.addEventListener('online',change);window.addEventListener('offline',change);return ()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change);};},[]);
 const [onlineEntryError,setOnlineEntryError]=useState('');
 const [profileError,setProfileError]=useState(''),[profileRetry,setProfileRetry]=useState(0);
 const membership=useMembership(),bootOwner=useRef('');
 const [localOwner,setLocalOwner]=useState('');
 const selectOwner=(owner:string,adopt=false)=>{setCollectionOwner(owner,adopt);bootOwner.current=owner;setLocalOwner(owner);};
 const [deleting,setDeleting]=useState(false),[blockedList,setBlockedList]=useState(false),[privacy,setPrivacy]=useState(false),[rewardsInfo,setRewardsInfo]=useState(false);
 const {comfort,change:changeComfort}=useComfort(),[settings,setSettings]=useState(false);
 const [installTarget,setInstallTarget]=useState<HTMLDivElement|null>(null);
 const [albumsOpen,setAlbumsOpen]=useState(false),[rewardsOpen,setRewardsOpen]=useState(false);
 const [profileOpen,setProfileOpen]=useState(false),[profileVisit,setProfileVisit]=useState(0);
 const [authMode,setAuthMode]=useState<AuthMode|null>(null),[authReturn,setAuthReturn]=useState('/');
 const [arenaEntry,setArenaEntry]=useState(0);
 const [progress,setProgress]=useState(emptyProgress),[ready,setReady]=useState(false),[storageError,setStorageError]=useState(false),[nav,setNav]=useState<Nav>('kesfet');
 const feedbackEnabled=useRef(progress.haptics);feedbackEnabled.current=progress.haptics;
 useEffect(()=>attachMenuFeedback(document,()=>feedbackEnabled.current),[]);
 const [libraryPanel,setLibraryPanel]=useState<LibraryPanel>(null),[mapWorld,setMapWorld]=useState<string|null>(null),[lastStoryId,setLastStoryId]=useState<string|undefined>();
 const [journeyView,setJourneyView]=useState<'stories'|'journey'>('journey');
 const [arenaTab,setArenaTab]=useState<ArenaTab>('live'),[playing,setPlaying]=useState(false),[invites,setInvites]=useState({challenge:'',friend:''});
 const [theme,setTheme]=useState<Theme|null>(null),[solo,setSolo]=useState<SoloConfig|null>(null),[mystery,setMystery]=useState<string|null>(null),[daily,setDaily]=useState<DailyView|null>(null),[help,setHelp]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[account,setAccount]=useState<Account>({authenticated:false});
 const [season,setSeason]=useState<{event:SeasonEvent;fresh?:number}|null>(null),[seasonPlay,setSeasonPlay]=useState<{event:SeasonEvent;window:number;again:boolean;run:number}|null>(null);
 const [extra,setExtra]=useState<PublishedChapter|null>(null),[extraPractice,setExtraPractice]=useState(false),[extraPair,setExtraPair]=useState<ReleasePair|undefined>(undefined);
 const themeReturn=useRef<string|null>(null),extraOrigin=useRef<ChapterBrowseReturn|undefined>(undefined);
 const [browseReturn,setBrowseReturn]=useState<ChapterBrowseReturn|undefined>(undefined);
 const [sprint,setSprint]=useState(false);
 const [bonus,setBonus]=useState<{worldId:string;next:SoloConfig|null;owner:string}|null>(null);
 /** Whose save the open board belongs to. On a slow network the profile answers while a board is already open:
  * the same player must keep that very board, so the name saved on this phone counts until then. */
 const playOwner=account.profile?.id??localOwner,boardOwner=playOwner||'device';
 const sceneOwner=useRef(playOwner);useEffect(()=>{if(sceneOwner.current!==playOwner){setBonus(null);sceneOwner.current=playOwner;}},[playOwner]);
 const [albumReturn,setAlbumReturn]=useState(false);
 const liveAccountOwner=useRef(account.profile?.id),dailyLaunch=useRef<{owner:string|undefined;controller:AbortController;retired:boolean}|null>(null);liveAccountOwner.current=account.profile?.id;if(dailyLaunch.current&&dailyLaunch.current.owner!==account.profile?.id)dailyLaunch.current.retired=true;
 /** A play screen stores its last seconds while it closes: never into the save of the player who comes next. */
 const storePlay:typeof setProgress=update=>{if(bootOwner.current===localOwner&&(liveAccountOwner.current??bootOwner.current)===playOwner)setProgress(update);};
 const cancelDailyLaunch=()=>{const launch=dailyLaunch.current;dailyLaunch.current=null;launch?.controller.abort();setBusy(false);};
 useEffect(()=>{if(dailyLaunch.current?.retired)cancelDailyLaunch();},[account.profile?.id]);
 useEffect(()=>()=>{const launch=dailyLaunch.current;dailyLaunch.current=null;launch?.controller.abort();},[]);
 const onlineProfileRequest=useRef<AbortController|null>(null);
 const cancelOnlineProfile=()=>{onlineProfileRequest.current?.abort();onlineProfileRequest.current=null;};
 useEffect(()=>()=>{onlineProfileRequest.current?.abort();onlineProfileRequest.current=null;},[nav,arenaTab,account.profile?.id,membership.revision]);
 const tearingDown=useRef(false);
 const profileEpoch=useRef(0),latestProgress=useRef(progress);useEffect(()=>{latestProgress.current=progress;},[progress]);
 const beginTeardown=(active:boolean)=>{if(active){tearingDown.current=true;profileEpoch.current++;cancelDailyLaunch();cancelOnlineProfile();progressBackup().retire();}else {const epoch=profileEpoch.current,owner=bootOwner.current,current=()=>epoch===profileEpoch.current&&owner===bootOwner.current;void progressBackup().open(owner,current).then(restored=>{if(!current())return;setProgress(p=>mergeProgress(restored,p));tearingDown.current=false;setDeleting(false);}).catch(()=>{if(!current())return;setStorageError(true);tearingDown.current=false;setDeleting(false);});return;}setDeleting(active);};
 const authenticated=account.authenticated,syncStatus=useCloudProgress(deleting?undefined:account.profile?.id,progress,setProgress,ready);
 const openAuth=(mode:AuthMode='signin')=>{if(account.kind==='guest'){try{sessionStorage.setItem('kt-upgrade-progress',encodeProgress(progress));sessionStorage.setItem('kt-upgrade-owner',account.profile?.id??'');}catch{}}const url=new URL(location.href);url.searchParams.set('sekme',nav);if(nav==='arena'&&arenaTab!=='live')url.searchParams.set('mod',arenaTab==='challenge'?'meydan':'arkadaslar');setAuthReturn(safeReturnTo(url.pathname+url.search));setAuthMode(mode);};
 useEffect(()=>{
  let cancelled=false;
  const warning=()=>setStorageError(true),flush=()=>{void progressBackup().flush();};
  window.addEventListener('kt-progress-storage-error',warning);window.addEventListener('kt-progress-flush',flush);
  const markErased=()=>{tearingDown.current=true;profileEpoch.current++;progressBackup().retire();setDeleting(true);};
  void (async()=>{
   try{const backup=progressBackup(),erasure=readErasure(localStorage);if(erasure?.erased){markErased();await forgetEverywhere(erasure.owner);setSettings(true);setPrivacy(true);}
    selectOwner(await backup.bootOwner());const loaded=await backup.open(bootOwner.current);if(!cancelled){
     // Known before the first drawing of the save, so a save that breaks that drawing is still counted.
     metricsConsent(loaded.analytics);setProgress(loaded);}}
   catch{if(cancelled)return;setStorageError(true);try{if(readErasure(localStorage)?.erased){markErased();selectOwner('');setProgress(emptyProgress());setSettings(true);setPrivacy(true);}else {selectOwner(localStorage.getItem(PROGRESS_KEY+':last-user')??'');setProgress(readStoredProgress(localStorage,bootOwner.current));}}catch{/* Preserve unreadable originals; writeStoredProgress refuses to overwrite them. */}}
   if(cancelled)return;
   const route=gameRoute(location.search);setNav(allowedNav(route.nav));setArenaTab(route.section);setInvites(route.invites);setReady(true);
  })();
  return()=>{cancelled=true;profileEpoch.current++;window.removeEventListener('kt-progress-storage-error',warning);window.removeEventListener('kt-progress-flush',flush);progressBackup().retire();};
 },[]);
 // A Game Center account switch never pulls the player out of an open level; it waits until play ends.
 useEffect(()=>{const busy=!!(solo||seasonPlay||daily||mystery||extra||sprint||playing);setGameCenterBusy(()=>busy);if(!busy)releaseGameCenterRefresh();},[solo,seasonPlay,daily,mystery,extra,sprint,playing]);
 useEffect(()=>{if(!ready||!document.getElementById?.('native-boot'))return;let second=0;const first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>window.dispatchEvent(new Event('kt-game-ready')));});return()=>{cancelAnimationFrame(first);cancelAnimationFrame(second);};},[ready]);
 useEffect(()=>{if(!ready||authenticated||deleting)return;try{writeStoredProgress(localStorage,bootOwner.current,progress);}catch{setStorageError(true);}},[progress,ready,authenticated,deleting]);
 useEffect(()=>{
  if(!ready||deleting||tearingDown.current||!membership.ready||!online||!navigator.onLine)return;
  const epoch=profileEpoch.current,c=new AbortController();getApi<Account>('',c.signal).then(async next=>{
   if(c.signal.aborted||tearingDown.current||epoch!==profileEpoch.current)return;
   if(next.profile?.id&&bootOwner.current!==next.profile.id){
    // A fresh device, or Game Center says this device's unlinked guest is the same person: keep its progress.
    const adopt=takeGameCenterAdopt(next.profile.id);// always consumed, so a stale note can never apply later
    // Another language may have met Game Center first: then this journey moves along now.
    const from=bootOwner.current,keep=!from||!!adopt||wasAdopted(from,next.profile.id);if(adopt)rememberAdopted(from,next.profile.id);
    cancelDailyLaunch();setSolo(null);setSeasonPlay(null);setMystery(null);setDaily(null);setSprint(false);setExtra(null);setPlaying(false);
    let restored:Progress;try{restored=await progressBackup().open(next.profile.id,()=>!c.signal.aborted&&!tearingDown.current&&epoch===profileEpoch.current);}catch(error){if(!(error instanceof Error)||error.name!=='AbortError')setStorageError(true);return;}
    if(tearingDown.current||epoch!==profileEpoch.current)return;
    // An open board stores its last seconds while it closes, after the line above: merge what is there now.
    setProgress(now=>keep?mergeProgress(restored,now):restored);
    selectOwner(next.profile.id,keep);
   }
   if(next.profile?.id)selectOwner(next.profile.id);if(next.authenticated&&next.kind!=='guest'){try{const upgrade=sessionStorage.getItem('kt-upgrade-progress');if(upgrade){setProgress(p=>mergeProgress(p,loadProgress(upgrade)));sessionStorage.removeItem('kt-upgrade-progress');sessionStorage.removeItem('kt-upgrade-owner');}}catch{}}setAccount(next);setProfileError('');
   if(next.needsUsername){setAuthReturn(safeReturnTo(location.pathname+location.search));setAuthMode('username');}
  }).catch(e=>{if(!c.signal.aborted&&epoch===profileEpoch.current&&e.name!=='AbortError'&&navigator.onLine)setProfileError('Oyuncu profiline ulaşılamadı.');});
  return ()=>c.abort();
 },[ready,deleting,membership.ready,membership.revision,nav,online,profileRetry]);
 useEffect(()=>{if(!ready)return;const timer=setTimeout(()=>{void BonusRound.preload().catch(()=>{});},1200);return()=>clearTimeout(timer);},[ready]);
 const {stars,completed:finishedChapters}=useMemo(()=>collectionStats(progress),[progress]),albumFill=useMemo(()=>completedWorldCount(progress)/EXPEDITIONS.length*100,[progress]);
 // A board, a match or a sprint on screen: the phone card waits, and a widget tap never closes it.
 const onBoard=!!(solo||seasonPlay||mystery||daily||sprint||extra||bonus||playing);
 errorScreen(!ready?'acilis':bonus?'bonus':sprint?'hizli-tur':extra?'ek-bolum':solo?solo.tutorial?'ogretici':solo.campaign?'bolum':livingStory(solo.journey)?'hikaye':'serbest':seasonPlay?'mevsim':mystery?'gizli':daily?'gunluk-tahta':playing?'arena-mac':settings?'ayarlar':HOME_SCREENS[nav]);
 usePhoneToday(progress,ready,onBoard);
 useGameCenterRecords(progress,ready&&!deleting&&!TRIAL_LANGUAGE,onBoard,account.profile?.id);
 useEffect(()=>{const root=document.documentElement;if(onBoard)root.dataset['playing']='true';else delete root.dataset['playing'];return ()=>{delete root.dataset['playing'];};},[onBoard]);
 const selectArena=(next:ArenaTab)=>{cancelOnlineProfile();setArenaTab(next);setError('');history.replaceState(null,'',gameRouteUrl(location.href,'arena',next));const route=gameRoute(location.search);setInvites(route.invites);window.scrollTo({top:0});};
 const selectNav=(requested:Nav)=>{const next=allowedNav(requested);cancelOnlineProfile();if(next==='profil')setProfileVisit(v=>v+1);setProfileOpen(false);cancelDailyLaunch();setBrowseReturn(undefined);setNav(next);setError('');setPlaying(false);if(next!=='arena')setInvites({challenge:'',friend:''});history.replaceState(null,'',gameRouteUrl(location.href,next,arenaTab));window.scrollTo({top:0});window.dispatchEvent(new Event('kt-sync-now'));};
 useEffect(()=>{const restore=()=>{cancelOnlineProfile();setAuthReturn(safeReturnTo(location.pathname+location.search));setArenaEntry(v=>v+1);const route=gameRoute(location.search);cancelDailyLaunch();setNav(allowedNav(route.nav));setArenaTab(route.section);setInvites(route.invites);setAlbumsOpen(false);setSeason(null);setMapWorld(null);setTheme(null);setRewardsOpen(!!route.chest);if(route.chest){history.replaceState(null,'',gameRouteUrl(location.href,'kesfet'));}setSolo(null);setSeasonPlay(null);setBonus(null);setMystery(null);setDaily(null);setSprint(false);setExtra(null);setPlaying(false);};window.addEventListener('popstate',restore);return ()=>window.removeEventListener('popstate',restore);},[]);
 const rememberJourneyView=(view:'stories'|'journey')=>{setJourneyView(view);try{localStorage.setItem('kt-journey-view-v1:'+(account.profile?.id||bootOwner.current||'device'),view);}catch{/* Navigation remains usable without storage. */}};
 useEffect(()=>{if(!ready)return;let view:'stories'|'journey'='journey';try{const saved=localStorage.getItem('kt-journey-view-v1:'+(account.profile?.id||bootOwner.current||'device'));if(saved==='stories'||saved==='journey')view=saved;}catch{}setJourneyView(view);try{setLastStoryId(localStorage.getItem('kt-last-story-v1:'+(account.profile?.id||bootOwner.current||'device'))??undefined);}catch{}},[ready,account.profile?.id]);
 const playSolo=(config:SoloConfig)=>{cancelOnlineProfile();if(livingStory(config.journey)){rememberJourneyView('stories');setLastStoryId(config.journey);try{localStorage.setItem('kt-last-story-v1:'+(account.profile?.id||bootOwner.current||'device'),config.journey!);}catch{}}else if(config.campaign)rememberJourneyView('journey');setBrowseReturn(undefined);if(theme&&!config.campaign)themeReturn.current=theme.id;setTheme(null);setMystery(null);setSolo({...config,run:Date.now()});setDaily(null);window.scrollTo({top:0});};
 const openBonus=(worldId:string,next:SoloConfig|null)=>{if(!discoveryState(progress).find(s=>s.expedition.id===worldId)?.complete)return;setSolo(null);setBonus({worldId,next,owner:playOwner});window.scrollTo({top:0});};
 const openSolo=(config:SoloConfig)=>{if(liveAccountOwner.current!==account.profile?.id)return;if(config.bonusWorld){const world=EXPEDITIONS.find(w=>w.id===config.bonusWorld);if(!world)return;const next=nextJourneyAfter(progress,expeditionBonusId(world));openBonus(world.id,next?{themeId:next.themeId,level:0,journey:next.id,campaign:true}:null);return;}if(config.campaign&&config.journey&&worldNeedsWelcome(progress,config.journey)){const world=expeditionForChapter(config.journey);if(world){config={...config,arrivalWorld:world.title};setProgress(p=>({...p,welcomedWorlds:[...new Set([...(p.welcomedWorlds??[]),world.id])]}));}}playSolo(config);};
 const back=()=>{setBonus(null);if(themeReturn.current){setTheme(THEMES.find(t=>t.id===themeReturn.current)??null);themeReturn.current=null;}if(extra){setBrowseReturn(extraOrigin.current);if(albumsOpen&&extraOrigin.current?.source!=='album')setAlbumReturn(true);}setExtra(null);setSolo(null);setSeasonPlay(null);setDaily(null);setMystery(null);window.scrollTo({top:0});window.dispatchEvent(new Event('kt-sync-now'));if(daily)window.dispatchEvent(new Event('kt-auth-updated'));};
 const openOnlineProfile=async()=>{
  if(onlineProfileRequest.current)return;
  if(!navigator.onLine){setOnlineEntryError('İnternet bağlantın yok.');return;}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);onlineProfileRequest.current=controller;
  try{
   const next=await getApi<Account>('',controller.signal);
   if(onlineProfileRequest.current!==controller||controller.signal.aborted)return;
   if(next.profile?.id!==account.profile?.id){setProfileRetry(n=>n+1);return;}
   setOnlineEntryError('');setProfileError('');openAuth();
  }catch{if(onlineProfileRequest.current===controller)setOnlineEntryError('Oyun sunucusuna şu an ulaşılamıyor.');}
  finally{clearTimeout(timer);if(onlineProfileRequest.current===controller)onlineProfileRequest.current=null;}
 };
 const startDaily=async()=>{
  if(dailyLaunch.current)return;
  let owner=account.profile?.id;
  const launch={owner,controller:new AbortController(),retired:false};dailyLaunch.current=launch;
  const epoch=++profileEpoch.current;
  const isCurrent=()=>dailyLaunch.current===launch&&!launch.retired&&liveAccountOwner.current===owner;
  setBusy(true);setError('');let timer:ReturnType<typeof setTimeout>|undefined,onAbort=()=>{};
  const deadline=new Promise<never>((_yes,no)=>{onAbort=()=>no(new Error('Günlük bulmaca zamanında hazırlanamadı. Yeniden deneyebilirsin.'));launch.controller.signal.addEventListener('abort',onAbort,{once:true});timer=setTimeout(()=>launch.controller.abort(),DAILY_REQUEST_TIMEOUT);});
  try{
   if(!navigator.onLine)throw new Error('İnternet bağlantın yok.');
   if(!owner){
    let createdGuest=false;const ensure=async()=>{
     let next=await getApi<Account>('',launch.controller.signal);
     if(next.needsVerification||next.needsUsername)throw new Error('Hesap bilgilerini oyuncu profilinden tamamla.');
     if(!next.authenticated){
      await gameCenterSettled();// the launch-time Game Center link may already be issuing this device's session
      next=await getApi<Account>('',launch.controller.signal);if(next.authenticated)return next;
      createdGuest=true;const response=await appFetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({}),signal:launch.controller.signal});
      if(!response.ok)throw new Error('Oyun sunucusuna şu an ulaşılamıyor. Yeniden dene.');
      next=await getApi<Account>('',launch.controller.signal);
     }
     return next;
    };
    const next=await Promise.race([ensure(),deadline]);
    if(!isCurrent()||launch.controller.signal.aborted)return;
    if(!next.authenticated||!next.profile?.id)throw new Error('Misafir oturumu açılamadı. Yeniden dene.');
    // Preserve the device's progress before changing the cloud owner.
    const ownStored=await progressBackup().open(next.profile.id,()=>isCurrent()&&!launch.controller.signal.aborted&&!tearingDown.current&&epoch===profileEpoch.current);
    // A completed owner activation is committed even when navigation canceled the launch.
    if(tearingDown.current||epoch!==profileEpoch.current)return;
    const adopted=!bootOwner.current||bootOwner.current===next.profile.id?mergeProgress(ownStored,latestProgress.current):ownStored;
    if(createdGuest)writeStoredProgress(localStorage,next.profile.id,adopted);setProgress(adopted);
    owner=next.profile.id;launch.owner=owner;liveAccountOwner.current=owner;selectOwner(owner,!bootOwner.current);
    profileEpoch.current++;setAccount(next);setProfileError('');
   }
   if(!isCurrent()||launch.controller.signal.aborted)return;
   const pending=readDailyPending(()=>sessionStorage,owner);
   const d=await Promise.race([pending?requestDaily(pending.id,owner,null,launch.controller.signal):api<DailyView>('daily',{expectedOwnerId:owner},launch.controller.signal),deadline]);
   if(!isCurrent()||launch.controller.signal.aborted)return;
   if(!d||typeof d.id!=='string'||typeof d.day!=='string'||!d.board||!Array.isArray(d.strokes)||!Number.isFinite(d.serverNow)||!Number.isFinite(d.starts)||!Number.isFinite(d.duration)||!(d.finished===null||typeof d.finished==='number'&&Number.isFinite(d.finished)))throw new Error('Günlük kaydı doğrulanamadı. Yeniden deneyebilirsin.');
   if(pending&&(pending.id!==d.id||pending.day!==d.day||pending.signature!==dailyBoardSignature(d.board)))throw new Error('Bekleyen günlük işlemi bu kayıtla eşleşmedi. Yeni oyun başlatılmadı.');
   setDaily(d);const spec=dailySpec(d.day);setSolo({themeId:spec.themeId,level:spec.level,run:Date.now()});window.scrollTo({top:0});
  }catch(e){if(isCurrent())setError(e instanceof Error?e.message:'Günlük bulmaca hazırlanamadı.');}
  finally{clearTimeout(timer);launch.controller.signal.removeEventListener('abort',onAbort);if(dailyLaunch.current===launch){dailyLaunch.current=null;setBusy(false);}}
 };
 const classic=()=>{let level=0;try{level=validateSave(JSON.parse(localStorage.getItem(SAVE_KEY)??'null'))?.round??0;}catch{}openSolo({themeId:'hababam',level,classic:true});};
 const goHome=()=>{setSprint(false);back();themeReturn.current=null;setTheme(null);setAlbumsOpen(false);setMapWorld(null);rememberJourneyView('journey');selectNav('kesfet');};
 const openChallenge=()=>{selectNav('arena');selectArena('challenge');};
 const openMystery=(id:string)=>{setBrowseReturn(undefined);setMystery(id);setTheme(null);window.scrollTo({top:0});};
 const returnToMap=(worldId?:string)=>{setBrowseReturn(undefined);back();setMapWorld(worldId??'');};
 useEffect(()=>{if(albumReturn&&!extra&&albumsOpen){document.getElementById('kesif-damgalari')?.scrollIntoView({block:'start'});setAlbumReturn(false);}},[albumReturn,extra,albumsOpen]);
 const openExtra=(chapter:PublishedChapter,practice=false,pair?:ReleasePair,origin?:ChapterBrowseReturn)=>{if(!extra){extraOrigin.current=origin;setBrowseReturn(undefined);}if(theme)themeReturn.current=theme.id;else if(!extra)themeReturn.current=null;setExtraPractice(practice);setExtraPair(pair);setExtra(chapter);setTheme(null);window.scrollTo({top:0});};
 const accountNotice=<ProgressAccountNotice inGame={!!(bonus||sprint||extra||solo||seasonPlay||mystery||playing)} status={syncStatus} onRefresh={()=>location.reload()} onRetry={()=>window.dispatchEvent(new Event('kt-sync-now'))}/>;
 const saveWarning=<div className="game-notices">{accountNotice}{(storageError||syncStatus==='storage-error')?<p className="save-warning" role="status">Bu cihazda kayıt yapılamıyor. İlerlemeni korumak için bağlantını ve hesap kaydını kontrol et.</p>:null}</div>;
 const settingsServices:SettingsServices={
  progress,onChange:patch=>setProgress(current=>({...current,...patch})),
  comfort,onComfort:changeComfort,support:<SupportReport/>,privacy:<>
  <PrivacyInfo analytics={progress.analytics} onAnalytics={analytics=>setProgress(current=>({...current,analytics}))}/>{authenticated&&<Button kind="secondary" onClick={()=>setBlockedList(v=>!v)} aria-expanded={blockedList}>Engellenen oyuncular</Button>}{blockedList&&<BlockedPlayers/>}
   <DeleteAccount owner={account.profile?.id} kind={account.kind} counts={{chapters:collectionStats(progress).completed,stars,albums:completedWorldCount(progress)}} onBusy={beginTeardown} onErased={()=>{goHome();selectOwner('');setProgress(emptyProgress());}}/>
 </>};
 let screen:ReactNode;
 const wrap=' '+(progress.contrast?'contrast-mode':'');

 if(bonus&&ready&&bonus.owner===playOwner)screen=<div id="kelime-oyunu" className={'game-app journey-session'+wrap} data-palette={progress.palette} data-board-color={progress.boardColor??'white'}><GameScene scene={sceneForRoute(bonus.worldId,expeditionTheme(EXPEDITIONS.find(w=>w.id===bonus.worldId)!))}/><Platform consent={progress.analytics} playing/>{saveWarning}<BonusRound onHome={goHome} key={boardOwner+':'+bonus.worldId} worldId={bonus.worldId} progress={progress} onProgress={storePlay} onBack={back} onContinue={()=>{const next=bonus.next;setBonus(null);if(next)openSolo(next);else back();}}/></div>;
 else if(sprint&&ready)screen=<div id="kelime-oyunu" className={'game-app bg-violet-50'+wrap} data-palette={progress.palette} data-board-color={progress.boardColor??'white'}><Platform consent={progress.analytics} playing/>{saveWarning}<Sprint key={boardOwner} owner={account.profile?.id} progress={progress} onProgress={setProgress} onBack={()=>setSprint(false)} onHome={goHome}/></div>;
 else if(extra&&ready)screen=<div id="kelime-oyunu" className={'game-app'+wrap} data-palette={progress.palette} data-board-color={progress.boardColor??'white'}><Platform consent={progress.analytics} playing/>{saveWarning}<PublishedPlay key={extra.id} initialPractice={extraPractice} pair={extraPair} onRelated={(chapter,pair)=>openExtra(chapter,false,pair)} chapter={extra} userId={account.profile?.id} progress={progress} onProgress={setProgress} onBack={back}/></div>;
 else if(solo&&ready)screen=<div id="kelime-oyunu" className={'game-app'+(solo.campaign||livingStory(solo.journey)?' journey-session':'')+(livingStory(solo.journey)?' story-session':'')+wrap} data-palette={progress.palette} data-board-color={progress.boardColor??'white'}><Platform consent={progress.analytics} playing/>{saveWarning}<Solo definitionOwnerId={playOwner} onHome={goHome} key={`${daily?account.profile?.id??'device':boardOwner}.${solo.run}.${solo.themeId}.${solo.level}.${daily?.id??''}`} config={solo} ownerId={account.profile?.id} progress={progress} onProgress={storePlay} onBack={solo.campaign||isRiddleChapter(solo.journey)||livingStory(solo.journey)?back:solo.journey?returnToMap:back} onMap={solo.campaign||isRiddleChapter(solo.journey)||livingStory(solo.journey)?back:returnToMap} onNext={openSolo} onBonus={openBonus} daily={daily??undefined} dailyNamed={!!account.profile?.nickname} onDailyNamed={(nickname,ownerId)=>setAccount(current=>current.profile?.id===ownerId?{...current,profile:{...current.profile,nickname}}:current)}/></div>;
 else if(seasonPlay&&ready)screen=<div id="kelime-oyunu" className={'game-app journey-session'+wrap} data-palette={progress.palette} data-board-color={progress.boardColor??'white'}><Platform consent={progress.analytics} playing/>{saveWarning}<SeasonPlay key={boardOwner+':'+seasonPlay.event.id+':'+seasonPlay.window+':'+seasonPlay.run} event={seasonPlay.event} window={seasonPlay.window} again={seasonPlay.again} ownerId={account.profile?.id} progress={progress} onProgress={storePlay} onHome={()=>{setSeason(null);goHome();}} onAgain={()=>setSeasonPlay({...seasonPlay,again:true,run:Date.now()})} onBack={()=>{const {event,window:n,again}=seasonPlay,done=!again&&seasonState(event,progress.seasons).windows[n-1]!.state==='found';setSeason({event,...(done?{fresh:n}:{})});back();}}/></div>;
 else if(mystery&&ready)screen=<div id="kelime-oyunu" className={'game-app'+wrap} data-palette={progress.palette} data-board-color={progress.boardColor??'white'}><Platform consent={progress.analytics} playing/>{saveWarning}<Mystery key={boardOwner+':'+mystery} id={mystery} progress={progress} onProgress={setProgress} onBack={back} onNext={openMystery}/></div>;
 else screen=<div id="kelime-oyunu" className={'app-shell native-shell native-'+nav+(!playing?' native-scene':'')+(!playing&&(nav==='arsiv'||nav==='gunluk'||nav==='arena'&&arenaTab!=='live')?' scene-subpage':'')+(playing?' arena-session':'')+(settings?' settings-open':'')+wrap} data-palette={progress.palette} data-board-color={progress.boardColor??'white'} data-ready={ready}>
  {!ready&&<div className="game-boot" role="status" aria-label="Oyun hazırlanıyor"><BrandMark size={64}/><b>Kelime Teneffüsü</b></div>}
  <Platform consent={progress.analytics} playing={playing} installTarget={installTarget}/>
  {!playing&&(nav==='arsiv'||nav==='gunluk'||nav==='arena'&&arenaTab!=='live')&&<div className="subpage-scenery" aria-hidden="true"><SceneArt theme={nav==='arena'?'futbol':progress.last?.themeId??'uzay'} journeyId={nav==='arena'?undefined:progress.last?.journey} eager/><div/></div>}
  <div className="main-area" inert={!ready}>{!playing&&<header className="native-topbar">
   {nav==='kesfet'?<button className="berrak-profile" style={{'--album-fill':`${albumFill}%`} as React.CSSProperties} onClick={()=>{selectNav('profil');setProfileOpen(true);}} aria-label="Oyuncu profilini aç"><span>{progress.trailBadge&&wordTrail(progress).earned.some(t=>t.id===progress.trailBadge)?<TrailBadge id={progress.trailBadge}/>:<Bird pose="wave"/>}</span></button>:<button className="berrak-round" onClick={()=>selectNav('kesfet')} aria-label="Yolculuğa dön"><ArrowLeft size={22}/></button>}
   <button className="berrak-stars" data-star-total={stars} onClick={()=>setRewardsInfo(true)} aria-label={`${stars} yıldız. Başarı bilgisi`} aria-haspopup="dialog"><Star size={21} fill="currentColor" aria-hidden="true"/>{stars}</button>
   <button className="berrak-round settings-trigger" onClick={()=>setSettings(true)} aria-label="Ayarları aç"><Settings size={23}/></button>
  </header>}
  <main className={'main-content'+(playing?' arena-is-playing':'')} id="game-main"><div className="game-notices">{accountNotice}{(storageError||syncStatus==='storage-error')&&<div className="error-box" role="status">Bu tarayıcıda kayıt alanı kullanılamıyor. İlerlemeni korumak için hesabınla giriş yapabilirsin.</div>}{error&&nav!=='gunluk'&&<p className="error-box flex items-center justify-between gap-2 rounded-xl bg-white p-2 text-slate-900" role="alert"><span>{error}</span><button className="text-button" aria-label="Bildirimi kapat" onClick={()=>setError('')}>Kapat</button></p>}{membership.user&&!membership.user.emailVerified&&<div className="flex items-center justify-between gap-2 rounded-xl bg-white p-2 text-slate-900"><span>Kalıcı hesabın için e-posta adresini doğrula.</span><button className="text-button" onClick={()=>openAuth('verify')}>Doğrulamaya devam et</button></div>}</div>
   {(nav==='kesfet'||nav==='arsiv')&&<Explore onSeason={event=>setSeason({event})} onRewards={()=>setRewardsOpen(true)} onAlbums={()=>setAlbumsOpen(true)} onDetails={()=>setMapWorld('')} libraryPanel={theme?null:libraryPanel} onLibraryPanel={setLibraryPanel} lastStoryId={lastStoryId} journeyView={journeyView} onJourneyView={rememberJourneyView} library={nav==='arsiv'} userId={account.profile?.id} releases={releases} releaseCounts={releaseCounts} onSprint={()=>{setBrowseReturn(undefined);setSprint(true);}} progress={progress} setTheme={setTheme} openSolo={openSolo} setNav={selectNav} classic={classic} onMystery={openMystery} onChallenge={openChallenge} onExtra={openExtra} browseReturn={browseReturn}/>}
   {nav==='arena'&&<>{!playing&&(!online||!!onlineEntryError)?<Window title={arenaTab==='challenge'?'Meydan okuma':arenaTab==='friends'?'Arkadaşlarım':'Arena'} surface="arena" className="travel-window" onClose={()=>arenaTab==='live'?selectNav('kesfet'):selectArena('live')}><BirdState pose={online?'sad':'sleep'} title={online?'Arena’ya ulaşamadım':'İnternet gitmiş'} action={<Button kind="play" onClick={()=>selectNav('kesfet')}>Yolculuğa devam et</Button>}>{online?'Sunucu şu an yanıt vermiyor. Birazdan yeniden deneriz.':'Arena için bağlantı gerekiyor. Yolculuğun internetsiz de sürer.'}</BirdState><Button kind="secondary" onClick={()=>{setOnlineEntryError('');setProfileError('');setProfileRetry(n=>n+1);}}><RefreshCw size={19} aria-hidden="true"/>Tekrar dene</Button></Window>:<>{arenaTab==='live'&&<Arena key={(account.profile?.id??'guest')+':'+arenaEntry} ownerId={account.profile?.id} authenticated={authenticated&&!!account.profile?.nickname} onLogin={()=>void openOnlineProfile()} progress={progress} onProgress={setProgress} onHome={()=>selectNav('kesfet')} practice={()=>openSolo({themeId:'uzay',level:0,journey:'uzay-1',practice:true})} onPlaying={setPlaying} onChallenge={()=>selectArena('challenge')} onFriends={()=>selectArena('friends')}/>} {arenaTab==='challenge'&&<Challenges onHome={goHome} onClose={()=>selectArena('live')} key={(account.profile?.id??'guest')+':'+arenaEntry} authenticated={authenticated&&!!account.profile?.nickname} onLogin={()=>void openOnlineProfile()} progress={progress} onProgress={setProgress} inviteCode={invites.challenge} onPlaying={setPlaying}/>} {arenaTab==='friends'&&<Friends key={(account.profile?.id??'device')+':'+arenaEntry} authenticated={authenticated&&!!account.profile?.nickname} onLogin={()=>void openOnlineProfile()} invitation={invites.friend} onDuel={()=>selectArena('live')} onChallenge={()=>selectArena('challenge')} onClose={()=>selectArena('live')}/>}</>}</>}
   {DAILY_PUZZLE_ENABLED&&nav==='gunluk'&&<DailyPage authenticated={authenticated} onLogin={()=>openAuth()} progress={progress} onProgress={setProgress} busy={busy} error={error} start={()=>void startDaily()}/>}
   {nav==='profil'&&<ProfilePage onHome={()=>selectNav('kesfet')} onArena={()=>selectNav('arena')} serviceError={profileError} onServiceRetry={()=>{setProfileError('');setProfileRetry(n=>n+1);}} key={profileVisit} openProfile={profileOpen} onPlay={openSolo} account={account} releases={releases} onExtra={openExtra} setAccount={setAccount} onLogin={()=>openAuth('register')} onLogout={async()=>{const owner=account.profile?.id??bootOwner.current;beginTeardown(true);try{await signOutMember();await forgetEverywhere(owner);const anonymous=await progressBackup().open('');selectOwner('');if(account.kind==='native'||account.nativeSession){location.assign('/signout-with-chatgpt?return_to=%2F');return;}setAccount({authenticated:false});setProgress(anonymous);selectNav('kesfet');beginTeardown(false);}catch{setStorageError(true);beginTeardown(false);setProfileRetry(n=>n+1);}}} progress={progress} onProgress={setProgress} syncStatus={syncStatus} onMap={returnToMap} onSettings={()=>setSettings(true)} browseReturn={browseReturn}/>}
  </main></div>

  {mapWorld!==null&&<ChapterPicker progress={progress} worldId={mapWorld||undefined} onAlbums={()=>{setMapWorld(null);setAlbumsOpen(true);}} onPlay={openSolo} onClose={()=>setMapWorld(null)}/>}
  {ready&&LANGUAGE_CHOICE&&!TRIAL_LANGUAGE&&<LanguageOffer fresh={nav==='kesfet'&&!onBoard&&!settings&&!rewardsOpen&&!albumsOpen&&!rewardsInfo&&!profileOpen&&!help&&!theme&&!authMode&&mapWorld===null&&!progress.guideDone&&!progress.days.length&&!Object.keys(progress.saves).length}/>}
  {ready&&<LetterOffer progress={progress} completed={finishedChapters} home={nav==='kesfet'&&!onBoard&&!settings&&!rewardsOpen&&!albumsOpen&&!rewardsInfo&&!profileOpen&&!help&&!theme&&!authMode&&mapWorld===null}/>}
  {/* Windows mounted together open in this order: the one the player asked for is on top of the albums. */}
  {albumsOpen&&<Modal title="Albümlerim" className="game-library-sheet" onClose={()=>setAlbumsOpen(false)}><JourneyAlbums onSeason={event=>setSeason({event})} progress={progress} account={account} releases={releases} onExtra={openExtra} onPlay={openSolo} browseReturn={browseReturn} onMap={id=>{setAlbumsOpen(false);returnToMap(id);}}/></Modal>}
  {season&&<SeasonCalendar event={season.event} seasons={progress.seasons} {...(season.fresh?{fresh:season.fresh}:{})} onClose={()=>setSeason(null)} onPlay={(window,again)=>setSeasonPlay({event:season.event,window,again,run:Date.now()})}/>}
  {rewardsOpen&&<RewardCalendar progress={progress} onProgress={setProgress} onClose={()=>setRewardsOpen(false)}/>}
  {rewardsInfo&&<Window title="Yıldızların" compact className="stars-window" onClose={()=>setRewardsInfo(false)} footer={<><Button onClick={()=>setRewardsInfo(false)}>Anladım</Button><Button kind="text" onClick={()=>{setRewardsInfo(false);setAlbumsOpen(true);}}>Albümlerime bak</Button></>}>
   <div className="kt-gold-total"><Star fill="currentColor"/><b>{stars}</b></div>
   <RowGroup><Row icon={<Star/>} title="Bölüm yıldızları" note="İpucusuz 3, bir ipucuyla 2, daha fazlasıyla 1 yıldız"/><Row icon={<BookOpen/>} title="Albüm çıkartmaları" note="Bölümleri bitirdikçe dünyanın albümüne çıkartma gelir"/><Row icon={<Trophy/>} title="Madalyalar" note="Yolculuğun ilerledikçe kazan, pasaportunda topla"/></RowGroup>
  </Window>}
  {settings&&<div className="pointer-events-none fixed inset-0 [&>img]:size-full [&>img]:object-cover" aria-hidden="true"><SceneArt theme={nav==='arena'?'futbol':progress.last?.themeId??'uzay'} journeyId={nav==='arena'?undefined:progress.last?.journey} eager/></div>}
  {settings&&<SettingsWindow {...settingsServices} mode="home" initialPrivacy={privacy} installRef={setInstallTarget}
   onClose={()=>{setSettings(false);setPrivacy(false);}} onHome={goHome} onHelp={()=>setHelp(true)}/>}
  {theme&&<Modal title={theme.title} className="game-library-sheet" onClose={()=>setTheme(null)}><p className="muted">Serbest oyun · Zorluğunu seç</p><div className="free-level-list">{LEVEL_NAMES.map((name,l)=>{const saved=progress.saves[`${theme.id}.${l}`];return <button key={l} onClick={()=>openSolo({themeId:theme.id,level:l,practice:saved?.complete})}><span><b>{name}</b><small>{5+l} kelime · {l<2?'Rahat':l<4?'Dengeli':'Ustalık'}</small></span>{saved?.complete?<span aria-label={`${saved.stars} yıldız`}>{[0,1,2].map(i=><Star key={i} size={13} fill={saved.stars>i?'currentColor':'none'}/>)}</span>:<ArrowRight size={18}/>}</button>;})}</div></Modal>}
  {authMode&&<Modal className="text-start" title={authMode==='register'?'Oyuncu profilin':'Hoş geldin'} onClose={()=>setAuthMode(null)}><EntryPanel existingGuest={account.kind==='guest'&&!account.profile?.nickname} ownerId={account.profile?.id} initial={authMode} returnTo={authReturn} user={membership.user} available={membership.available} onDone={()=>location.assign(safeReturnTo(authReturn))}/></Modal>}
  {help&&<Help onClose={()=>setHelp(false)} {...(TRIAL_LANGUAGE?{}:{onPractice:()=>{setHelp(false);selectNav('kesfet');openSolo({themeId:'uzay',level:0,tutorial:true});}})}/>} {busy&&<span className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-white" role="status"><LoaderCircle size={18} className="spin"/>Günlük bulmaca hazırlanıyor…</span>}
 </div>;
 return <PlayPreferencesProvider value={{haptics:progress.haptics,settings:settingsServices,onHome:()=>goHome()}}>{screen}</PlayPreferencesProvider>;
}
