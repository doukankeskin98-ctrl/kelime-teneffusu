'use client';
import {BookOpen,Check,Compass,Flag,Gift,Star,Sparkles,Trophy} from '@/components/ui/icons';
import {journeyGoal,masteryCopy} from '@/lib/game/achievement-view';
import type {DiscoveryReward} from '@/lib/game/discovery';
import type {SavedLevel} from '@/lib/game/progress';
import {timeLabel} from '@/lib/game/engine';
import {CollectionScene} from './Discovery';

type Goal=ReturnType<typeof journeyGoal>;
export function PieceTrail({earned,current}:{earned:boolean[];current?:number}){
 return <ol className="flex list-none items-center justify-center gap-1 p-0" aria-label={`${earned.filter(Boolean).length} / ${earned.length} koleksiyon çıkartması`}>
  {earned.map((done,i)=><li key={i} className={done?'earned':i===current?'current':''} aria-label={`${i+1}. çıkartma: ${done?'koleksiyonunda':i===current?'bu bölümün hedefi':'henüz açılmadı'}`}><span>{done?<Check size={15}/>:i===5?<Gift size={15}/>:i+1}</span></li>)}
 </ol>;
}
export function JourneyObjective({goal,complete}:{goal:Goal;complete:boolean}){
 if(!goal)return null;
 return <div className="flex items-center gap-3"><span className="kt-icon" aria-hidden="true">{goal.earned?<Check size={18}/>:<Gift size={18}/>}</span><div><small>{goal.earned?'ALBÜMÜNDEKİ ÇIKARTMAN':complete?'KEŞFİNİN ÇIKARTMASI':'BU KEŞFİN ÖDÜLÜ'}</small><strong>{goal.piece}</strong></div><span className="font-bold tabular-nums">{goal.position+1}<small>/{goal.state.total}</small></span></div>;
}
/** Presentation only: the collection and unlocks come from existing validated saves. */
export function VictorySummary({goal,rewards,stars,hints,seconds,total,improved,best,tutorial=false,daily=false}:{
 goal:Goal;rewards:DiscoveryReward[];stars:number;hints:number;seconds:number;total:number;improved?:boolean;best?:SavedLevel;tutorial?:boolean;daily?:boolean;
}){
 const piece=goal?rewards.find(r=>r.id===`piece:${goal.state.expedition.id}:${goal.pieceIndex}`):undefined;
 const milestones=rewards.filter(r=>r.kind!=='piece'),mastery=masteryCopy(hints);
 return <div className="victory-summary">
  {goal?<div className={'victory-keepsake'+(piece?' is-new':'')}>
   <span className="flex items-center justify-center gap-1 text-xs font-bold tracking-wide"><Sparkles size={15}/>{piece?'YENİ ÇIKARTMAN SENİN':'KEŞFİN ALBÜMÜNDE'}</span>
   <h3>{goal.piece}</h3><p>{goal.state.album.title}</p>
   <div className="victory-scene relative mx-auto my-4 max-w-64 overflow-hidden rounded-2xl border-4 border-white"><CollectionScene state={goal.state}/><span className="absolute right-2 bottom-2 kt-icon" aria-label={piece?'Yeni koleksiyon çıkartması':'Kazanılmış koleksiyon çıkartması'}><Check size={25}/></span></div>
   <PieceTrail earned={goal.state.earned}/>
   <p className="my-2 block text-sm">{piece?`${goal.state.pieces}/6 çıkartma tamam. `:'Bu çıkartma daha önce kazanıldı.'}</p>
  </div>:<div className="victory-keepsake p-3 rounded-2xl text-center"><span className="victory-medal mx-auto mb-3 size-20 rounded-full bg-amber-200 text-amber-950" aria-hidden="true"><Trophy size={38}/></span><span className="flex items-center justify-center gap-1 text-xs font-bold tracking-wide">{tutorial?'İLK ADIM TAMAM':daily?'GÜNLÜK TAMAMLANDI':'BÖLÜM TAMAMLANDI'}</span><h3>{tutorial?'İlk bölüm tamam.':'Bütün kelimeleri buldun.'}</h3></div>}
  {milestones.length>0&&<ul className="my-3 grid list-none gap-2 p-0 [&>li]:flex [&>li]:items-center [&>li]:gap-2" aria-label="Yeni açılanlar">{milestones.map(r=><li key={r.id}><span aria-hidden="true">{r.kind==='world'?<Compass/>:r.kind==='album'?<BookOpen/>:<Gift/>}</span><div><small>{r.kind==='world'?'YENİ DÜNYA AÇILDI':r.kind==='album'?'KOLEKSİYON TAMAMLANDI':'BONUS KEŞİF AÇILDI'}</small><b>{r.title}</b></div><Check size={18}/></li>)}</ul>}
  {!tutorial&&<div className="victory-mastery my-3"><div className="victory-stars" aria-label={`Bu tur ${stars} / 3 yıldız`}>{[0,1,2].map(i=><Star key={i} aria-hidden="true" className={i<stars?'earned':''} fill={i<stars?'currentColor':'none'}/>)}</div><strong>{mastery.label}</strong></div>}
  {tutorial&&<p className="my-2 text-sm leading-relaxed">Kelimeleri yatay, dikey ve çapraz bulabilirsin. Yolculuğuna devam etmeye hazırsın.</p>}
  {!tutorial&&<div className="victory-stats grid-cols-3 rounded-xl p-2 [&_span]:block" aria-label="Bölüm özeti"><div><b>{total}</b><span>kelime</span></div><div><b>{timeLabel(seconds)}</b><span>{daily?'toplam süre':'süre'}</span></div><div><b>{hints}</b><span>ipucu</span></div></div>}
  {improved&&<p className="victory-record mx-auto rounded-xl bg-amber-100 p-2 text-amber-950"><Trophy size={18}/>Bu bölümde yeni kişisel en iyin!</p>}
  {!improved&&best?.complete&&!tutorial&&!daily&&<p className="my-2 block text-sm">En iyi sonucun korunuyor: <b>{best.stars} yıldız · {timeLabel(best.elapsed)}</b></p>}
  {!daily&&!tutorial&&<details className="star-rule"><summary>Yıldızlar nasıl kazanılıyor?</summary><p>{mastery.rule}{goal&&' Çıkartmanı kazanmak için yıldız şartı yok.'}</p></details>}
 </div>;
}
export function NextJourneyPreview({goal}:{goal:Goal}){
 if(!goal)return null;
 return <div className="kt-notice"><span aria-hidden="true"><Flag size={20}/></span><div><small>SIRADAKİ HEDEFİN</small><strong>{goal.chapter.title}</strong><p>{goal.earned?'En iyi sonucunu geliştir.':`Kazanılacak çıkartma: ${goal.piece}`}</p><p>{goal.milestone.label}</p></div></div>;
}
