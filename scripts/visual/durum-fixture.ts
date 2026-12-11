// Prints local saves for the states a fresh profile never reaches (hard chapter, riddle
// chapter, stamped calendar, chest ready, journey finished). Fixture only; never touches a player save.
// Web and iOS builds define this flag; without it the journey falls back to the old catalogue.
(globalThis as {__KT_RELEASED_WEB_JOURNEY__?:boolean}).__KT_RELEASED_WEB_JOURNEY__=true;
const {journeyBoard}=await import('../../lib/game/content.ts');
const {EXPEDITIONS}=await import('../../lib/game/discovery.ts');
const {MECHANIC_GUIDES}=await import('../../lib/game/journey-flow.ts');
const {MAIN_JOURNEY}=await import('../../lib/game/main-journey.ts');
const {AUTHORED_JOURNEY}=await import('../../lib/game/authored-journey.ts');
const {istanbulDay}=await import('../../lib/game/engine.ts');
const {emptyProgress,loadProgress,PROGRESS_KEY}=await import('../../lib/game/progress.ts');

const today=istanbulDay(),month=today.slice(0,7);
// The app attaches the authored revision at play time; the tier belongs to the chapter id.
const tier=(i:number)=>AUTHORED_JOURNEY[MAIN_JOURNEY[i]!.chapter.id]?.tier;
function upTo(current:number,calendar?:{days:string[];opened:string[];spent:string[]}){
 const p={...emptyProgress(),tutorialDone:true,guideDone:true as const,welcomedWorlds:EXPEDITIONS.map(w=>w.id),mechanicGuides:[...MECHANIC_GUIDES],...(calendar?{calendar}:{})};
 for(const {chapter} of MAIN_JOURNEY.slice(0,current)){
  const b=journeyBoard(chapter);
  p.saves['route:'+chapter.id]={strokes:b.placements.map(x=>({id:x.id,a:x.a,b:x.b})),elapsed:60,hints:0,complete:true,stars:3};
 }
 const value=JSON.stringify(p);
 if(Object.values(loadProgress(value).saves).filter(s=>s.complete).length!==current)throw Error('Kayıt yükleyicisi bölümleri reddetti: '+current);
 return value;
}
const find=(f:(i:number)=>boolean)=>{const i=MAIN_JOURNEY.findIndex((_,i)=>f(i));if(i<0)throw Error('Durum bulunamadı');return i;};
const hard=find(i=>tier(i)==='zor'),final=find(i=>tier(i)==='final'),riddle=find(i=>!!MAIN_JOURNEY[i]!.chapter.clues),hardRiddle=MAIN_JOURNEY.findIndex((c,i)=>!!c.chapter.clues&&(tier(i)==='zor'||tier(i)==='final'));
const days=(n:number)=>Array.from({length:n},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`).filter(d=>d<=today);
const states:Record<string,string>={
 'yeni':upTo(0),
 'zor':upTo(hard,{days:days(1),opened:[],spent:[]}),
 'final':upTo(final,{days:days(12),opened:[`${month}:5`,`${month}:10`],spent:[]}),
 'bilmece':upTo(riddle),
 ...(hardRiddle>=0?{'zor-bilmece':upTo(hardRiddle)}:{}),
 'sandik-hazir':upTo(hard+1,{days:days(5),opened:[],spent:[]}),
 'bitti':upTo(MAIN_JOURNEY.length),
};
process.stdout.write(JSON.stringify({key:PROGRESS_KEY,today,numbers:{hard:hard+1,final:final+1,riddle:riddle+1,hardRiddle:hardRiddle+1},states}));

export {};
