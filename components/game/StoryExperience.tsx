'use client';
import {ArrowRight,BookOpen,Check,Clock,Sparkles,Star} from '@/components/ui/icons';
import {LIVING_STORIES,storyStage,type LivingStory} from '@/lib/game/story-content';
import {journeyBoard} from '@/lib/game/content';
import {timeLabel} from '@/lib/game/engine';
import type {Progress,SavedLevel} from '@/lib/game/progress';
import type {SoloConfig} from './Solo';
import {SceneArt} from './SceneArt';

type ShelfProps={progress:Progress;onPlay:(config:SoloConfig)=>void};
const playConfig=(story:LivingStory,progress:Progress):SoloConfig=>({themeId:story.themeId,level:0,journey:story.id,...(progress.saves['route:'+story.id]?.complete?{practice:true}:{})});
export function StoryCollection({progress,onPlay,album=false}:{album?:boolean}&ShelfProps){
 const completed=LIVING_STORIES.filter(s=>progress.saves['route:'+s.id]?.complete).length;
 return <section className={'story-collection'+(album?' story-album':'')} aria-label={album?'Canlandırdığın hikâyeler':'Beş küçük hikâye'}>
  <header className="story-collection-heading mb-3 gap-2"><div><span className="block text-xs font-bold tracking-wide">{album?'KELİMELERİNDEN HATIRALAR':'HER BİRİ BAŞKA BİR DÜNYA'}</span><h2>{album?'Hikâye parçaları':'Hikâyeler'}</h2></div><span><BookOpen size={16}/>{completed}/5</span></header>
  <div className="story-card-grid grid-cols-2">{LIVING_STORIES.filter(story=>!album||progress.saves['route:'+story.id]?.complete).map((story,i)=>{const saved=progress.saves['route:'+story.id],stage=storyStage(story,journeyBoard(story),saved?.strokes??[]),continuing=!!saved&&!saved.complete&&(saved.strokes.length>0||saved.elapsed>0||saved.hints>0);return <button className={'story-card overflow-hidden text-start'+(saved?.complete?' is-complete':'')} key={story.id} onClick={()=>onPlay(playConfig(story,progress))} aria-label={`${story.title} · ${saved?.complete?'Tekrar oyna':continuing?'Devam et':'Başla'}`}>
   <div className="story-card-art relative overflow-hidden"><SceneArt scene={story.scene}/><span className="story-card-number absolute top-2 left-2">{saved?.complete?<Check size={15}/>:String(i+1).padStart(2,'0')}</span>{saved?.complete&&<span className="story-card-stars absolute right-2 bottom-2" aria-label={`${saved.stars} yıldız`}>{[0,1,2].map(n=><Star key={n} size={11} fill={n<saved.stars?'currentColor':'none'}/>)}</span>}</div>
   <div className="story-card-copy relative grid gap-2 p-3"><h3>{story.title}</h3><p>{saved?.complete?story.keepsake:continuing?`${stage.index}/${story.steps.length} adım · Devam et`:album?'Kelimelerinle canlanacak':`${story.steps.length} kelime · Acele yok`}</p><ArrowRight size={17}/></div>
  </button>;})}</div>
 </section>;
}
export function StoryShelf({progress,onPlay,onJourney}:ShelfProps&{onJourney?:()=>void}){
 const allComplete=LIVING_STORIES.every(s=>progress.saves['route:'+s.id]?.complete);
 if(allComplete)return <div className="stories-finished"><div className="grid justify-items-center gap-3 rounded-2xl bg-amber-50 p-5 text-center text-slate-900"><Check size={28}/><h1 id="story-home-title">Tüm hikâyeler tamamlandı</h1><p>Hepsini canlandırdın. Yeni bölümler bölüm yolculuğunda seni bekliyor.</p>{onJourney&&<button className="button primary full" onClick={onJourney}>Bölüm yolculuğuna geç<ArrowRight size={19}/></button>}</div><StoryCollection progress={progress} onPlay={onPlay}/></div>;
 const story=LIVING_STORIES.find(s=>{const save=progress.saves['route:'+s.id];return save&&!save.complete&&(save.strokes.length>0||save.elapsed>0||save.hints>0);})??LIVING_STORIES.find(s=>!progress.saves['route:'+s.id]?.complete)??LIVING_STORIES[0]!;
 const saved=progress.saves['route:'+story.id],continuing=!!saved&&!saved.complete&&(saved.strokes.length>0||saved.elapsed>0||saved.hints>0),stage=storyStage(story,journeyBoard(story),saved?.strokes??[]);
 return <div className="story-home">
  <article className="overflow-hidden rounded-2xl bg-white text-slate-900"><div className="relative h-48 [&>img]:size-full [&>img]:object-cover"><SceneArt scene={story.scene} eager/><span className="absolute top-2 left-2 kt-chip"><Sparkles size={15}/>KELİMELERİNLE CANLANIR</span><div className="absolute right-3 bottom-3 max-w-1/2 rounded-xl bg-slate-950/80 p-2 text-white"><span>CANLANAN HİKÂYELER</span><p>Bir hikâyenin<br/>içine gir.</p></div></div>
   <div className="grid gap-3 p-4"><span className="block text-xs font-bold tracking-wide">{saved?.complete?'YENİDEN GÖRMEK GÜZEL':continuing?'HİKÂYEN SENİ BEKLİYOR':'İLK KELİMEYLE BAŞLAR'}</span><h1 id="story-home-title">{story.title}</h1><p>{story.tagline}</p><div className="flex items-center gap-2 text-sm"><span>{continuing?`${stage.index}/${story.steps.length} adım`:story.steps.length+' kelime'}</span><i/><span>Süre baskısı yok</span></div><button className="button primary full" onClick={()=>onPlay(playConfig(story,progress))}><span>{saved?.complete?'Tekrar oyna':continuing?'Devam et':'Oyna'}</span><ArrowRight size={21}/></button><small>{continuing?'Kaldığın yer ve kelimelerin burada.':'Kelimeleri bul, ipuçlarını çöz, sahneyi tamamla.'}</small></div>
  </article><StoryCollection progress={progress} onPlay={onPlay}/>
 </div>;
}
export function StoryHud({story,stage,hints,notice}:{story:LivingStory;stage:number;hints:number;notice?:string}){
 return <div className="story-hud"><div className="hidden"><SceneArt scene={story.scene}/></div><div className="min-w-0 px-3 py-1"><span className="block text-xs font-bold tracking-wide"><span>{stage===story.steps.length?'TAMAMLANDI':`ADIM ${stage+1} / ${story.steps.length}`}</span><span className="flex items-center gap-2 text-sm" title="İpuçları yıldız sayısını azaltır; süre etkilemez." aria-label={`${stage===story.steps.length?'':'Tamamlarsan '}${3-Math.min(2,hints)} yıldız`}><Star size={12} fill="currentColor"/>{3-Math.min(2,hints)}</span></span><p role="status">{notice||(stage?story.steps[stage-1]!.reveal:'İlk kelimeyi bul. Hikâyeyi sen başlat.')}</p><ol className="flex list-none items-center justify-center gap-1 p-0" aria-label={`${stage}/${story.steps.length} adım tamamlandı`}>{story.steps.map((step,i)=><li key={step.word} className={i<stage?'bg-amber-300 text-slate-900':''} aria-label={i<stage?step.word:`Adım ${i+1}`} aria-current={i===stage?'step':undefined}>{i<stage?<Check size={10}/>:i+1}</li>)}</ol></div></div>;
}
export function StoryResult({story,save,best}:{story:LivingStory;save:SavedLevel;best?:SavedLevel}){
 const improved=best?.complete&&(save.stars>best.stars||save.stars===best.stars&&save.elapsed<best.elapsed);
 return <div className="story-result"><div className="story-result-art relative mx-auto h-32 w-full max-w-sm overflow-hidden rounded-xl [&>span]:absolute [&>span]:bottom-1 [&>span]:left-2 [&>span]:flex [&>span]:items-center [&>span]:rounded-lg [&>span]:bg-slate-950/75 [&>span]:px-2 [&>span]:text-white"><SceneArt scene={story.scene}/><span><BookOpen size={15}/>{best?.complete?'TEKRAR TAMAMLANDI':'ALBÜMÜNE BİR HATIRA'}</span></div><span className="block text-xs font-bold tracking-wide">{story.keepsake}</span><h2>{story.title}</h2><p>{story.ending}</p><div className="story-result-stars" aria-label={`${save.stars} yıldız`}>{[0,1,2].map(i=><Star key={i} size={30} fill={i<save.stars?'currentColor':'none'}/>)}</div><div className="story-result-stats"><span><Check size={15}/>{story.steps.length} kelime</span><span><Clock size={15}/>{timeLabel(save.elapsed)}</span><span>{save.hints} ipucu</span></div><p className="my-2 text-sm leading-relaxed">İpuçsuz 3 · Bir ipucuyla 2 · İki veya üç ipucuyla 1 yıldız.<br/>Süre yıldızları etkilemez. Parçan her durumda senin.</p><p className="my-2 text-sm leading-relaxed">{improved?'Bu hikâyedeki en iyi sonucunu geliştirdin.':best?.complete?'En iyi sonucun albümünde korunur.':'Hikâyen albümünde. Dilediğinde yeniden canlandır.'}</p></div>;
}
