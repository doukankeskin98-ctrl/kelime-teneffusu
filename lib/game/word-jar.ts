import {LANGUAGE} from '../i18n/language.ts';
import {normalize} from './catalog.ts';
import {collectionKey} from './collection-owner.ts';
import {PLAYABLE_JOURNEYS} from './content.ts';
import {exactLine,type Cell,type Puzzle} from './engine.ts';
import {playableJourney} from './journey-revisions.ts';
import {MAIN_JOURNEY} from './main-journey.ts';
import {EXTRA_WORDS} from './word-jar-data.ts';

/** The word jar: real words that sit on a board by chance. They are not on the list, cost nothing and earn
 * nothing; the game only recognises them and keeps them. Never part of the saved progress. */
export const JAR_LETTERS=4;
/** The chapters of the journey as a new player meets them: on today's boards, not the first release's. */
export const todaysChapters=()=>MAIN_JOURNEY.map(({number,chapter})=>({number,chapter:playableJourney(chapter.id,{saves:{}},true)??chapter}));
/** Every word the chapters of this language ask for; each has been read and approved already.
 * The other languages have a journey only: the shelves around it are Turkish. */
export function ownWords():Set<string>{
 const chapters=[...todaysChapters().map(m=>m.chapter),...(LANGUAGE==='tr'?PLAYABLE_JOURNEYS:[])];
 return new Set(chapters.flatMap(j=>j.words).flatMap(w=>w.split(/[\s-]+/)).map(normalize).filter(w=>[...w].length>=JAR_LETTERS));
}
let known:Set<string>|undefined;
/** Built at the first stroke that meets no target, never while a board opens. */
const vocabulary=()=>known??=new Set([...ownWords(),...(LANGUAGE==='tr'?EXTRA_WORDS.split(' '):[])]);

/** The jar word this line spells, read either way. A word of the list, or a piece of one, is not a find. */
export function jarWord(board:Pick<Puzzle,'grid'|'size'|'targets'>&{placements?:Puzzle['placements']},a:Cell,b:Cell,words:ReadonlySet<string>=vocabulary()):string|null{
 const cells=exactLine(a,b,board.size);
 if(!cells||cells.length<JAR_LETTERS)return null;
 const letters=cells.map(([r,c])=>board.grid[r]?.[c]||' ');
 const word=[letters.join(''),letters.reverse().join('')].find(w=>words.has(w));
 if(!word||board.targets.some(t=>t.text===word))return null;
 const inside=(p:Puzzle['placements'][number])=>{const line=new Set((exactLine(p.a,p.b,board.size)??[]).map(String));return cells.every(cell=>line.has(String(cell)));};
 return board.placements?.some(inside)?null:word;
}

const KEY='kt-kavanoz-v1',LIMIT=4000;
type Jars=Record<string,string[]>;
export function parseJars(raw:string|null):Jars{
 try{const v:unknown=JSON.parse(raw??'{}');if(!v||typeof v!=='object'||Array.isArray(v))return {};
  return Object.fromEntries(Object.entries(v).filter(([lang,list])=>/^[a-z]{2}$/.test(lang)&&Array.isArray(list)).map(([lang,list])=>[lang,[...new Set((list as unknown[]).filter((w):w is string=>typeof w==='string'&&/^\p{Lu}{4,12}$/u.test(w)))].slice(-LIMIT)]));
 }catch{return {};}
}
const read=()=>{try{return parseJars(localStorage.getItem(collectionKey(KEY)));}catch{return {};}};
/** Oldest first. */
export const jarWords=():readonly string[]=>read()[LANGUAGE]??[];
/** Puts a word in the jar. `fresh` is false when it was there already. */
export function fillJar(word:string):{fresh:boolean;count:number}{
 const jars=read(),list=jars[LANGUAGE]??[];
 if(list.includes(word))return {fresh:false,count:list.length};
 const next=[...list,word].slice(-LIMIT);
 try{localStorage.setItem(collectionKey(KEY),JSON.stringify({...jars,[LANGUAGE]:next}));}catch{/* private mode: the word is praised, not kept */}
 return {fresh:true,count:next.length};
}
