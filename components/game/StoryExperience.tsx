'use client';
import {BookOpen,Check,Clock,Star} from '@/components/ui/icons';
import {LIVING_STORIES,storyStage,type LivingStory} from '@/lib/game/story-content';
import {journeyBoard} from '@/lib/game/content';
import {timeLabel} from '@/lib/game/engine';
import type {Progress,SavedLevel} from '@/lib/game/progress';
import type {SoloConfig} from './Solo';
import {ModeStrip} from './ModeStrip';
import {SceneArt} from './SceneArt';

type ShelfProps={progress:Progress;onPlay:(config:SoloConfig)=>void};
const playConfig=(story:LivingStory,progress:Progress):SoloConfig=>({themeId:story.themeId,level:0,journey:story.id,...(progress.saves['route:'+story.id]?.complete?{practice:true}:{})});
export function StoryCollection({progress,onPlay,album=false}:{album?:boolean}&ShelfProps){
 const completed=LIVING_STORIES.filter(s=>progress.saves['route:'+s.id]?.complete).length;
 return <section className={'story-collection'+(album?' story-album':'')} aria-label={album?'Canlandırdığın hikâyeler':'Beş kısa hikâye'}>
  <header className="story-collection-heading mb-3 gap-2"><div><span className="block text-xs font-bold tracking-wide">{album?'BİTİRDİĞİN HİKÂYELER':'HER BİRİ BAŞKA BİR DÜNYA'}</span>{album&&<h2>Hikâye parçaları</h2>}</div><span className="flex items-center gap-1 font-bold"><BookOpen size={16}/>{completed}/5</span></header>
  <div className="story-card-grid grid-cols-2">{LIVING_STORIES.filter(story=>!album||progress.saves['route:'+story.id]?.complete).map((story,i)=>{const saved=progress.saves['route:'+story.id],stage=storyStage(story,journeyBoard(story),saved?.strokes??[]),continuing=!!saved&&!saved.complete&&(saved.strokes.length>0||saved.elapsed>0||saved.hints>0);return <button className={'story-card overflow-hidden text-start'+(saved?.complete?' is-complete':'')} key={story.id} onClick={()=>onPlay(playConfig(story,progress))} aria-label={`${story.title} · ${saved?.complete?'Tekrar oyna':continuing?'Devam et':'Başla'}`}>
   <div className="story-card-art relative overflow-hidden"><SceneArt scene={story.scene}/><span className="story-card-number absolute top-2 left-2">{saved?.complete?<Check size={15}/>:String(i+1).padStart(2,'0')}</span>{saved?.complete&&<span className="story-card-stars absolute right-2 bottom-2 flex" aria-label={`${saved.stars} yıldız`}>{[0,1,2].map(n=><Star key={n} size={11} fill={n<saved.stars?'currentColor':'none'}/>)}</span>}</div>
   <div className="story-card-copy relative grid gap-2 p-3"><h3>{story.title}</h3><p>{saved?.complete?story.keepsake:continuing?`${stage.index}/${story.steps.length} adım · Devam et`:album?'Kelimelerinle canlanacak':`${story.steps.length} kelime · Acele yok`}</p></div>
  </button>;})}</div>
 </section>;
}
/** The story so far, in one line: the clue panel asks for the next word, this says what the last one did. */
export function StoryStrip({story,stage}:{story:LivingStory;stage:number}){
 return <ModeStrip plain scene={story.scene} pieces={story.steps.map((_,i)=>i<stage)} label={stage?story.steps[stage-1]!.reveal:story.tagline}/>;
}
export function StoryResult({story,save,best}:{story:LivingStory;save:SavedLevel;best?:SavedLevel}){
 const improved=best?.complete&&(save.stars>best.stars||save.stars===best.stars&&save.elapsed<best.elapsed);
 return <div className="story-result"><div className="story-result-art relative mx-auto h-32 w-full max-w-sm overflow-hidden rounded-xl [&>span]:absolute [&>span]:bottom-1 [&>span]:left-2 [&>span]:flex [&>span]:items-center [&>span]:rounded-lg [&>span]:bg-slate-950/75 [&>span]:px-2 [&>span]:text-white"><SceneArt scene={story.scene}/><span><BookOpen size={15}/>{best?.complete?'TEKRAR TAMAMLANDI':'ALBÜMÜNE EKLENDİ'}</span></div><span className="block text-xs font-bold tracking-wide">{story.keepsake}</span><h2>{story.title}</h2><p>{story.ending}</p><div className="story-result-stars" aria-label={`${save.stars} yıldız`}>{[0,1,2].map(i=><Star key={i} size={30} fill={i<save.stars?'currentColor':'none'}/>)}</div><div className="story-result-stats"><span><Check size={15}/>{story.steps.length} kelime</span><span><Clock size={15}/>{timeLabel(save.elapsed)}</span><span>{save.hints} ipucu</span></div><p className="my-2 text-sm leading-relaxed">İpuçsuz 3 · Bir ipucuyla 2 · İki veya üç ipucuyla 1 yıldız.<br/>Süre yıldızları etkilemez. Parçan her durumda senin.</p><p className="my-2 text-sm leading-relaxed">{improved?'Bu hikâyedeki en iyi sonucunu geliştirdin.':best?.complete?'En iyi sonucun albümünde korunur.':'Hikâyen albümünde. Dilediğinde yeniden canlandır.'}</p></div>;
}
