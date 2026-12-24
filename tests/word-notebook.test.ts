import {readFileSync} from 'node:fs';
import {AUTHORED_JOURNEY} from '../lib/game/authored-journey.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {WORD_CARDS} from '../lib/game/word-cards.ts';
import {WORD_CARD_TOTAL,cardFound,chapterCard,notebookPages,wordsOfWorld,worldCards} from '../lib/game/word-notebook.ts';
import {EXPEDITIONS,expeditionForChapter} from '../lib/game/discovery.ts';
import {MAIN_JOURNEY,mainChapter} from '../lib/game/main-journey.ts';
import {journeyBoard} from '../lib/game/content.ts';
import {emptyProgress,foundWordCount,mergeProgress,progressBoard,type Progress,type SavedLevel} from '../lib/game/progress.ts';
import {authoredRevision} from '../lib/game/authored-journey.ts';

const finished=(id:string,revision?:2|3):SavedLevel=>{
 const board=journeyBoard(mainChapter(id)!.chapter);
 return {strokes:board.placements.map(p=>({id:p.id,a:p.a,b:p.b})),elapsed:60,hints:0,complete:true,stars:3,...(revision?{revision}:{})};
};
const saveOf=(id:string)=>({['route:'+id]:finished(id,mainChapter(id)!.chapter.revision)}) as Progress['saves'];

test('every card belongs to a world of the journey and to a word on one of its boards',()=>{
 for(const [world,cards] of Object.entries(WORD_CARDS)){
  assert.ok(EXPEDITIONS.some(w=>w.id===world),world);
  assert.deepEqual(new Set(worldCards(world).map(c=>c.word)),new Set(Object.keys(cards)),world);
 }
 assert.equal(EXPEDITIONS.flatMap(w=>worldCards(w.id)).length,WORD_CARD_TOTAL);
 assert.ok(EXPEDITIONS.every(w=>worldCards(w.id).length>0),'no world is left without a card');
});
test('a card is given by a chapter that shows its word today',()=>{
 for(const world of EXPEDITIONS)for(const card of worldCards(world.id))
  assert.ok(AUTHORED_JOURNEY[card.chapterId]!.placements.some(([word])=>word===card.word),`${world.id} ${card.word} ${card.chapterId}`);
});
test('a chapter gives one card: the result screen shows only one',()=>{
 const count=new Map<string,number>();for(const world of EXPEDITIONS)for(const card of worldCards(world.id))count.set(card.chapterId,(count.get(card.chapterId)??0)+1);
 // Two pairs were given out before this rule and stay where players have them.
 assert.deepEqual([...count].filter(([,n])=>n>1).map(([id])=>id).sort(),['doga-bahce-5','hayvanlar-atlas-3']);
});
test('the notebook is ready without laying a single board out',()=>{
 const source=readFileSync(new URL('../lib/game/word-notebook.ts',import.meta.url),'utf8');
 assert.doesNotMatch(source,/journeyBoard|makeCustomPuzzle|authoredBoard/);
});
test('card texts fit their place, end as sentences and are not repeated',()=>{
 const words=new Set<string>(),facts=new Set<string>();
 for(const cards of Object.values(WORD_CARDS))for(const [word,[meaning,fact]] of Object.entries(cards)){
  assert.ok(!words.has(word),`${word} has two cards`);words.add(word);
  assert.ok(!facts.has(fact),fact);facts.add(fact);
  assert.ok([...meaning].length<=56,`${word}: ${meaning}`);assert.ok([...fact].length<=84,`${word}: ${fact}`);
  for(const text of [meaning,fact]){assert.match(text,/^[A-ZÇĞİÖŞÜ“0-9].*[.!”)?]$/u,text);assert.doesNotMatch(text,/\b(durak|rota|keşif|hatıra)/iu,text);assert.doesNotMatch(text,/\s{2}|'/u,text);}
 }
});
test('a chapter gives its card once it is finished, and not before',()=>{
 const card=worldCards('kyoto-sonbahar').find(c=>c.word==='TURNA')!;
 assert.equal(chapterCard(card.chapterId)?.word,'TURNA');
 assert.equal(mainChapter(card.chapterId)?.number,card.chapter);
 assert.equal(cardFound({},card),false);
 const half={['route:'+card.chapterId]:{...finished(card.chapterId),complete:false,stars:0}} as Progress['saves'];
 assert.equal(cardFound(half,card),false);
 assert.equal(cardFound(saveOf(card.chapterId),card),true);
});
test('a chapter finished on its older board still gives the card',()=>{
 const card=worldCards('uzay')[0]!;
 assert.equal(cardFound({['route:'+card.chapterId]:{strokes:[],elapsed:9,hints:0,complete:true,stars:2}} as Progress['saves'],card),true);
});
test('the notebook has one page per started world with the found and missing cards',()=>{
 assert.deepEqual(notebookPages({}),[]);
 const card=worldCards('paris-aksamustu')[1]!,pages=notebookPages(saveOf(card.chapterId));
 assert.equal(pages.length,1);assert.equal(pages[0]!.found,1);assert.equal(pages[0]!.cards.length,worldCards('paris-aksamustu').length);
 assert.deepEqual(pages[0]!.cards.filter(c=>c.found).map(c=>c.word),[card.word]);
});
test('words of a world come from the finished strokes, without repeats and only from that world',()=>{
 const chapters=MAIN_JOURNEY.filter(m=>expeditionForChapter(m.chapter.id)?.id==='rio-karnaval').slice(0,3).map(m=>m.chapter.id);
 const saves=Object.assign({},...chapters.map(saveOf)) as Progress['saves'],words=wordsOfWorld({saves},'rio-karnaval');
 assert.equal(new Set(words).size,words.length);
 assert.ok(words.includes('RÖVEŞATA'));
 assert.deepEqual(wordsOfWorld({saves},'paris-aksamustu'),[]);
});
test('playing an old chapter again on its new board adds the new words, whichever result is the better one',()=>{
 const id='turkiye-kartpostal',key='route:'+id,play=(revision:number,elapsed:number):SavedLevel=>{
  const board=progressBoard(key,revision)!;return {strokes:board.placements.map(p=>({id:p.id,a:p.a,b:p.b})),elapsed,hints:0,complete:true,stars:3,...(revision>1?{revision}:{})} as SavedLevel;};
 const empty=emptyProgress(),with_=(save:SavedLevel)=>({...empty,saves:{[key]:save}});
 const old=mergeProgress(empty,with_(play(1,40))),labels=(revision:number)=>progressBoard(key,revision)!.targets.map(t=>t.label);
 const today=authoredRevision(id),both=new Set([...labels(1),...labels(today)]);
 for(const elapsed of [20,150]){
  const after=mergeProgress(old,with_(play(today,elapsed)));
  assert.equal(foundWordCount(after),both.size,`${elapsed} s`);assert.deepEqual(new Set(wordsOfWorld(after,expeditionForChapter(id)!.id)),both);
 }
 assert.equal(foundWordCount(old),labels(1).length);
});
test('a word stands once on a board, so words can be counted by their name',()=>{
 for(const {chapter} of MAIN_JOURNEY)for(const revision of new Set([1,chapter.revision??1,authoredRevision(chapter.id)])){
  const board=progressBoard('route:'+chapter.id,revision);if(!board)continue;
  assert.equal(new Set(board.targets.map(t=>t.label)).size,new Set(board.targets.map(t=>t.group)).size,`${chapter.id} ${revision}`);
 }
});
