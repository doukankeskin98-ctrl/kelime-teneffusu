'use client';
import {BookOpen,Check,Star} from '@/components/ui/icons';
import {LIVING_STORIES,storyStage,type LivingStory} from '@/lib/game/story-content';
import {journeyBoard} from '@/lib/game/content';
import type {Progress,SavedLevel} from '@/lib/game/progress';
import type {SoloConfig} from './Solo';
import {ModeStrip} from './ModeStrip';
import {SceneArt} from './SceneArt';
import {SideResult} from './SideResult';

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
export function StoryResult({story,save,best,animateReward}:{story:LivingStory;save:SavedLevel;best?:SavedLevel;animateReward?:boolean}){
 const improved=!!best?.complete&&(save.stars>best.stars||save.stars===best.stars&&save.elapsed<best.elapsed);
 return <SideResult scene={story.scene} pieces={story.steps.map(()=>true)} current={best?.complete?undefined:story.steps.length-1} name={story.keepsake} note={best?.complete?'Zaten albümünde':'Albümüne eklendi'} story={story.ending} save={save} best={best} improved={improved} animateReward={animateReward}/>;
}
