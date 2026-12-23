'use client';
import {useState} from 'react';
import {ArrowRight,Archive,BookOpen,Check,Sparkles} from '@/components/ui/icons';
import type {ReleaseSummary} from '@/lib/studio/releases';
import {GAME_UPDATES} from '@/lib/game/updates';
import {findTheme} from '@/lib/game/catalog';
import {Modal} from './common';
import {WorldArt} from './WorldArt';
import {PublishedChapters} from './PublishedChapters';
import {useChapterCards} from './useChapterCards';
import {ChapterProgressBadge} from './ChapterProgressBadge';
import {ChapterAvailability} from './ChapterAvailability';
import {chapterCardCopy} from '@/lib/studio/card-progress';
import {releasePairs} from '@/lib/studio/release-stamps';
import {ReleaseStamp} from './ReleaseStamp';
import type {ChapterBrowseReturn,ChapterSelection} from '@/lib/studio/chapter-browse';

export function DailyDiscoveries({chapters,userId,onPlay,browseReturn}:{chapters:ReleaseSummary[];userId?:string;onPlay:ChapterSelection;browseReturn?:ChapterBrowseReturn}){
 const cards=useChapterCards(userId,chapters);
 const pair=releasePairs(chapters)[0];
 const [updates,setUpdates]=useState(false),[archive,setArchive]=useState(browseReturn?.source==='archive'&&browseReturn.ownerId===userId);
 const date=chapters[0]?.releaseDate,label=date?new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):'';
 return <><section className="grid min-w-0 gap-4" aria-labelledby="fresh-discoveries-title"><div className="flex flex-wrap items-center justify-between gap-2"><div><span className="eyebrow"><Sparkles size={14}/>{label?`${label.toLocaleUpperCase('tr-TR')} KEŞİFLERİ`:'KEŞİF DEFTERİ'}</span><h2 id="fresh-discoveries-title">Küçük bir mola.<br/><em>İki yeni ek bölüm.</em></h2><p>Kolay bir başlangıç, sonra biraz merak.<br/>Bu bölümler arşivinde hep kalır.</p></div><button className="text-button" onClick={()=>setUpdates(true)}><span className="kt-chip">v{GAME_UPDATES[0].version}</span><span>Neler değişti?</span><ArrowRight size={16}/></button></div>{chapters.length?<div className="grid gap-3">{chapters.map(chapter=>{const progress=cards.values[chapter.id],copy=chapterCardCopy(progress,cards.status,chapter.spec);return <button className={'grid grid-cols-[25%_1fr] overflow-hidden rounded-xl bg-violet-50 text-start '+(chapter.slot===1?'gentle':'curious')} key={chapter.id} disabled={cards.status==='offline'&&cards.available[chapter.id]===false} onClick={()=>onPlay(chapter,progress?.complete===true,pair)}><div className="relative [&>svg]:size-full"><WorldArt themeId={chapter.spec.themeId}/><span className="absolute top-2 left-2 kt-chip">0{chapter.slot}</span></div><div className="grid gap-2 p-3"><span className="flex flex-wrap items-center justify-between gap-2">{chapter.slot===1?'KOLAY BİR BAŞLANGIÇ':'BİR ADIM DAHA DERİNE'}<span>{findTheme(chapter.spec.themeId).title}</span></span><h3>{chapter.spec.title}</h3><p>{chapter.spec.words.length} kelime <span>·</span> {chapter.spec.size} × {chapter.spec.size} tahta <span>·</span> {chapter.spec.difficulty}</p><ChapterProgressBadge progress={progress} status={cards.status} spec={chapter.spec}/><ChapterAvailability ready={cards.available[chapter.id]} offline={cards.status==='offline'}/><span className="flex flex-wrap items-center justify-between gap-2">{cards.status==='offline'&&cards.available[chapter.id]===false?'Bağlantı bekleniyor':copy.action} <ArrowRight size={18}/></span></div></button>;})}</div>:<p className="my-3 text-center">Yeni ek bölümler hazırlanıyor. Aşağıdaki dünyalardan yolculuğuna devam edebilirsin.</p>}{pair&&<ReleaseStamp pair={pair} values={cards.values} status={cards.status}/>}{cards.status==='error'&&<p className="flex flex-wrap items-center gap-2" role="status">İlerleme durumu yenilenemedi.<button className="text-button" onClick={cards.retry}>Yeniden kontrol et</button></p>}<div className="flex flex-wrap items-center justify-between gap-2"><span><Check size={15}/>Süre baskısı yok. İlerlemen kaydedilir.</span><button className="text-button" onClick={()=>setArchive(true)}><Archive size={16}/>Bölüm arşivi</button></div></section>
 {updates&&<Modal title="Oyunda neler değişti?" onClose={()=>setUpdates(false)}><p>Gördüğün ekranlar ve oyun deneyimi için kısa değişiklik notları.</p><div className="grid gap-3">{GAME_UPDATES.map(release=><article key={release.version}><span className="flex flex-wrap items-center justify-between gap-2">{release.date} <b>v{release.version}</b></span><h3>{release.title}</h3><ul>{release.items.map(item=><li key={item.where}><BookOpen size={17}/><div><b>{item.where}</b><p>{item.detail}</p></div></li>)}</ul></article>)}</div><button className="button primary full" onClick={()=>setUpdates(false)}>Bölüme dön <ArrowRight size={17}/></button></Modal>}
 {archive&&<Modal title="Kalıcı bölüm arşivin" onClose={()=>setArchive(false)}><p>Yeni eklenen bütün bölümler burada. İndirdiğin tahtalar çevrimdışı da açılabilir.</p><PublishedChapters userId={userId} collection="releases" initial={chapters} browseReturn={browseReturn} onPlay={onPlay}/></Modal>}
 </>;
}
