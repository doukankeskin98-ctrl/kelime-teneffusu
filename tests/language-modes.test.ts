import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {describe,it} from 'node:test';
import {pilotModes} from '../lib/i18n/pilot-modes.ts';
import type {ModeBoard} from '../lib/i18n/pilot.ts';
import {DILLER,eleVerir,UYGUNSUZ} from '../scripts/i18n/kurallar.mjs';
import {inside} from './inside-language.ts';

const LANGUAGES=['en','de','es','fr'] as const;
type Mine=(typeof LANGUAGES)[number];
/** Published boards never change: a save knows a found word by its place. Change a line only for a language nobody has played yet. */
const FROZEN:Record<Mine,string>={en:'8292983a3cd4599d',de:'0ebf23fa7acc91e7',es:'6ce5b21697c3ccd5',fr:'27db9f88a5fd884c'};
const boards=(l:Mine):[string,ModeBoard][]=>{const m=pilotModes(l);return [['tutorial',m.tutorial],...m.themes.flatMap(t=>t.boards.map((b,i):[string,ModeBoard]=>[t.id+'.'+i,b])),...m.stories.map((s):[string,ModeBoard]=>[s.id,s.board]),...m.riddles.flatMap(r=>r.boards.map((b,i):[string,ModeBoard]=>[`riddle-${r.themeId}-${i+1}`,b]))];};
const lines=(b:ModeBoard)=>{const out:string[]=[],R=b.grid.length,C=b.grid[0]!.length;
 for(let r=0;r<R;r++)for(let c=0;c<C;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]] as const){const pr=r-dr,pc=c-dc;if(pr>=0&&pr<R&&pc>=0&&pc<C)continue;let s='';for(let y=r,x=c;y>=0&&y<R&&x>=0&&x<C;y+=dr,x+=dc)s+=b.grid[y]![x];out.push(s,[...s].reverse().join(''));}
 return out;};

