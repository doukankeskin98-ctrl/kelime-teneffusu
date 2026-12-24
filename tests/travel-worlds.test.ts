import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {describe,it} from 'node:test';
import {AUTHORED_JOURNEY,isAuthoredOnly} from '../lib/game/authored-journey.ts';
import {journeyGoal} from '../lib/game/achievement-view.ts';
import {CloudProgress,ProgressUpgradeRequired} from '../lib/game/cloud.ts';
import {journeyById} from '../lib/game/content.ts';
import {discoveryRewards,discoveryState,EXPEDITIONS,expeditionForChapter} from '../lib/game/discovery.ts';
import {bonusBoard,BONUS_WORDS} from '../lib/game/journey-bonus.ts';
import {boardIssues} from '../lib/game/board-quality.ts';
import {chapterPace,worldNeedsWelcome} from '../lib/game/journey-flow.ts';
import {playableJourney} from '../lib/game/journey-revisions.ts';
import {MAIN_JOURNEY,mainJourneyChapters,mainJourneyState,nextMainMilestone} from '../lib/game/main-journey.ts';
import {furthestWorld,LAST_WORLD,needsLaterWorlds,worldReach} from '../lib/game/progress-catalogue.ts';
import {encodeProgress,ProgressFormatError} from '../lib/game/progress-codec.ts';
import {PROGRESS_MAX_BOARDS} from '../lib/game/progress-limits.ts';
import {readStoredProgress,writeStoredProgress} from '../lib/game/progress-storage.ts';
import {cleanSave,emptyProgress,mergeProgress,normalizeProgress,progressBoard,readProgress,type Progress} from '../lib/game/progress.ts';
import {sceneForJourney,sceneImage} from '../lib/game/scene.ts';
import {TRAVEL_GATE,TRAVEL_PIECE_STEPS,TRAVEL_ROUTES} from '../lib/game/travel-content.ts';
import {chapterVeils,worldChapter} from '../lib/game/world-presentation.ts';
import {ringArc} from '../lib/game/world-ring.ts';
import {capacityProbe} from '../scripts/content-quality-model.ts';
import {ProgressSync,ProgressUpdateRequiredError} from '../lib/game/progress-sync.ts';
import {fixture} from './fixtures.ts';
import {hiddenWords} from '../lib/game/difficulty-wave.ts';

const finish=(p:Progress,id:string)=>{const j=playableJourney(id,p)!,b=progressBoard('route:'+id,j.revision??1)!;p.saves['route:'+id]=cleanSave({...(j.revision?{revision:j.revision}:{}),strokes:b.placements,hints:0,elapsed:30,complete:false,stars:0},b);};
const veteran=()=>{const p=emptyProgress();for(const {chapter} of MAIN_JOURNEY.slice(0,312))finish(p,chapter.id);return p;};
const memory=()=>{const map=new Map<string,string>();return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);},removeItem:(k:string)=>{map.delete(k);}};};
const first=TRAVEL_ROUTES[0]!;

