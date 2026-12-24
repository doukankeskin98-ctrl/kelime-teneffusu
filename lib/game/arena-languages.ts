import {ARENA_CLUES,ARENA_LIBRARY,type ArenaEntry} from './arena-library.ts';
import {ARENA_TOPICS,type ArenaTopic} from './arena-topics.ts';
import {ARENA_LANGUAGE_DATA} from './arena-languages-data.ts';
import {PRESENTATION_RULES,type QualityRules} from './board-quality.ts';

/** A room plays in one language: the one of whoever opened it. A room without it is Turkish. */
export type ArenaLanguage='en'|'de'|'es'|'fr';
export const ARENA_LANGUAGES=['en','de','es','fr'] as const;
/** Anything else, an older client's silence included, means Turkish. */
export const arenaLanguage=(value:unknown):ArenaLanguage|undefined=>ARENA_LANGUAGES.find(l=>l===value);
export interface ArenaBank {library:readonly ArenaEntry[];clues:readonly ArenaEntry[];topics:readonly ArenaTopic[];rules:QualityRules}
const TURKISH:ArenaBank={library:ARENA_LIBRARY,clues:ARENA_CLUES,topics:ARENA_TOPICS,rules:PRESENTATION_RULES};
const banks=new Map<ArenaLanguage,ArenaBank>();
/** Read once per server instance: the words of that language's journey, its topics and its riddles. */
export function arenaBank(language?:ArenaLanguage):ArenaBank{
 if(!language)return TURKISH;
 let bank=banks.get(language);
 if(!bank){
  const data=ARENA_LANGUAGE_DATA[language],byWord=new Map<string,ArenaEntry>(),part=(line:string)=>line.split('|');
  for(const line of data.clues){const [word,themeId,clue]=part(line);byWord.set(word!,{word:word!,themeId:themeId!,clue:clue!,riddleId:`arena-clue-${language}:${word}`});}
  const clues=[...byWord.values()],topics=data.topics.map(line=>{const [id,themeId,title,words]=part(line);return {id:id!,themeId:themeId!,title:title!,words:words!.split(' ')};});
  for(const topic of topics)for(const word of topic.words)if(!byWord.has(word))byWord.set(word,{word,themeId:topic.themeId});
  bank={library:[...byWord.values()],clues,topics:topics.filter(t=>t.words.length>=7),rules:{version:'arena-'+language+'-1',blocked:data.blocked.split(' '),exceptions:new Set(),letters:[...data.letters]}};
  banks.set(language,bank);
 }
 return bank;
}