describe('Side games in every language',()=>{
 for(const l of LANGUAGES)describe(l,()=>{
  const m=pilotModes(l),all=boards(l);
  it('has the whole shelf: practice, 12 themes of 6 steps, 5 stories, 20 clue hunts',()=>{
   assert.equal(m.themes.length,12);assert(m.themes.every(t=>t.boards.length===6));assert.equal(m.stories.length,5);assert.equal(m.riddles.length,5);assert(m.riddles.every(r=>r.boards.length===4&&r.items.length===16));assert.equal(all.length,1+72+5+20);
  });
  it('writes every word where it says, once, inside a board no larger than 9 × 9',()=>{
   for(const [id,b] of all){const R=b.grid.length,C=b.grid[0]!.length;assert(R<=9&&C<=9&&b.grid.every(row=>[...row].length===C),id);assert(b.placements.length<=12);
    const every=lines(b);
    for(const [word,r,c,r2,c2] of b.placements){const n=[...word].length-1,dr=Math.sign(r2-r),dc=Math.sign(c2-c);assert.equal(Math.max(Math.abs(r2-r),Math.abs(c2-c)),n,id+' '+word);
     assert.equal([...word].map((_,i)=>b.grid[r+dr*i]![c+dc*i]).join(''),word,id+' '+word);
     assert.equal(every.reduce((sum,s)=>sum+s.split(word).length-1,0),word===[...word].reverse().join('')?2:1,`${id} ${word} yalnız bir yerde`);}
    assert(b.grid.every(row=>DILLER[l].harf.test(row)),id);}
  });
  it('never spells an unfit word by accident',()=>{
   const unfit=(UYGUNSUZ as Record<string,readonly string[]>)[l]!;assert(unfit.length>10);
   // Inside one answer's own letters (HOOP, TROMPETTE) it is not an accident; the level boards follow the same rule.
   for(const [id,b] of all){const R=b.grid.length,C=b.grid[0]!.length,own=b.placements.map(([w,r,c,r2,c2])=>new Set([...w].map((_,i)=>(r+Math.sign(r2-r)*i)*C+c+Math.sign(c2-c)*i)));
    for(const bad of unfit)for(let r=0;r<R;r++)for(let c=0;c<C;c++)for(const dr of [-1,0,1])for(const dc of [-1,0,1]){if(!dr&&!dc)continue;
     if([...bad].every((h,i)=>b.grid[r+dr*i]?.[c+dc*i]===h))assert(own.some(cells=>[...bad].every((_,i)=>cells.has((r+dr*i)*C+c+dc*i))),`${id} ${bad}`);}}
  });
  it('never gives an answer away in its own clue',()=>{
   // The first step of a story names its word on purpose, in Turkish too: nobody is stuck at the door.
   for(const s of m.stories)for(const step of s.steps.slice(1))assert(!eleVerir(step.word,step.clue,l),`${s.id} ${step.word}: ${step.clue}`);
   for(const r of m.riddles)for(const [word,clue] of r.items)assert(!eleVerir(word,clue,l),`${r.themeId} ${word}: ${clue}`);
  });
  it('keeps published boards as they are',()=>{
   assert.equal(createHash('sha256').update(JSON.stringify(all.map(([id,b])=>[id,b.grid,b.placements]))).digest('hex').slice(0,16),FROZEN[l]);
  });
  it('opens, saves and moves on inside the game',()=>{
   const seen=inside(l,`
    const {LIVING_STORIES,livingStory,storyStage}=await import('./lib/game/story-content.ts'),{RIDDLE_CHAPTERS}=await import('./lib/game/riddle-content.ts'),{ACTIVE_THEMES,findTheme}=await import('./lib/game/catalog.ts');
    const {journeyBoard,themeBoard,TUTORIAL,journeyById}=await import('./lib/game/content.ts'),{MAIN_JOURNEY}=await import('./lib/game/main-journey.ts');
    const progress=await import('./lib/game/progress.ts');
    const story=LIVING_STORIES[0],board=journeyBoard(story),first=board.placements.find(p=>p.text===story.steps[0].word);
    const save=progress.cleanSave({strokes:[first],hints:0,elapsed:5,complete:false,stars:0},board);
    let p=progress.emptyProgress();const riddle=RIDDLE_CHAPTERS[0],rb=journeyBoard(riddle);
    p={...p,saves:{['route:'+riddle.id]:progress.cleanSave({strokes:rb.placements,hints:0,elapsed:5,complete:false,stars:0},rb),['uzay.0']:progress.cleanSave({strokes:themeBoard('uzay',0).placements,hints:0,elapsed:5,complete:false,stars:0},themeBoard('uzay',0))}};
    const kept=progress.normalizeProgress(JSON.parse(JSON.stringify(p)));
    console.log(JSON.stringify({stories:LIVING_STORIES.map(s=>[s.id,s.title,journeyBoard(s).targets.length,s.steps.length]),stage:storyStage(story,board,save.strokes).index,
     riddles:RIDDLE_CHAPTERS.length,clued:RIDDLE_CHAPTERS.every(c=>journeyBoard(c).targets.every(t=>c.clues[t.text])),
     themes:ACTIVE_THEMES.map(t=>t.title),find:findTheme('hayvanlar').title,practice:TUTORIAL.targets.map(t=>t.text),start:!!journeyById(MAIN_JOURNEY[0].chapter.id),
     steps:ACTIVE_THEMES.every(t=>[0,1,2,3,4,5].every(n=>themeBoard(t.id,n).targets.every(x=>t.words.includes(x.text)))),free:kept.saves['uzay.0']?.complete,hunt:kept.saves['route:'+riddle.id]?.complete}));`) as {stories:unknown;stage:number;riddles:number;clued:boolean;themes:string[];find:string;practice:string[];start:boolean;steps:boolean;free:boolean;hunt:boolean};
   assert.deepEqual(seen.stories,m.stories.map(s=>[s.id,s.title,s.steps.length,s.steps.length]));assert.equal(seen.stage,1);assert.equal(seen.riddles,20);assert(seen.clued);
   assert.deepEqual(seen.themes,m.themes.map(t=>t.title));assert.equal(seen.find,m.themes.find(t=>t.id==='hayvanlar')!.title);assert.deepEqual([...seen.practice].sort(),m.tutorial.placements.map(p=>p[0]).sort());assert(seen.start&&seen.steps&&seen.free&&seen.hunt);
  });
 });
 it('names the practice words of its own board in the first hint',async()=>{
  const {default:table}=await import('../lib/i18n/catalogue.json',{with:{type:'json'}});const row=(table as Record<string,string[]>)[Object.keys(table).find(k=>k.startsWith('KELİME’nin ilk harfini'))!]!;
  LANGUAGES.forEach((l,i)=>{const words=pilotModes(l).tutorial.placements.map(p=>p[0]);for(const w of words)assert(row[i]!.includes(w),`${l} ${w}`);});
 });
});