describe('twenty-chapter worlds after chapter 312',()=>{
 it('adds complete worlds with their own scene, six pieces and a playable bonus round',()=>{
  assert.equal(EXPEDITIONS.length,52+TRAVEL_ROUTES.length);assert.equal(MAIN_JOURNEY.length,312+20*TRAVEL_ROUTES.length);
  const scenes=new Set<string>(),pieces=new Set<string>();
  for(const [i,route] of TRAVEL_ROUTES.entries()){
   const world=EXPEDITIONS[52+i]!;assert.equal(world.id,route.id);assert.equal(world.place,String(53+i));
   assert.equal(route.chapters.length,20);assert.equal(route.pieces.length,6);route.pieces.forEach(p=>pieces.add(p));
   for(const [k,c] of route.chapters.entries()){
    assert.equal(MAIN_JOURNEY[312+i*20+k]!.chapter.id,c.id);assert.equal(journeyById(c.id),c);assert.equal(expeditionForChapter(c.id),world);assert(isAuthoredOnly(c.id));
    const scene=sceneImage(sceneForJourney(c.id,c.themeId));assert(existsSync('public'+scene),scene);scenes.add(scene);
    // No generated revision ever opens, with or without the released-catalogue flag.
    for(const flag of [undefined,true,false]){const j=playableJourney(c.id,emptyProgress(),flag)!;assert.equal(j.revision,2);assert.deepEqual(progressBoard('route:'+c.id,2)!.grid.map(r=>r.join('')),AUTHORED_JOURNEY[c.id]!.grid);}
    assert.equal(worldChapter(c.id,2)!.position,k);
    const veils=Object.values(chapterVeils(c.id,progressBoard('route:'+c.id,2)!.targets,2));
    assert.equal(veils.filter(v=>v==='initial').length,c.clues?0:hiddenWords(c.id).length);
   }
   assert.equal(chapterPace(route.chapters[0]!.id,2)?.kind,'easy');
   assert.deepEqual(boardIssues(bonusBoard(route.id)).filter(x=>x.kind==='blocked'),[],BONUS_WORDS[route.id]);
  }
  assert.equal(scenes.size,TRAVEL_ROUTES.length);assert.equal(pieces.size,6*TRAVEL_ROUTES.length);
 });
 it('never changes a published board: saves point at its words and cells',()=>{
  // Add a line for each new batch. If an old line fails, the board needs a new revision, not a new hash.
  const print=(from:number,to:number)=>createHash('sha256').update(JSON.stringify(TRAVEL_ROUTES.filter(r=>r.number>=from&&r.number<=to).flatMap(r=>r.chapters.map(c=>[c.id,AUTHORED_JOURNEY[c.id]!.grid,AUTHORED_JOURNEY[c.id]!.placements])))).digest('hex').slice(0,24);
  assert.deepEqual([print(53,59),print(60,66),print(67,73),print(74,80)],['5219326139bcdb21f198bb19','b6c964b247262ac791eaada9','b9e396fe683badb738fbc11f','e21badfd362e41c20258f9cd']);
 });
 it('gives six pieces over twenty chapters, opens the next world at twelve and the celebration at nineteen',()=>{
  const p=veteran(),ids=first.chapters.map(c=>c.id),last=mainJourneyState(p);
  assert.equal(last.current?.number,313);assert.equal(worldNeedsWelcome(p,ids[0]!),true);
  let pieces=0;
  for(const [i,id] of ids.entries()){
   assert.equal(mainJourneyState(p).current?.chapter.id,id);
   const before=structuredClone(p),goal=journeyGoal(before,id)!;
   assert.equal(goal.piece,first.pieces[pieces]);assert.equal(goal.untilPiece,TRAVEL_PIECE_STEPS[pieces]!-i);
   assert.equal(mainJourneyChapters(p).find(c=>c.chapter.id===ids[19])!.unlocked,i===19);
   finish(p,id);p.last={themeId:first.themeId,level:0,journey:id};
   const rewards=discoveryRewards(before,p),got=rewards.filter(r=>r.kind==='piece'),due=TRAVEL_PIECE_STEPS.includes(i+1);
   assert.equal(got.length,due?1:0);if(due){assert.equal(got[0]!.title,first.pieces[pieces]);pieces++;}
   assert.equal(rewards.some(r=>r.kind==='world'),i+1===TRAVEL_GATE);assert.equal(rewards.some(r=>r.kind==='bonus'),i===18);assert.equal(rewards.some(r=>r.kind==='album'),i===19);
  }
  assert.equal(pieces,6);assert.equal(mainJourneyState(p).current?.number,333);
  const state=discoveryState(p)[52]!;assert.equal(state.complete,true);assert.equal(state.completed,20);assert.equal(state.total,20);assert.equal(state.pieces,6);
  assert.equal(discoveryRewards(p,structuredClone(p)).length,0);
 });
 it('counts any finished chapters, so gaps never cost a piece or lock a world again',()=>{
  const p=veteran();for(const i of [4,9,2])finish(p,first.chapters[i]!.id);
  const state=discoveryState(p)[52]!;assert.deepEqual(state.earned,[true,false,false,false,false,false]);assert.equal(state.next?.id,first.chapters[0]!.id);
  assert.equal(nextMainMilestone(p)?.kind,'world');assert.equal(nextMainMilestone(p)?.remaining,TRAVEL_GATE-3);
 });
 it('keeps the six-chapter worlds exactly as they were',()=>{
  const p=emptyProgress();for(const {chapter} of MAIN_JOURNEY.slice(0,4))finish(p,chapter.id);
  for(const s of discoveryState(p).slice(0,52)){assert.deepEqual(s.earned,s.finished);assert.equal(s.pieces,s.completed);assert.equal(s.total,6);assert.equal(s.album.description,'Altı bölümden altı çıkartma.');}
  for(let i=0;i<6;i++)assert.deepEqual(ringArc(i,6,47,6),{strokeDasharray:'47 313',angle:i*60-84,dash:47});
 });
});

