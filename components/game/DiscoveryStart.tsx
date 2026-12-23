'use client';
import {ArrowRight,Compass,Grid2X2,Gift,Star,Swords} from '@/components/ui/icons';
import type {nextDiscovery} from '@/lib/game/next-discovery';
import type {Progress} from '@/lib/game/progress';
import {journeyGoal} from '@/lib/game/achievement-view';
import {PieceTrail} from './AchievementLoop';
import {WorldArt} from './WorldArt';

export function DiscoveryStart({recommendation,progress,onPlay,onArena}:{
 recommendation:ReturnType<typeof nextDiscovery>;progress:Progress;onPlay:()=>void;onArena:()=>void;
}){
 const continuing=recommendation.mode==='continue',replay=recommendation.mode==='replay',goal=journeyGoal(progress,recommendation.config.journey);
 return <section className="overflow-hidden rounded-2xl bg-white text-slate-900" aria-labelledby="discovery-start-title">
  <div className="relative h-40 overflow-hidden [&>svg]:size-full" aria-hidden="true"><WorldArt themeId={recommendation.config.themeId}/><span className="absolute right-2 bottom-2 kt-icon"><Compass size={27}/></span></div>
  <div className="grid gap-3 p-4"><span className="block text-xs font-bold tracking-wide">{goal?`${goal.state.expedition.title} · ${goal.position+1}. bölüm`:continuing?'Kaldığın yerden':replay?'Kendi en iyinin peşinde':'Yeni bir bölüm'}</span>
   <h2 id="discovery-start-title">{goal&&!goal.earned?goal.piece:continuing?'Kaldığın yerden devam et.':'Bir sonraki başarın burada.'}</h2>
   <p className="flex items-center gap-3">{goal&&!goal.earned?<><Gift size={17}/>Bu bölümü tamamla, çıkartmayı albümüne ekle.</>:<><Star size={17}/>Kelimeleri bul, kendi en iyi sonucunu geliştir.</>}</p>
   <div className="flex flex-wrap items-center justify-between gap-2"><span id="discovery-start-detail"><small>{continuing?'DEVAM EDEN KEŞFİN':'OYNAYACAĞIN BÖLÜM'}</small><b>{recommendation.title}</b><em>{recommendation.theme}{continuing?' · Devam eden bölüm':''}</em></span><button className="button primary" onClick={onPlay} aria-describedby="discovery-start-detail">{continuing?'Devam et':replay?'Tekrar oyna':'Bölüme başla'}<ArrowRight size={19}/></button></div>
   {goal&&<div className="quest-collection"><div><span>{goal.state.album.title}</span><b>{goal.state.pieces}/6 çıkartma</b></div><PieceTrail earned={goal.state.earned} current={goal.position}/><p>{goal.milestone.label}</p></div>}
   <small className="mt-2 block text-sm">{replay?'En iyi sonucun korunur.':goal?'İpuçlarıyla da çıkartmanı kazanırsın. Kendi temponda oyna.':'Süre baskısı yok. İstediğin zaman ara ver.'}</small>
  </div>
  <nav className="grid grid-cols-3 items-center gap-1 p-2" aria-label="Bölüm kısayolları"><a href="#kesif-haritasi"><Compass size={18}/>Harita</a><a href="#dunyalar"><Grid2X2 size={18}/>Dünyalar</a><button onClick={onArena}><Swords size={18}/>Arkadaşla oyna</button></nav>
 </section>;
}
