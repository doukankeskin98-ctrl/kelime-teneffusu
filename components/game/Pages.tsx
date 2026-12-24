'use client';
import {LOCALE} from '@/lib/i18n/language';
import {Button,Chip,ConfirmDialog,Group,Row,RowGroup,Window,Segmented} from '../ui/GameUI';
import {chatGptSignIn} from '@/lib/platform/runtime';
import {gameCenterBoundUser} from '@/lib/platform/game-center';
import {NetworkState} from './NetworkState';
import {arenaTitle,GAME_TERMS} from '@/lib/game/glossary';
import {discoveryState} from '@/lib/game/discovery';
import {LIVING_STORIES} from '@/lib/game/story-content';
import type {SceneKind} from '@/lib/game/scene';
import {medalStates} from '@/lib/game/medals';
import {readClaims} from '@/lib/game/medal-claims';
import {MedalArt,Medals} from './Medals';
import {PassportCard,StampPages} from './Passport';
import {Bird,ItemArt} from './GameArt';
import {WordNotebook} from './WordNotebook';
import {notebookPages,readSeenCards} from '@/lib/game/word-notebook';
import {SectionHeading} from './SectionHeading';
import {BonusLibrary} from './BonusLibrary';
import {WeeklyKeepsakes} from './WeeklyKeepsakes';
import {WordTrail} from './WordTrail';
import {wordTrail} from '@/lib/game/journey-flow';
import {MechanicGuide} from './MechanicGuide';
import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {Gift,Hand,ArrowRight,BookOpen,CalendarDays,Check,Clock,Compass,Flame,Lightbulb,LoaderCircle,Search,Settings,Sparkles,Star,Swords,Trophy,User} from '@/components/ui/icons';
import {ACTIVE_THEMES as THEMES,findTheme,type Theme} from '@/lib/game/catalog';
import {JOURNEYS,MYSTERIES} from '@/lib/game/content';
import {dailySpec,istanbulDay} from '@/lib/game/engine';
import {collectionStats,foundWordCount,streak,type Progress} from '@/lib/game/progress';
import type {SeasonEvent} from '@/lib/game/season';
import {Rankings,StoryCollection} from './OptionalGameScreens';
import {ProgressCloudStatus} from './ProgressCloudStatus';
import {api,Modal} from './common';
import {WorldArt} from './WorldArt';
import {SceneArt} from './SceneArt';
import {JourneyHome} from './JourneyHome';
import {RiddleShelf} from './RiddleShelf';
import {AlbumShelf} from './StickerAlbum';
import type {SoloConfig} from './Solo';
import {PublishedChapters} from './PublishedChapters';
import type {ReleaseSummary} from '@/lib/studio/releases';
import {DailyDiscoveries} from './DailyDiscoveries';
import {DAILY_PUZZLE_ENABLED,MYSTERY_ENABLED,TRIAL_LANGUAGE} from '@/lib/game/features';
import {rewardStatus} from '@/lib/game/reward-calendar';
import type {ProgressSaveStatus} from '@/lib/game/progress-sync';
import type {ChapterBrowseReturn,ChapterSelection} from '@/lib/studio/chapter-browse';
export type Account={authenticated:boolean;kind?:'guest'|'native'|'email';nativeSession?:boolean;needsUsername?:boolean;needsVerification?:boolean;username?:string;email?:string;profile?:{id:string;nickname:string};stats?:{played:number;wins:number;score:number};rating?:{value:number;played:number}};
export type LibraryPanel='riddles'|'themes'|'chapters'|'bonus'|'stories'|'other'|null;
/** One game as a painted door: its place, its object, its name and what waits inside. */
function GameDoor({scene,art,title,note,badge,wide,onClick}:{scene:SceneKind;art:ReactNode;title:string;note:string;badge?:string;wide?:boolean;onClick:()=>void}){
 return <button type="button" className="game-door" data-wide={wide||undefined} onClick={onClick}><SceneArt scene={scene} theme="uzay"/><span className="door-art" aria-hidden="true">{art}</span>{badge&&<em>{badge}</em>}<span className="door-copy"><b>{title}</b><small>{note}</small></span></button>;
}
export function Explore({onSeason,onRewards,onDetails,onAlbums,journeyView,onJourneyView,lastStoryId,libraryPanel=null,onLibraryPanel,library=false,releases,releaseCounts={},onSprint,userId,progress,setTheme,openSolo,setNav,classic,onMystery,onChallenge,onExtra,browseReturn}:{onSeason?:(event:SeasonEvent)=>void;onRewards:()=>void;onAlbums:()=>void;onDetails:()=>void;lastStoryId?:string;libraryPanel?:LibraryPanel;onLibraryPanel?:(panel:LibraryPanel)=>void;journeyView?:'stories'|'journey';onJourneyView?:(view:'stories'|'journey')=>void;library?:boolean;releases:ReleaseSummary[];releaseCounts?:Record<string,number>;onSprint:()=>void;userId?:string;progress:Progress;setTheme:(t:Theme)=>void;openSolo:(c:SoloConfig)=>void;setNav:(n:'kesfet'|'arsiv'|'arena'|'gunluk'|'profil')=>void;classic:()=>void;onMystery:(id:string)=>void;onChallenge:()=>void;onExtra:ChapterSelection;browseReturn?:ChapterBrowseReturn}){
 const [chapterCollection,setChapterCollection]=useState<'studio'|'releases'>(browseReturn?.collection??'releases');
 const [localPanel,setLocalPanel]=useState<LibraryPanel>(null),panel=onLibraryPanel?libraryPanel:localPanel,setPanel=onLibraryPanel??setLocalPanel;
 const [search,setSearch]=useState('');
 const visible=useMemo(()=>THEMES.filter(t=>(t.title+' '+t.subtitle).toLocaleLowerCase(LOCALE).includes(search.trim().toLocaleLowerCase(LOCALE))),[search]);
 const reward=rewardStatus(progress);
 const nextMystery=MYSTERIES.find(m=>!progress.saves['mystery:'+m.id]?.complete)??MYSTERIES[0]!;
 if(!library)return <JourneyHome onArena={()=>setNav('arena')} onAlbums={onAlbums} onDetails={onDetails} lastStoryId={lastStoryId} initialView={journeyView} onViewChange={onJourneyView} progress={progress} onPlay={openSolo} onExplore={()=>setNav('arsiv')} onDaily={()=>setNav('gunluk')} onRewards={onRewards} onSeason={onSeason}/>;
 // What waits inside each game, read from the saves: an unfinished run is always named first.
 const halfStory=LIVING_STORIES.find(s=>{const save=progress.saves['route:'+s.id];return save&&!save.complete&&save.strokes.length>0;});
 const storiesDone=LIVING_STORIES.filter(s=>progress.saves['route:'+s.id]?.complete).length;
 const bonusOpen=discoveryState(progress).filter(s=>s.complete),halfBonus=bonusOpen.find(s=>{const run=progress.bonuses?.[s.expedition.id];return run&&!run.finished&&run.elapsed>0;});
 const bonusLeft=bonusOpen.filter(s=>!progress.bonuses?.[s.expedition.id]?.finished).length;
 return <Window title="Oyunlar" className="travel-window games-window" onClose={()=>setNav('kesfet')}>
 <div className="game-doors">
  <GameDoor wide scene="stadium" art={<ItemArt item="trophy"/>} title="Arena" note="Canlı rakiple aynı tahta" onClick={()=>setNav('arena')}/>
  <GameDoor scene="paris" art={<Bird pose="fly"/>} title="Meydan oku" note="Arkadaşına bölüm yolla" onClick={onChallenge}/>
  <GameDoor scene="london" art={<ItemArt item="album"/>} title="Hikâyeler" note={halfStory?`Yarım kaldı: ${halfStory.title}`:storiesDone?`${storiesDone}/${LIVING_STORIES.length} hikâye bitti`:'Beş kısa hikâye'} onClick={()=>setPanel('stories')}/>
  <GameDoor scene="rio" art={<MedalArt art={3} struck/>} title="Hızlı tur" note="60 saniye, en çok kelime" onClick={onSprint}/>
  {MYSTERY_ENABLED?<GameDoor scene="jaipur" art={<ItemArt item="suitcase-open"/>} title="Gizli tema" note="Ortak konuyu bul" onClick={()=>onMystery(nextMystery.id)}/>
   :<GameDoor scene="jaipur" art={<ItemArt item="lantern"/>} title="Bonus turları" note={halfBonus?`Yarım kaldı: ${halfBonus.expedition.title}`:bonusLeft?`${bonusLeft} tur seni bekliyor`:'Bir kelime, 60 saniye'} onClick={()=>setPanel('bonus')}/>}
  <GameDoor scene="valley" art={<ItemArt item="blocks"/>} title="Serbest oyun" note="Konu ve zorluk seç" onClick={()=>setPanel('themes')}/>
  {DAILY_PUZZLE_ENABLED?<GameDoor scene="harbor" art={<ItemArt item="suitcase"/>} title="Günlük bulmaca" note={progress.days.includes(istanbulDay())?'Bugün tamamlandı':'Herkese aynı tahta'} onClick={()=>setNav('gunluk')}/>
   :<GameDoor scene="harbor" art={<ItemArt item={reward.ready?'suitcase-open':'suitcase'}/>} badge={reward.ready?'SANDIK':undefined} title="Yol sandığı" note={reward.stamps?`Bu ay ${reward.stamps} gün damga`:'Her gün bir damga'} onClick={onRewards}/>}
 </div>
 <div className="game-more">
  <Button kind="secondary" onClick={()=>setPanel('riddles')}>İpucu avı</Button>
  {/* Dated chapters are published in Turkish only. */!TRIAL_LANGUAGE&&<Button kind="secondary" onClick={()=>setPanel('chapters')}>Ek bölümler</Button>}
  <Button kind="secondary" onClick={()=>openSolo({themeId:'uzay',level:0,tutorial:true})}>Alıştırma</Button>
 </div>
 {MYSTERY_ENABLED&&<RowGroup><Row icon={<Flame/>} title="Bonus turları" onClick={()=>setPanel('bonus')}/></RowGroup>}

 {panel==='bonus'&&<Modal title="Bonus turları" className="game-library-sheet" onClose={()=>setPanel(null)}><BonusLibrary progress={progress} onPlay={openSolo}/></Modal>}
 {panel==='stories'&&<Modal title="Hikâyeler" className="game-library-sheet" onClose={()=>setPanel(null)}><StoryCollection progress={progress} onPlay={openSolo}/></Modal>}
 {panel==='riddles' &&<Modal title="İpucu avı" className="game-library-sheet" onClose={()=>setPanel(null)}><RiddleShelf progress={progress} onPlay={openSolo}/></Modal>}
 {panel==='themes'&&<Modal title="Serbest oyun" className="game-library-sheet" onClose={()=>setPanel(null)}><label className="search-box"><Search size={18}/><input aria-label="Tema ara" placeholder="Konu ara" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="free-theme-list"><Group>{visible.map(t=><Row key={t.id} icon={<WorldArt themeId={t.id} crop/>} title={t.title} end={<ArrowRight size={18}/>} onClick={()=>setTheme(t)}/>)}</Group></div>{visible.length===0&&<p className="muted">Bu isimde bir konu bulunamadı.</p>}</Modal>}
 {panel==='chapters'&&<Modal title="Ek bölümler" className="game-library-sheet" onClose={()=>setPanel(null)}><div className="chapter-source-switch kt-segments" role="group" aria-label="Bölüm arşivi"><button aria-pressed={chapterCollection==='releases'} onClick={()=>setChapterCollection('releases')}>Tarihli bölümler</button><button aria-pressed={chapterCollection==='studio'} onClick={()=>setChapterCollection('studio')}>Ek bölümler</button></div><PublishedChapters key={chapterCollection} userId={userId} collection={chapterCollection} initial={chapterCollection==='releases'?releases:[]} onPlay={onExtra} browseReturn={browseReturn}/></Modal>}
 </Window>;
}