describe('saves across the new worlds',()=>{
 it('leaves a finished 312-chapter save byte-equal and only adds the new chapter',()=>{
  const old=veteran(),raw=encodeProgress(old),opened=readProgress(raw);assert.deepEqual(opened,old);
  assert.equal(needsLaterWorlds(old),false);finish(opened,first.chapters[0]!.id);assert.equal(needsLaterWorlds(opened),true);
  for(const [key,save] of Object.entries(old.saves))assert.deepEqual(opened.saves[key],save);
  const store=memory();writeStoredProgress(store,'',opened);assert.deepEqual(readStoredProgress(store),opened);
  assert.deepEqual(mergeProgress(old,opened).saves,opened.saves);assert.deepEqual(mergeProgress(opened,old).saves,opened.saves);
 });
 it('stores every chapter finished, locally and in the cloud, inside the existing limits',async()=>{
  const p=emptyProgress();for(const {chapter} of MAIN_JOURNEY)finish(p,chapter.id);
  assert(Buffer.byteLength(encodeProgress(p))<256_000);const store=memory();writeStoredProgress(store,'x',p);assert.deepEqual(readStoredProgress(store,'x'),p);
  const f=fixture();try{const cloud=new CloudProgress(f.db,f.clock);await cloud.save('full',JSON.parse(encodeProgress(p)),3,2,LAST_WORLD);assert.deepEqual((await cloud.read('full',3,2,LAST_WORLD)).progress,p);}finally{f.sqlite.close();}
 });
 it('asks a 0.9.x app to update instead of losing or overwriting a newer save',async()=>{
  const f=fixture();try{
   const cloud=new CloudProgress(f.db,f.clock),old=veteran(),next=structuredClone(old);finish(next,first.chapters[0]!.id);
   // Same account, old app: untouched while the player has not reached chapter 313.
   await cloud.save('a',JSON.parse(encodeProgress(old)),3,2);assert.deepEqual((await cloud.read('a',3,2)).progress,old);
   await cloud.save('a',JSON.parse(encodeProgress(next)),3,2,LAST_WORLD);const row=JSON.stringify(f.sqlite.prepare('SELECT * FROM campaign_saves').all());
   await assert.rejects(cloud.read('a',3,2),ProgressUpgradeRequired);await assert.rejects(cloud.save('a',JSON.parse(encodeProgress(old)),3,2),ProgressUpgradeRequired);
   assert.equal(JSON.stringify(f.sqlite.prepare('SELECT * FROM campaign_saves').all()),row);
   await assert.rejects(cloud.save('b',JSON.parse(encodeProgress(next)),3,2),ProgressUpgradeRequired);
  }finally{f.sqlite.close();}
 });
 it('knows how far each build reaches, so 0.10.0 is asked to update from world 60 on',async()=>{
  // 0.9.x says nothing, 0.10.0 says worlds=1 and stops at 59, later builds name their last world.
  assert.equal(worldReach(false),52);assert.equal(worldReach(false,null),52);assert.equal(worldReach(true),59);assert.equal(worldReach(true,'66'),66);assert.equal(worldReach(true,66),66);
  for(const bad of ['','6x','-1','1e3',3.5,NaN,Infinity,{},[66],99999])assert.equal(worldReach(true,bad),59,String(bad));
  assert.equal(LAST_WORLD,TRAVEL_ROUTES.at(-1)!.number);
  const old=veteran();assert.equal(furthestWorld(old),52);const w59=structuredClone(old);finish(w59,TRAVEL_ROUTES[6]!.chapters[19]!.id);assert.equal(furthestWorld(w59),59);
  const w60=structuredClone(w59);finish(w60,TRAVEL_ROUTES[7]!.chapters[0]!.id);assert.equal(furthestWorld(w60),60);
  const f=fixture();try{
   const cloud=new CloudProgress(f.db,f.clock),rows=()=>JSON.stringify(f.sqlite.prepare('SELECT * FROM campaign_saves').all());
   await cloud.save('a',JSON.parse(encodeProgress(w59)),3,2,59);assert.deepEqual((await cloud.read('a',3,2,59)).progress,w59);
   await assert.rejects(cloud.save('b',JSON.parse(encodeProgress(w60)),3,2,59),ProgressUpgradeRequired);
   await cloud.save('a',JSON.parse(encodeProgress(w60)),3,2,LAST_WORLD);const row=rows();
   await assert.rejects(cloud.read('a',3,2,59),ProgressUpgradeRequired);await assert.rejects(cloud.save('a',JSON.parse(encodeProgress(w59)),3,2,59),ProgressUpgradeRequired);
   assert.equal(rows(),row);assert.deepEqual((await cloud.read('a',3,2,LAST_WORLD)).progress,w60);
   // 0.12.0 stops at 66: world 60 opens there, world 67 asks for an update and stays untouched.
   assert.deepEqual((await cloud.read('a',3,2,66)).progress,w60);const w67=structuredClone(w60);finish(w67,TRAVEL_ROUTES[14]!.chapters[0]!.id);assert.equal(furthestWorld(w67),67);
   await cloud.save('a',JSON.parse(encodeProgress(w67)),3,2,LAST_WORLD);const newest=rows();
   await assert.rejects(cloud.read('a',3,2,66),ProgressUpgradeRequired);await assert.rejects(cloud.save('a',JSON.parse(encodeProgress(w60)),3,2,66),ProgressUpgradeRequired);assert.equal(rows(),newest);
  }finally{f.sqlite.close();}
 });
 it('stores finished chapters short once world 60 is reached, without losing order, direction or odd paths',()=>{
  const old=veteran();finish(old,TRAVEL_ROUTES[6]!.chapters[19]!.id);
  // Up to world 59 the bytes are what 0.10.0 already writes and reads.
  for(const save of Object.values(JSON.parse(encodeProgress(old)).saves) as unknown[][])assert(Array.isArray(save[0]));
  const p=structuredClone(old),id=TRAVEL_ROUTES[7]!.chapters[0]!.id,key='route:'+id,board=progressBoard(key,2)!;finish(p,id);
  // Found backwards, last word first.
  p.saves[key]=cleanSave({revision:2,strokes:[...board.placements].reverse().map((s,i)=>i%2?{id:s.id,a:s.b,b:s.a}:{id:s.id,a:s.a,b:s.b}),hints:1,elapsed:77,complete:true,stars:2},board);
  const open=TRAVEL_ROUTES[7]!.chapters[1]!.id,b2=progressBoard('route:'+open,2)!;
  p.saves['route:'+open]=cleanSave({revision:2,strokes:b2.placements.slice(0,3),hints:0,elapsed:9,complete:false,stars:0},b2);
  p.revisionSaves={'route:uzay-1':{'1':p.saves['route:uzay-1']!,'2':cleanSave({revision:2,strokes:progressBoard('route:uzay-1',2)!.placements,hints:0,elapsed:5,complete:true,stars:3},progressBoard('route:uzay-1',2)!)}};
  if(p.saves['route:uzay-1']!.revision)p.revisionSaves={'route:uzay-1':{[p.saves['route:uzay-1']!.revision!]:p.saves['route:uzay-1']!}};
  const raw=encodeProgress(p),packed=JSON.parse(raw);assert.equal(typeof packed.saves[key][0],'string');assert(Array.isArray(packed.saves['route:'+open][0]));
  const back=readProgress(raw);assert.deepEqual(back,p);assert.deepEqual(back.saves[key]!.strokes,p.saves[key]!.strokes);assert.deepEqual(JSON.parse(encodeProgress(back)),packed);
  assert(Buffer.byteLength(raw)<Buffer.byteLength(encodeProgress(old))*.75);
  // Damaged short records are refused, never guessed.
  const good=packed.saves[key][0] as string,broken=(change:(row:unknown[])=>void)=>{const copy=JSON.parse(raw);change(copy.saves[key]);return ()=>readProgress(JSON.stringify(copy));};
  for(const text of ['',good.slice(1),good+good[0],good[0]!.repeat(good.length),'?'+good.slice(1),'Z'+good.slice(1)])assert.throws(broken(row=>{row[0]=text;}),ProgressFormatError,text);
  assert.throws(broken(row=>{row[3]=0;}));assert.throws(broken(row=>{row[5]=3;}));assert.throws(broken(row=>{row[4]=3;}));
 });
 it('round-trips every playable board short, including both revisions and the older extras',()=>{
  const p=normalizeProgress(capacityProbe(true).progress),raw=encodeProgress(p);assert.deepEqual(readProgress(raw),p);
  const rows=Object.values(JSON.parse(raw).saves) as unknown[][];assert(rows.filter(row=>typeof row[0]==='string').length/rows.length>.95);
  // The board limit must stay well ahead of the fullest player: a server refuses the whole save above it.
  assert(rows.length*2<PROGRESS_MAX_BOARDS,`${rows.length} saved boards`);
 });
 it('writes later worlds as v3 only, so an older build can neither read nor replace them',async()=>{
  const p=veteran(),store=memory();writeStoredProgress(store,'x',p);assert.equal(store.getItem('kelime-teneffusu-v3:x'),null);
  finish(p,first.chapters[0]!.id);writeStoredProgress(store,'x',p);assert.equal(JSON.parse(store.getItem('kelime-teneffusu-v3:x')!).v,3);
  // The v2 copy stays as it was before chapter 313; both together still open as the full save.
  assert.equal(Object.keys(JSON.parse(store.getItem('kelime-teneffusu-v2:x')!).saves).length,312);assert.deepEqual(readStoredProgress(store,'x'),p);
  const f=fixture();try{const cloud=new CloudProgress(f.db,f.clock);await cloud.save('a',JSON.parse(encodeProgress(p)),3,2,LAST_WORLD);
   assert.equal(JSON.parse(String(f.sqlite.prepare('SELECT data FROM campaign_saves').get()!['data'])).v,3);
  }finally{f.sqlite.close();}
 });
 it('keeps every save intact while a full catalogue with extras and both board revisions grows past the v2 size',()=>{
  const p=readProgress(JSON.stringify(capacityProbe().progress));p.revisionSaves={};
  // Two years of daily play. (3.660 days plus every keepsake to 2100 no longer fits together with both revisions.)
  p.days=p.days.slice(-730);p.weekly={weeks:{},earned:p.weekly!.earned.slice(0,104)};
  for(const {chapter} of MAIN_JOURNEY){const key='route:'+chapter.id,old=p.saves[key];finish(p,chapter.id);const next=progressBoard(key,2);
   if(!isAuthoredOnly(chapter.id)&&old&&next)p.revisionSaves[key]={'1':old,'2':cleanSave({revision:2,strokes:next.placements,hints:0,elapsed:30,complete:false,stars:0},next)};}
  assert(Buffer.byteLength(JSON.stringify(p))>256_000);assert(Buffer.byteLength(encodeProgress(p))<256_000);
  // Merge once first: the app always holds the merged form, where the better revision is the main save.
  const held=mergeProgress(emptyProgress(),p),store=memory();writeStoredProgress(store,'x',held);assert.deepEqual(readStoredProgress(store,'x'),held);
  assert.equal(Object.values(held.saves).filter(s=>s.complete).length,Object.values(p.saves).filter(s=>s.complete).length);
 });
 it('stops retrying and asks for an update when the account is ahead of this build',async()=>{
  let loads=0,saves=0,p=veteran();const states:string[]=[],store=memory();
  const sync=new ProgressSync({owner:'a',storage:store,online:()=>true,read:()=>p,write:v=>{p=v;},status:s=>states.push(s),
   load:async()=>{loads++;return emptyProgress();},save:async()=>{saves++;throw new ProgressUpdateRequiredError();}});
  await sync.connect();for(let i=0;i<5;i++){await sync.connect();await sync.flush();}
  assert.equal(loads,1);assert.equal(saves,1);assert.equal(states.at(-1),'update-required');assert.equal(Object.keys(readStoredProgress(store,'a').saves).length,312);
 });
});
