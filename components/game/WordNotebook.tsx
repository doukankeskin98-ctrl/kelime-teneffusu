'use client';
import {LANGUAGE,LOCALE} from '@/lib/i18n/language';
import {ChevronLeft,ChevronRight} from '@/components/ui/icons';
import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {foundWordCount,type Progress} from '@/lib/game/progress';
import {EXPEDITIONS,expeditionTheme} from '@/lib/game/discovery';
import {WORD_CARD_TOTAL,notebookPages,wordsOfWorld,writeSeenCards,type WordCard} from '@/lib/game/word-notebook';
import {jarWords} from '@/lib/game/word-jar';
import {Button,Window} from '../ui/GameUI';
import {Bird,ItemArt} from './GameArt';
import {SceneArt} from './SceneArt';

/** Boards have no accents in French and Spanish, and German nouns start with a capital: small letters would look misspelt there. */
const inList=(word:string)=>LANGUAGE==='tr'||LANGUAGE==='en'?word.toLocaleLowerCase(LOCALE):word;
type Found=Pick<Progress,'saves'|'revisionSaves'>;
/** The word in the same tiles the board draws it with. */
function WordTiles({word}:{word:string}){
 const letters=[...word];
 return <span className="word-tiles" aria-hidden="true" data-long={letters.length>8||undefined}>{letters.map((letter,i)=><i key={i}>{letter}</i>)}</span>;
}

/** On the result of a chapter that brought a card: the word and what it means. Opens the notebook. */
export function WordCardMini({card,progress}:{card:WordCard;progress:Found}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="word-card-mini" aria-label={`Kelime defterine eklendi: ${card.word}. ${card.meaning} Defteri aç`} onClick={()=>setOpen(true)}>
   <em>Defterine eklendi</em><WordTiles word={card.word}/><span>{card.meaning}</span></button>
  {open&&<WordNotebook progress={progress} card={card} onClose={()=>setOpen(false)}/>}</>;
}
/** The same news in one line, for a chapter that also gave a sticker. */
export function WordCardLine({card,progress}:{card:WordCard;progress:Found}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="word-card-line" aria-label={`Kelime defterine eklendi: ${card.word}. Defteri aç`} onClick={()=>setOpen(true)}><ItemArt item="defter"/><span>Defterine eklendi: <b>{card.word}</b></span><ChevronRight size={16} aria-hidden="true"/></button>
  {open&&<WordNotebook progress={progress} card={card} onClose={()=>setOpen(false)}/>}</>;
}

/** Real words the player drew although no list asked for them. */
function WordJar(){
 const [words]=useState(jarWords),[all,setAll]=useState(false),shown=words.slice().reverse();
 return <section className="travel-paper notebook-words notebook-jar"><header><ItemArt item="kavanoz"/><h3>Kelime kavanozu</h3>{words.length>0&&<span>{words.length} kelime</span>}</header>
  <p>{words.length?(all?shown:shown.slice(0,24)).map(inList).join(', '):'Tahtada listede olmayan gerçek bir kelime yakalarsan buraya girer.'}</p>
  {words.length>24&&<Button kind="text" onClick={()=>setAll(!all)}>{all?'Son yakaladıklarım':'Bütün kelimeler'}</Button>}</section>;
}
export function WordNotebook({progress,card,onClose}:{progress:Found;/** The card to open at. Default: the newest one. */card?:WordCard;onClose:()=>void}){
 const pages=useMemo(()=>notebookPages(progress.saves),[progress.saves]),total=useMemo(()=>foundWordCount(progress),[progress]);
 const count=pages.reduce((sum,page)=>sum+page.found,0);
 const [at,setAt]=useState(()=>{const own=card?pages.findIndex(page=>page.worldId===card.worldId):-1;return own<0?Math.max(0,pages.map(page=>page.found>0).lastIndexOf(true)):own;});
 const [chosen,setChosen]=useState<string|undefined>(card?.word),[allWords,setAllWords]=useState(false);
 const page=pages[at],shown=page?.cards.find(c=>c.found&&c.word===chosen)??page?.cards.filter(c=>c.found).at(-1);
 const words=useMemo(()=>page?wordsOfWorld(progress,page.worldId):[],[progress,page]);
 const top=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{writeSeenCards(count);},[count]);
 const turn=(to:number)=>{setAt(to);setChosen(undefined);setAllWords(false);};
 const choose=(word:string)=>{setChosen(word);top.current?.scrollIntoView({block:'nearest'});};
 return <Window title="Kelime defteri" className="travel-window notebook-window" onClose={onClose}>
  {!page?<div className="notebook-empty"><Bird pose="spyglass"/><b>Defterin seni bekliyor</b><p>Az bilinen bir kelimenin geçtiği bölümü bitirince anlamı buraya yazılır.</p><Button onClick={onClose}>Anladım</Button></div>:<>
   <p className="notebook-count"><ItemArt item="defter"/><span><b>{count} / {WORD_CARD_TOTAL} kart</b>{total.toLocaleString(LOCALE)} kelime buldun</span></p>
   <nav className="notebook-pager" aria-label="Defter sayfaları">
    <button type="button" aria-label="Önceki dünya" disabled={at===0} onClick={()=>turn(at-1)}><ChevronLeft aria-hidden="true"/></button>
    <h3 aria-live="polite">{page.title}<small>{page.found} / {page.cards.length} kart</small></h3>
    <button type="button" aria-label="Sonraki dünya" disabled={at===pages.length-1} onClick={()=>turn(at+1)}><ChevronRight aria-hidden="true"/></button>
   </nav>
   <div ref={top}>{shown?<article className="word-card" key={shown.word}>
     <SceneArt worldId={page.worldId} theme={themeOf(page.worldId)} eager/><WordTiles word={shown.word}/>
     <h4 className="sr-only">{shown.word}</h4><p>{shown.meaning}</p><p className="word-fact"><b>Biliyor muydun?</b> {shown.fact}</p></article>
    :<p className="notebook-none">Bu dünyanın ilk kartı {page.cards[0]!.chapter}. bölümde.</p>}</div>
   <div className="notebook-slots">{page.cards.map(c=>c.found?<button type="button" key={c.word} className="notebook-slot" aria-pressed={c.word===shown?.word} onClick={()=>choose(c.word)}>{c.word}</button>
    :<span key={c.word} className="notebook-slot">{c.chapter}. bölüm</span>)}</div>
   {words.length>0&&<section className="travel-paper notebook-words"><header><h3>Bu dünyada bulduklarım</h3><span>{words.length} kelime</span></header>
    <p>{(allWords?words:words.slice(-24)).map(inList).join(', ')}</p>
    {words.length>24&&<Button kind="text" onClick={()=>setAllWords(!allWords)}>{allWords?'Son bulduklarım':'Bütün kelimeler'}</Button>}</section>}
   <WordJar/>
  </>}
 </Window>;
}
const themeOf=(id:string)=>{const world=EXPEDITIONS.find(w=>w.id===id);return world&&expeditionTheme(world);};
