'use client';
import {ChevronRight,Lightbulb} from '@/components/ui/icons';
import {Hero,Row,RowGroup} from '../ui/GameUI';
import {CHAPTER_BANKS,RIDDLE_CHAPTERS} from '@/lib/game/riddle-content';
import {RIDDLE_TITLES} from '@/lib/game/mode-text';
import type {Progress} from '@/lib/game/progress';
import type {SoloConfig} from './Solo';
import {RowStars} from './RowStars';

export function RiddleShelf({progress,onPlay}:{progress:Progress;onPlay:(config:SoloConfig)=>void}){
 const saveOf=(chapter:typeof RIDDLE_CHAPTERS[number])=>progress.saves['route:'+chapter.id];
 const done=RIDDLE_CHAPTERS.filter(c=>saveOf(c)?.complete).length,next=RIDDLE_CHAPTERS.find(c=>!saveOf(c)?.complete);
 const play=(chapter:typeof RIDDLE_CHAPTERS[number])=>onPlay({themeId:chapter.themeId,journey:chapter.id,level:0,practice:saveOf(chapter)?.complete===true});
 return <section className="riddle-shelf" aria-label="Bütün İpucu Avı bölümleri">
  <p><span>{next?'Tanımları çöz, dört kelimeyi tahtada bul.':'Mevcut bütün İpucu Avı bölümleri tamamlandı.'}</span><b>{done}/{RIDDLE_CHAPTERS.length}</b></p>
  {next&&<Hero title={saveOf(next)?.strokes.length?'Devam et':'İpucu Avı oyna'} note={next.title} onClick={()=>play(next)}/>}
  {CHAPTER_BANKS.map(bank=>{const chapters=RIDDLE_CHAPTERS.filter(c=>c.themeId===bank.themeId);return <RowGroup key={bank.themeId} title={bank.title}>{chapters.map((chapter,i)=>{const save=saveOf(chapter);
   return <Row key={chapter.id} icon={<Lightbulb/>} title={RIDDLE_TITLES[i]!} note={save?.complete||!save?.strokes.length?`4 tanım · ${chapter.difficulty}`:'Devam et'} onClick={()=>play(chapter)} end={save?.complete?<RowStars stars={save.stars}/>:<ChevronRight size={18} aria-hidden="true"/>}/>;})}</RowGroup>;})}
 </section>;
}
