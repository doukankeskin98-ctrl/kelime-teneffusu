import {type ArenaEntry} from './arena-library.ts';
import {arenaBank,type ArenaLanguage} from './arena-languages.ts';
import {arenaWordKey,arenaGridKey} from './arena-content.ts';
import {hash,makeCustomPuzzle,match} from './engine.ts';
import {safeSnapshot,SHARED_RULES} from './board-quality.ts';

// Independent monotonic cursors: no old pool, board seed or snapshot is reinterpreted.
export const FRESH_GROUP_POOL='arena-original-group-v4',FRESH_CLUE_POOL='arena-original-clue-v4',FRESH_DUEL_POOL='arena-original-duel-v3';
export const FRESH_POOL_LIMIT=2**31;
/** Each language counts its own rounds. */
export const freshPool=(options:Pick<FreshOptions,'group'|'clue'|'language'>)=>(options.group?(options.clue?FRESH_CLUE_POOL:FRESH_GROUP_POOL):FRESH_DUEL_POOL)+(options.language?':'+options.language:'');
export interface WordHistory {word:string;uses:number;lastSeen:number;recent:number}
export interface FreshOptions {safety?:'wide-v1';group:boolean;clue?:boolean;history?:readonly WordHistory[];usedRiddleIds?:readonly string[];variation?:number;/** Another language draws from its own words; Turkish without it. */language?:ArenaLanguage}
const usedAnswers=(ids:readonly string[])=>new Set(ids.map(id=>id.slice(id.lastIndexOf(':')+1)));
export const hasFreshRiddles=(used:readonly string[],language?:ArenaLanguage)=>{const excluded=usedAnswers(used);return arenaBank(language).clues.filter(e=>!excluded.has(e.word)).length>=7;};

/** The first `count` words that can share a board: CORO beside ORO, or a duel board full of eight-letter
 * words, has no layout, and the server would only find out after thousands of tries. Turkish rounds keep
 * the choice they always made: their boards are frozen (tests/shared-boards-frozen.test.ts). */