export function DailyPage({progress,onProgress,busy,error,start}:{authenticated:boolean;onLogin:()=>void;progress:Progress;onProgress?:(p:Progress)=>void;busy:boolean;error:string;start:()=>void}){
 const [intro,setIntro]=useState(false);
 const begin=()=>{if(!progress.days.length&&!progress.mechanicGuides?.includes('daily'))setIntro(true);else start();};
 const today=istanbulDay(),theme=findTheme(dailySpec(today).themeId);
 const days=Array.from({length:7},(_,i)=>{const date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-6+i);return date.toISOString().slice(0,10);});
 return <section className="grid min-w-0 gap-4 page-enter"><SectionHeading title="Günlük bulmaca" detail="Herkes için aynı tahta. Her gün yeni kelimeler."/><div className="daily-studio-card overflow-hidden"><SceneArt theme={theme.id} className="aspect-[5/2] w-full object-cover"/><div className="daily-studio-copy grid justify-items-start gap-3 p-4"><span className="pill"><CalendarDays size={15}/>{new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',timeZone:'Europe/Istanbul'}).format(new Date())}</span><h2>{theme.title}</h2><p>Sekiz kelimeyi bul, süreni diğer oyuncularla karşılaştır.</p><div className="daily-rules flex flex-wrap gap-2 [&>span]:flex [&>span]:items-center [&>span]:gap-1"><span><Check size={16}/>Günde bir sıralama hakkı</span><span><Lightbulb size={16}/>İpucu +15 saniye</span></div><button className="button primary stage-play w-full" data-start-play={!progress.days.includes(today)||undefined} disabled={busy} onClick={begin}>{busy?<LoaderCircle size={18} className="spin"/>:<ArrowRight size={18}/>} {progress.days.includes(today)?'Bugünkü sonucum':'Başla'}</button><small className="my-2 block text-sm">Başlattığında süre çalışır. Ekranı kapatsan da devam eder.</small>{error&&<p className="error-box" role="alert">{error}</p>}</div></div>
 <div className="daily-week grid gap-3 p-4"><div className="flex items-center gap-3 [&_small]:block"><Flame size={24}/><span><b>{streak(progress.days,today)} günlük seri</b><small>Oynadığın günler burada işaretlenir.</small></span></div><div className="week-dots grid grid-cols-7 gap-1">{days.map(day=><span className={progress.days.includes(day)?'done':day===today?'today':''} key={day} title={day}>{progress.days.includes(day)?<Check size={17}/>:new Intl.DateTimeFormat('tr-TR',{weekday:'narrow'}).format(new Date(day+'T12:00:00Z'))}</span>)}</div></div><Rankings/>{intro&&<MechanicGuide kind="daily" onClose={()=>setIntro(false)} onStart={()=>{setIntro(false);onProgress?.({...progress,mechanicGuides:[...new Set([...(progress.mechanicGuides??[]),'daily' as const])]});start();}}/>}</section>;
}
const PASSPORT_TABS=[{id:'profile',label:'Pasaport'},{id:'achievements',label:'Madalyalar'},{id:'account',label:'Hesap'}] as const;
export function ProfilePage({onHome,onArena,serviceError='',onServiceRetry,openProfile=false,onPlay,account,releases,onExtra,setAccount,onLogin,onLogout,progress,onProgress,syncStatus='local',onMap,onSettings,browseReturn}:{serviceError?:string;onServiceRetry?:()=>void;openProfile?:boolean;onPlay?:(config:SoloConfig)=>void;account:Account;releases:ReleaseSummary[];onExtra:ChapterSelection;browseReturn?:ChapterBrowseReturn;onLogin:()=>void;onLogout:()=>Promise<void>;setAccount:(a:Account)=>void;progress:Progress;onProgress:(p:Progress)=>void;syncStatus?:ProgressSaveStatus;onMap:(worldId?:string)=>void;onSettings?:()=>void;onHome?:()=>void;onArena?:()=>void}){
 const [tab,setTab]=useState<'profile'|'achievements'|'account'>('profile');
 useEffect(()=>{setTab('profile');},[openProfile]);
 const stats=collectionStats(progress),[logoutError,setLogoutError]=useState('');
 // A guest profile has no way back: one tap must not take the whole journey with it.
 const [leaving,setLeaving]=useState(false),logout=async()=>{try{await onLogout();}catch{setLogoutError('Çıkış yapılamadı. Tekrar dene.');}};
 const words=useMemo(()=>foundWordCount(progress),[progress]);
 const [notebook,setNotebook]=useState(false);
 const cards=useMemo(()=>notebookPages(progress.saves).reduce((sum,page)=>sum+page.found,0),[progress.saves]),newCards=notebook?0:Math.max(0,cards-readSeenCards());
 const nickname=account.profile?.nickname||'Kelime avcısı';
 const states=useMemo(()=>discoveryState(progress),[progress]),done=states.filter(s=>s.complete).length,[allStamps,setAllStamps]=useState(false);
 const badge=progress.trailBadge&&wordTrail(progress).earned.some(t=>t.id===progress.trailBadge)?progress.trailBadge:undefined;
 const medals=tab==='profile'?medalStates(progress,readClaims()):[],shown=[...medals].sort((a,b)=>b.waiting-a.waiting||b.tier-a.tier).slice(0,3),waiting=medals.filter(m=>m.waiting>0).length;
 const firsts=[{name:'İlk bölüm',note:'İlk bölümünü tamamla.',earned:stats.completed>0,Icon:Star},{name:'Gezgin Ruh',note:'Üç farklı konuda bölüm tamamla.',earned:stats.worlds>=3,Icon:Compass},{name:'Bağlantı Ustası',note:'İki Gizli tema tamamla.',earned:MYSTERIES.filter(m=>progress.saves['mystery:'+m.id]?.complete).length>=2,Icon:Lightbulb},{name:'İlk Düello',note:'Bir Arena galibiyeti kazan.',earned:(account.stats?.wins??0)>0,Icon:Swords}].filter(b=>b.earned||MYSTERY_ENABLED||b.name!=='Bağlantı Ustası');
 return <Window className="travel-window profile-window" title="Pasaportun" onClose={()=>onHome?.()} footer={<ProgressCloudStatus status={syncStatus} onRetry={()=>window.dispatchEvent(new Event('kt-sync-now'))}/>}>
 <Segmented label="Pasaport bölümleri" items={PASSPORT_TABS} value={tab} onChange={setTab}/>
 {tab==='profile'&&<section role="tabpanel" id="collection-panel-profile" aria-labelledby="collection-tab-profile">
  <PassportCard name={nickname} username={account.username} badge={badge} completed={stats.completed} worlds={done} stars={stats.stars}/>
  <section className="travel-paper stamp-paper" aria-labelledby="stamps-title"><header><h3 id="stamps-title">Damgalarım</h3><span>{done} dünya</span></header>
   {done?<StampPages states={states} limit={allStamps?undefined:6}/>:<p className="stamp-empty">Bir dünyayı bitirince damgası buraya basılır.</p>}
   {done>6&&<Button kind="text" onClick={()=>setAllStamps(!allStamps)}>{allStamps?'Son damgalar':'Bütün damgalar'}</Button>}
  </section>
  <div className="medal-strip">{shown.map(({family,tier,waiting:ready})=><button key={family.id} type="button" aria-label={`${family.title} madalyası${ready?', toplanmayı bekliyor':''}`} onClick={()=>setTab('achievements')}><MedalArt art={family.art} struck={tier>0}/><b>{family.title}</b>{ready>0&&<em>Topla</em>}</button>)}</div>
  {waiting>3&&<p className="travel-line">{waiting} madalya toplanmayı bekliyor.</p>}
  <Group><Row icon={<Compass/>} title="Yolculuğum" note={`${stats.completed} bölüm bitirdin`} onClick={()=>onMap()}/><Row icon={<ItemArt item="defter"/>} title="Kelime defteri" note={`${words.toLocaleString(LOCALE)} kelime buldun`} end={newCards>0?<Chip>{newCards} yeni</Chip>:undefined} onClick={()=>setNotebook(true)}/></Group>
  {notebook&&<WordNotebook progress={progress} onClose={()=>setNotebook(false)}/>}
 </section>}
 {tab==='achievements'&&<section role="tabpanel" id="collection-panel-achievements" aria-labelledby="collection-tab-achievements">
  <Medals progress={progress}/><WeeklyKeepsakes progress={progress}/><WordTrail progress={progress} onSelect={id=>onProgress({...progress,trailBadge:id})}/>
  <section className="travel-paper firsts"><header><h3>İlkler</h3></header><div>{firsts.map(b=><div key={b.name} className={b.earned?'earned':''}><b.Icon aria-hidden="true"/><span><b>{b.name}</b><small>{b.note}</small></span>{b.earned&&<Check size={16} aria-label="Kazanıldı"/>}</div>)}</div></section>
 </section>}
 {tab==='account'&&<section role="tabpanel" id="collection-panel-account" aria-labelledby="collection-tab-account">
 {serviceError?<NetworkState onRetry={onServiceRetry??(()=>{})}/>:<RowGroup title="Arena"><Row icon={<Trophy/>} title={account.rating?`${arenaTitle(account.rating.value)} · ${account.rating.value} puan`:'Arena'} note={account.stats?`${account.stats.wins} galibiyet · ${account.stats.played} maç`:'Kelime yarışına katıl'} onClick={onArena}/></RowGroup>}
 <section className="settings-card account-settings"><h2><User size={22}/>Oyuncu profilin</h2>{account.profile?<Nickname current={account.profile.nickname} onChange={nickname=>setAccount({...account,profile:{...account.profile!,nickname}})}/>:<><p>Bir ad seçip arkadaşlarınla yarışabilirsin.</p><button className="button primary" onClick={onLogin}>Profil oluştur</button></>}{account.authenticated&&<div className="auth-account">{account.kind==='guest'&&account.profile&&gameCenterBoundUser()===account.profile.id?<><small>GAME CENTER İLE BAĞLI</small><p>Oyunu bu iPhone’da ya da yeni telefonunda açtığında ilerlemen kendiliğinden gelir. Bu cihazda başka biri oynayacaksa iPhone Ayarlar › Game Center’dan çıkış yapılmalı.</p></>:account.kind==='guest'?<><small>MİSAFİR PROFİLİ</small><p>Bu profil bu cihazda hatırlanır. Çıkış yaptığında tekrar açamazsın.</p>{chatGptSignIn()&&<button className="button secondary" onClick={onLogin}>Kalıcı hesabımla devam et</button>}</>:<><small>{account.kind==='email'?'E-POSTA ADRESİN':'CHATGPT İLE BAĞLI'}</small><p>{account.email}</p></>}{!(account.kind==='guest'&&account.profile&&gameCenterBoundUser()===account.profile.id)&&<button className="text-button" onClick={()=>account.kind==='guest'?setLeaving(true):void logout()}>Bu profilden çıkış yap</button>}{logoutError&&<p role="alert">{logoutError}</p>}</div>}
  {leaving&&<ConfirmDialog title="Profilden çıkılsın mı?" onClose={()=>setLeaving(false)} footer={<><Button kind="danger" onClick={()=>{setLeaving(false);void logout();}}>Çık ve sil</Button><Button kind="secondary" onClick={()=>setLeaving(false)}>Vazgeç</Button></>}>
   <div className="kt-erasure-copy"><h3>Profilden çıkılsın mı?</h3><p>Misafir profili bir daha açılamaz. Oynadığın her dilde bölümlerin, yıldızların ve çıkartmaların silinir.</p></div></ConfirmDialog>}</section>
 </section>}
 <Group><Row icon={<Settings size={21}/>} title="Ayarlar" end={<ArrowRight size={19}/>} onClick={onSettings}/></Group>

 </Window>;
}
function Nickname({current,onChange}:{current:string;onChange:(name:string)=>void}){const [name,setName]=useState(current),[busy,setBusy]=useState(false),[message,setMessage]=useState('');return <form className="grid min-w-0 gap-3" onSubmit={async e=>{e.preventDefault();setBusy(true);try{const p=await api<{nickname:string}>('rename',{name});onChange(p.nickname);setMessage('Yeni adın kaydedildi.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}}><label htmlFor="nickname">Oyunda görünen adın</label><div className="flex min-w-0 items-center gap-2 [&>input]:min-w-0 [&>input]:flex-1"><input id="nickname" maxLength={20} minLength={2} value={name} onChange={e=>setName(e.target.value)} autoComplete="nickname" required/><button className="button primary" type="submit" disabled={busy||name.trim().length<2}>{busy?'Kaydediliyor…':'Kaydet'}</button></div><p className="muted" role="status">{message||'Diğer oyuncular yalnızca oyuncu adını görür.'}</p></form>;}

export function JourneyAlbums({onSeason,progress,onMap,onPlay,account,releases,onExtra,browseReturn}:{onSeason?:(event:SeasonEvent)=>void}&Pick<Parameters<typeof ProfilePage>[0],'progress'|'onMap'|'onPlay'|'account'|'releases'|'onExtra'|'browseReturn'>){return <div className="journey-albums"><AlbumShelf progress={progress} onMap={onMap} onPlay={onPlay} onSeason={TRIAL_LANGUAGE?undefined:onSeason}/>{onPlay&&<StoryCollection progress={progress} onPlay={onPlay} album/>}{!TRIAL_LANGUAGE&&<section id="kesif-damgalari" className="mt-4 space-y-3" aria-label="Ek bölüm damgaların"><PublishedChapters userId={account.profile?.id} collection="releases" presentation="album" initial={releases} onPlay={onExtra} browseReturn={browseReturn}/></section>}</div>;}