function together(ranked:readonly ArenaEntry[],count:number,group:boolean,language?:ArenaLanguage):ArenaEntry[]{
 if(!language)return ranked.slice(0,count);
 const chosen:ArenaEntry[]=[],clash=(a:string,b:string)=>a.includes(b)||a.includes([...b].reverse().join(''));let long=0;
 for(const entry of ranked){
  if(chosen.length===count)break;
  const word=entry.word;if(chosen.some(c=>clash(c.word,word)||clash(word,c.word)))continue;
  if(!group&&word.length>=8&&++long>2)continue;
  chosen.push(entry);
 }
 return chosen;
}
/** Rank actual vocabulary, not just random filler: unseen first, then least-used/oldest. */
export function freshEntries(ordinal:number,{group,clue=false,history=[],usedRiddleIds=[],variation=0,language}:FreshOptions):ArenaEntry[]{
 const bank=arenaBank(language),count=group?7:6,excluded=clue?usedAnswers(usedRiddleIds):new Set<string>(),seen=new Map(history.map(h=>[h.word,h]));
 let available=(clue?bank.clues:bank.library).filter(e=>!excluded.has(e.word));
 const cooled=available.filter(e=>!seen.get(e.word)?.recent);
 // A large mixed-history group may cover the whole library. Keep the room usable,
 // preferring the oldest/least-used words; exact board/grid repeats remain forbidden.
 if(cooled.length>=count)available=cooled;
 const key=`${group?'group':'duel'}:${clue?'clue':'words'}:${ordinal}`;
 const ranked=available.sort((a,b)=>{
  const x=seen.get(a.word),y=seen.get(b.word);
  return (x?.uses??0)-(y?.uses??0)||(x?.lastSeen??0)-(y?.lastSeen??0)||hash(key+':'+a.word)-hash(key+':'+b.word)||a.word.localeCompare(b.word,'tr');
 });
 if(!variation)return together(ranked,count,group,language);
 // Exact-set collisions (or unplaceable sets) must change the words as well as
 // the seed. Explore a small low-frequency frontier while keeping unseen words
 // ahead of every seen word. The ordinal also changes after a bounded retry.
 const unseen=ranked.filter(e=>!seen.get(e.word)?.uses),fixed=unseen.length<count?unseen:[];
 const frontier=(unseen.length>=count?unseen:ranked.filter(e=>!!seen.get(e.word)?.uses)).slice(0,count-fixed.length+32);
 frontier.sort((a,b)=>hash(key+':retry:'+variation+':'+a.word)-hash(key+':retry:'+variation+':'+b.word)||a.word.localeCompare(b.word,'tr'));
 return language?together([...fixed,...frontier],count,group,language):[...fixed,...frontier.slice(0,count-fixed.length)];
}
export function freshArenaPuzzle(ordinal:number,options:FreshOptions){
 if(!Number.isSafeInteger(ordinal)||ordinal<0||ordinal>=FRESH_POOL_LIMIT)return null;
 const entries=freshEntries(ordinal,options),count=options.group?7:6;
 if(entries.length!==count)return null;
 const words=entries.map(e=>e.word),pool=freshPool(options);
 const placed=freshLayout(words,ordinal,pool,options);if(!placed)return null;
 return {themeId:entries[0]!.themeId,words,...placed,
  clues:options.clue?Object.fromEntries(entries.map(e=>[e.word,e.clue!])):undefined,
  riddleIds:options.clue?entries.map(e=>e.riddleId!):[]};
}
/** A new board for these words: every answer placed exactly once, with both diagonal slopes. */
function freshLayout(words:readonly string[],ordinal:number,pool:string,{group,safety,language}:Pick<FreshOptions,'group'|'safety'|'language'>){
 const size=group?9:8;
 for(let attempt=0;attempt<8;attempt++){
  const seed=hash(pool+':'+ordinal+':'+words.join('|')+':'+attempt);
  try{
   const board=safeSnapshot(makeCustomPuzzle([...words],seed,size),seed,{size,bothDiagonals:true},safety==='wide-v1'||language?arenaBank(language).rules:SHARED_RULES);
   if(board.size!==size||board.targets.length!==words.length||board.placements.some(p=>match(board,p.a,p.b)?.id!==p.id))continue;
   const slopes=new Set(board.placements.filter(p=>p.a[0]!==p.b[0]&&p.a[1]!==p.b[1]).map(p=>Math.sign((p.b[0]-p.a[0])*(p.b[1]-p.a[1]))));
   if(!slopes.has(1)||!slopes.has(-1))continue;
   return {seed,board,wordsKey:arenaWordKey(board),gridKey:arenaGridKey(board)};
  }catch{/* Try a different deterministic layout, never silently omit an answer. */}
 }
 return null;
}

/** Every other word round is about one thing: the topic of a chapter from the newer worlds, with a
 * board made for this match, so nobody has met it on the journey. The rest stay library mixes. */
export const isTopicRound=(ordinal:number,last?:boolean)=>last===undefined?ordinal%2===1:!last;
/** The topic whose words this group has met least: seven (six in a duel) of them, never one from a
 * participant's last twelve rounds. */
export function topicArenaPuzzle(ordinal:number,{group,safety,history=[],variation=0,language}:FreshOptions){
 if(!Number.isSafeInteger(ordinal)||ordinal<0||ordinal>=FRESH_POOL_LIMIT)return null;
 const count=group?7:6,seen=new Map(history.map(h=>[h.word,h])),key=`topic:${group?'group':'duel'}:${ordinal}:${variation}:`;
 const ranked=arenaBank(language).topics.flatMap(topic=>{
  const words=topic.words.filter(w=>!seen.get(w)?.recent).sort((a,b)=>(seen.get(a)?.uses??0)-(seen.get(b)?.uses??0)||hash(key+a)-hash(key+b)||a.localeCompare(b,'tr')).slice(0,count);
  return words.length===count?[{topic,words,uses:words.reduce((sum,w)=>sum+(seen.get(w)?.uses??0),0)}]:[];
 }).sort((a,b)=>a.uses-b.uses||hash(key+a.topic.id)-hash(key+b.topic.id)||a.topic.id.localeCompare(b.topic.id));
 // A set that cannot be laid out safely gives way to the next topic, not to a weaker board.
 for(const {topic,words} of ranked.slice(0,4)){
  const placed=freshLayout(words,ordinal,freshPool({group,language})+':'+topic.id,{group,safety,language});
  if(placed)return {themeId:topic.themeId,topic:topic.title,words,...placed,clues:undefined,riddleIds:[] as string[]};
 }
 return null;
}
