import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {fixture} from './fixtures.ts';
import {inside} from './inside-language.ts';
import {ErasureService} from '../lib/auth/erasure.ts';
import {ARENA_LANGUAGES} from '../lib/game/arena-languages.ts';
import {challengeCatalogue,challengeContent} from '../lib/game/challenge-content.ts';
import {boardIssues} from '../lib/game/board-quality.ts';
import {LanguageSaves} from '../lib/game/language-saves.ts';
import {languageCloud} from '../lib/game/language-sync.ts';
import {PROGRESS_MAX_BYTES} from '../lib/game/progress-limits.ts';
import {ProgressOwnerChangedError,ProgressUpdateRequiredError} from '../lib/game/progress-sync.ts';
import {emptyProgress} from '../lib/game/progress.ts';
import {GameError} from '../lib/game/server.ts';
import {SocialService} from '../lib/game/social.ts';
import {LANGUAGES} from '../lib/i18n/language.ts';
import {foreignLanguage,playerName} from '../lib/i18n/play-language.ts';
import {pilotWorlds} from '../lib/i18n/pilot-data.ts';
import {serverText} from '../lib/i18n/server-text.ts';
import {rememberAdopted,wasAdopted} from '../lib/platform/adopted-profiles.ts';

const memory=()=>{const rows=new Map<string,string>();return {rows,getItem:(k:string)=>rows.get(k)??null,setItem:(k:string,v:string)=>{rows.set(k,v);}};};

describe('Another language keeps its own journey on the server',()=>{
 it('starts empty, counts its writes and never mixes players or languages',async()=>{
  const f=fixture(),store=new LanguageSaves(f.db,f.clock);
  assert.deepEqual(await store.read('alice','en'),{data:null,revision:0});
  assert.deepEqual(await store.save('alice','en',{a:1},0),{saved:true,data:{a:1},revision:1});
  assert.equal((await store.save('alice','en',{a:2},1)).revision,2);
  assert.deepEqual(await store.read('alice','en'),{data:{a:2},revision:2});
  assert.deepEqual(await store.read('alice','de'),{data:null,revision:0});assert.deepEqual(await store.read('bob','en'),{data:null,revision:0});
  assert.equal((f.sqlite.prepare('SELECT COUNT(*) AS n FROM campaign_saves').get() as {n:number}).n,0,'the Turkish journey is not touched');
 });
 it('refuses a write that has not seen the newest save, and hands that save back',async()=>{
  const f=fixture(),store=new LanguageSaves(f.db,f.clock);
  await store.save('alice','fr',{phone:1},0);
  assert.deepEqual(await store.save('alice','fr',{tablet:1},0),{saved:false,data:{phone:1},revision:1});
  assert.equal((await store.save('alice','fr',{both:1},1)).saved,true);
  assert.deepEqual(await store.save('alice','fr',{late:1},1),{saved:false,data:{both:1},revision:2});
  assert.deepEqual(await store.save('alice','fr',{future:1},9),{saved:false,data:{both:1},revision:2});
 });
 it('changes nothing for a broken or oversized save',async()=>{
  const f=fixture(),store=new LanguageSaves(f.db,f.clock);await store.save('alice','es',{a:1},0);
  for(const [value,revision] of [[null,1],[[],1],['x',1],[{},-1],[{},1.5],[{},'1'],[{},undefined]] as const)await assert.rejects(store.save('alice','es',value,revision),(e:unknown)=>e instanceof GameError&&e.status===400);
  await assert.rejects(store.save('alice','es',{a:'x'.repeat(PROGRESS_MAX_BYTES)},1),(e:unknown)=>e instanceof GameError&&e.status===413);
  assert.deepEqual(await store.read('alice','es'),{data:{a:1},revision:1});
 });
 it('goes with a deleted player and cannot come back from an open phone',async()=>{
  const f=fixture(),store=new LanguageSaves(f.db,f.clock);await f.game.profile('alice');await store.save('alice','en',{a:1},0);await store.save('alice','de',{a:1},0);await store.save('bob','en',{b:1},0);
  await new ErasureService(f.db,f.clock).erase('alice',null,'ab'.repeat(32));
  assert.deepEqual(f.sqlite.prepare('SELECT user_id FROM language_saves').all().map(r=>({...r})),[{user_id:'bob'}]);
  await assert.rejects(store.save('alice','en',{a:2},0),/PLAYER_ERASED/);
  assert.equal((await store.save('alice','en',{a:2},1)).saved,false);
 });
});

describe('The phone merges its language with the server',()=>{
 const answer=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status});
 const cloud=(replies:Response[],worlds=10)=>{const calls:{path:string;init:RequestInit}[]=[];return {calls,sync:languageCloud({language:'en',owner:'a b',worlds,fetcher:async(path,init)=>{calls.push({path,init});return replies.shift()!;}})};};
 const signal=new AbortController().signal;
 it('merges two phones that finished different chapters, on the boards of that language',()=>{
  const out=inside('en',`
   import {languageCloud} from './lib/game/language-sync.ts';import {fixture} from './tests/fixtures.ts';import {LanguageSaves} from './lib/game/language-saves.ts';
   import {emptyProgress,progressBoard,cleanSave} from './lib/game/progress.ts';import {MAIN_JOURNEY} from './lib/game/main-journey.ts';import {PILOT} from './lib/i18n/pilot.ts';
   import {savedRevision} from './lib/game/journey-revisions.ts';
   const f=fixture(),store=new LanguageSaves(f.db,f.clock),signal=new AbortController().signal;
   const fetcher=async(path,init)=>{if(!init.method)return Response.json({language:'en',...await store.read('alice','en')});const b=JSON.parse(init.body),r=await store.save('alice','en',b.progress,b.revision);return r.saved?Response.json({language:'en',revision:r.revision}):Response.json({language:'en',data:r.data,revision:r.revision,code:'PROGRESS_STALE'},{status:409});};
   const device=()=>languageCloud({language:'en',owner:'alice',worlds:PILOT.worlds.length,fetcher});
   const finished=index=>{const p=emptyProgress(),key='route:'+MAIN_JOURNEY[index].chapter.id;for(const revision of [1,2,3]){const b=progressBoard(key,revision);if(!b)continue;p.saves[key]={...cleanSave({strokes:b.placements,elapsed:20,hints:0,complete:true,stars:3},b),...(revision>1?{revision}:{})};if(p.saves[key].complete)break;}return p;};
   const phone=device(),tablet=device();await phone.load(signal);await tablet.load(signal);
   await phone.save(finished(0),signal,false);const merged=await tablet.save(finished(1),signal,false),again=await phone.load(signal);
   const done=p=>MAIN_JOURNEY.slice(0,3).map(j=>!!p.saves['route:'+j.chapter.id]?.complete);
   console.log(JSON.stringify({merged:done(merged),again:done(again),revision:(await store.read('alice','en')).revision,chapters:MAIN_JOURNEY.length}));`);
  assert.deepEqual(out,{merged:[true,true,false],again:[true,true,false],revision:2,chapters:200});
 });
 it('asks for its own language and owner, and takes an empty answer as an empty journey',async()=>{
  const c=cloud([answer(200,{language:'en',data:null,revision:0})]),p=await c.sync.load(signal);
  assert.equal(c.calls[0]!.path,'/api/progress/language?language=en&expectedOwnerId=a%20b');assert.deepEqual(p.saves,{});
 });
 it('never merges what an older server, another language or a newer game answers',async()=>{
  await assert.rejects(cloud([answer(200,{progress:{}})]).sync.load(signal),/Progress request failed/);
  await assert.rejects(cloud([answer(200,{language:'de',data:null,revision:0})]).sync.load(signal),/Progress request failed/);
  await assert.rejects(cloud([answer(404,{})]).sync.load(signal),/Progress request failed/);
  await assert.rejects(cloud([answer(200,{language:'en',data:{worlds:11,progress:{}},revision:4})]).sync.load(signal),ProgressUpdateRequiredError);
  await assert.rejects(cloud([answer(200,{language:'en',data:{progress:{}},revision:4})]).sync.load(signal),ProgressUpdateRequiredError);
 });
 it('stops when the account changed and gives up after four refusals',async()=>{
  await assert.rejects(cloud([answer(409,{code:'PROGRESS_OWNER_CHANGED'})]).sync.load(signal),ProgressOwnerChangedError);
  await assert.rejects(cloud([answer(409,{code:'PROGRESS_OWNER_CHANGED'})]).sync.save(emptyProgress(),signal,false),ProgressOwnerChangedError);
  const busy=cloud(Array.from({length:9},(_,i)=>answer(409,{language:'en',code:'PROGRESS_STALE',data:null,revision:i+1})));
  await assert.rejects(busy.sync.save(emptyProgress(),signal,false),/Progress request failed/);assert.equal(busy.calls.length,4);
  assert.deepEqual(busy.calls.map(c=>(JSON.parse(String(c.init.body)) as {revision:number}).revision),[0,1,2,3],'each try merges with the newest save');
 });
});

describe('A challenge is played in the language it was sent in',()=>{
 it('offers two hundred chapters of every language, each on a clean board',async()=>{
  const f=fixture();
  for(const language of ARENA_LANGUAGES){
   const list=await challengeCatalogue(f.db,f.clock(),true,undefined,language),pilot=pilotWorlds(language);
   assert.equal(list.length,200,language);assert.equal(new Set(list.map(c=>c.id)).size,200);assert.deepEqual(list.map(c=>c.number),Array.from({length:200},(_,i)=>i+1));
   for(const c of list.filter((_,i)=>i%23===0)){
    const content=await challengeContent(f.db,c.id,f.clock(),language);assert.equal(content.language,language);
    assert.deepEqual(content.board.targets.map(t=>t.text).sort(),pilot.levels[c.id]!.placements.map(p=>p[0]).sort());
    // A word may hold a blocked sequence (CANAL); loose letters may never form one.
    const words=content.board.targets.map(t=>t.text),hidden=(text:string)=>words.some(w=>w.includes(text)||[...w].reverse().join('').includes(text));
    assert.deepEqual(boardIssues(content.board,{version:'test',blocked:pilot.blocked,exceptions:new Set()}).filter(i=>i.kind!=='blocked'||!hidden(i.text)),[],language+' '+c.id);
   }
  }
 });
 it('tells a friend which language it is, and leaves Turkish challenges as they were',async()=>{
  const f=fixture(),social=new SocialService(f.db,f.clock),id=(await challengeCatalogue(f.db,f.clock(),true,undefined,'es'))[4]!.id;
  const sent=await social.create('alice',id,'es'),seen=await social.preview(sent.code),played=await social.start('bob',sent.code);
  assert.equal(sent.language,'es');assert.equal(seen.language,'es');assert.equal(played.language,'es');assert.deepEqual(played.board,sent.board);
  const turkish=await social.create('alice',id);assert.equal(turkish.language,undefined);assert(!('language' in JSON.parse((f.sqlite.prepare('SELECT content FROM challenges WHERE code=?').get(turkish.code) as {content:string}).content)));
  await assert.rejects(social.create('alice','uzay-1000','es'),(e:unknown)=>e instanceof GameError&&e.status===404);
 });
 it('names only a language that is not the one on the phone',()=>{
  assert.equal(foreignLanguage(),undefined);assert.equal(foreignLanguage('tr'),undefined);assert.equal(foreignLanguage('de'),'Deutsch');
 });
});

describe('Words from the server and names of players',()=>{
 it('shows a known sentence in the language of the game and hides an unknown Turkish one',()=>{
  assert.equal(serverText('Oda bulunamadı.'),'Oda bulunamadı.');
  const code=`import {serverText} from './lib/i18n/server-text.ts';import {playerName} from './lib/i18n/play-language.ts';
   console.log(JSON.stringify([serverText('Oda bulunamadı.'),serverText('Yepyeni bir sunucu cümlesi.'),serverText(''),playerName('Silinen oyuncu'),playerName('Bir kelime avcısı'),playerName('Kapat')]));`;
  assert.deepEqual(inside('en',code),['The room was not found.','That didn’t work. Try again.','','Deleted player','A word hunter','Kapat']);
  assert.deepEqual(inside('tr',code),['Oda bulunamadı.','Yepyeni bir sunucu cümlesi.','','Silinen oyuncu','Bir kelime avcısı','Kapat']);
  assert.equal(playerName('Tamam'),'Tamam');
 });
 it('has every sentence of the server in the catalogue, except the ones no player can reach',()=>{
  const table=JSON.parse(readFileSync('lib/i18n/catalogue.json','utf8')) as Record<string,string[]>;
  for(const message of ['İşlem tamamlanamadı. Tekrar dene.','Biraz hızlı gittik. Kısa bir mola verip tekrar dene.','Arena için oyuncu adını seç.','Başka bir oyuncu adı seç.'])assert.equal(table[message]?.length,4,message);
 });
});

describe('A profile that became another one',()=>{
 it('is remembered through a chain, and never in the other direction',()=>{
  const s=memory();rememberAdopted('guest','middle',s);rememberAdopted('middle','player',s);
  assert.equal(wasAdopted('guest','player',s),true);assert.equal(wasAdopted('guest','middle',s),true);assert.equal(wasAdopted('player','guest',s),false);assert.equal(wasAdopted('other','player',s),false);
 });
 it('ignores itself, empty names, circles and a broken note',()=>{
  const s=memory();rememberAdopted('a','a',s);rememberAdopted('','b',s);assert.equal(s.rows.size,0);
  rememberAdopted('a','b',s);rememberAdopted('b','a',s);assert.equal(wasAdopted('a','c',s),false);
  s.setItem('kt-adopted-profiles-v1','{"x":');assert.equal(wasAdopted('a','b',s),false);s.setItem('kt-adopted-profiles-v1','[[1,2],["a"],["a","b"]]');assert.equal(wasAdopted('a','b',s),true);
 });
 it('keeps twenty notes at most',()=>{const s=memory();for(let i=0;i<30;i++)rememberAdopted('g'+i,'p'+i,s);assert.equal(wasAdopted('g9','p9',s),false);assert.equal(wasAdopted('g29','p29',s),true);});
 it('leaves no journey of the player behind, in any language',()=>{
  const out=inside('de',`
   const rows=new Map(),session=new Map(),store=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,clear:()=>m.clear(),get length(){return m.size;}});
   const target=Object.assign(new EventTarget(),{localStorage:store(rows),sessionStorage:store(session)});globalThis.window=target;
   const {separateSaves,storageOf}=await import('./lib/platform/language-storage.ts');const ok=separateSaves(target);
   Object.defineProperty(globalThis,'localStorage',{configurable:true,get:()=>target.localStorage});Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get:()=>target.sessionStorage});
   const {setNativeProgressStore,forgetEverywhere}=await import('./lib/platform/progress-backup.ts');const {PROGRESS_KEY,emptyProgress}=await import('./lib/game/progress.ts');
   const native=new Map();setNativeProgressStore({read:async keys=>Object.fromEntries(keys.map(k=>[k,native.get(k)??null])),change:async(expected,values)=>{for(const [k,v] of Object.entries(expected))if((native.get(k)??null)!==v)return false;for(const [k,v] of Object.entries(values))v===null?native.delete(k):native.set(k,v);return true;}});
   for(const l of ['tr','en','de','es','fr'])for(const owner of ['alice','bob'])storageOf('localStorage',l).setItem(PROGRESS_KEY+':'+owner,JSON.stringify(emptyProgress()));
   const before=rows.size;await forgetEverywhere('alice');
   console.log(JSON.stringify({ok,before,alice:[...rows.keys()].filter(k=>k.endsWith(':alice')),bob:[...rows.keys()].filter(k=>k.endsWith(':bob')).length,forgotten:[...native].filter(([k,v])=>k.includes('alice')&&JSON.parse(v).deleted).length}));`);
  assert.deepEqual(out,{ok:true,before:10,alice:[],bob:5,forgotten:5});
 });
});

describe('Quick rounds and the word notebook of every language',()=>{
 for(const language of ARENA_LANGUAGES)it(`${language}: its own words, its own cards`,()=>{
  const out=inside(language,`
   import {ACTIVE_SPRINT_WORDS,SPRINT_RULES} from './lib/game/sprint-vocabulary.ts';import {parseSprintHistory,variedSprintBoard} from './lib/game/sprint-history.ts';import {boardIssues} from './lib/game/board-quality.ts';
   import {WORD_CARD_TOTAL,worldCards,chapterCard} from './lib/game/word-notebook.ts';import {EXPEDITIONS} from './lib/game/discovery.ts';import {AUTHORED_JOURNEY} from './lib/game/authored-journey.ts';import {PILOT} from './lib/i18n/pilot.ts';
   const cards=EXPEDITIONS.flatMap(w=>worldCards(w.id)),history=parseSprintHistory(null),issues=[];
   for(let i=0;i<20;i++){const b=variedSprintBoard(7919*i+1,i%4,history,'wide-v1');issues.push(...boardIssues(b,SPRINT_RULES));}
   console.log(JSON.stringify({words:ACTIVE_SPRINT_WORDS.length,strange:ACTIVE_SPRINT_WORDS.filter(w=>!/^[A-ZÄÖÜÑ]{3,6}$/.test(w)||PILOT.blocked.some(b=>w.includes(b)||[...w].reverse().join('').includes(b))),issues,total:WORD_CARD_TOTAL,cards:cards.length,chapters:new Set(cards.map(c=>c.chapterId)).size,worlds:EXPEDITIONS.filter(w=>worldCards(w.id).length<5).map(w=>w.id),
    lost:cards.filter(c=>!AUTHORED_JOURNEY[c.chapterId].placements.some(p=>p[0]===c.word)||chapterCard(c.chapterId)?.word!==c.word).map(c=>c.word),empty:cards.filter(c=>c.meaning.length<8||c.fact.length<20||/[ğışİ]/.test(c.meaning+c.fact)).map(c=>c.word)}));`);
  assert(out.words>=250,`${out.words} words`);assert.deepEqual(out.strange,[]);assert.deepEqual(out.issues,[]);
  assert.equal(out.total,out.cards,'every written card has a chapter');assert.equal(out.cards,out.chapters,'one card per chapter');assert.deepEqual(out.worlds,[]);assert.deepEqual(out.lost,[]);assert.deepEqual(out.empty,[]);
 });
});

describe('Cards on the iPhone speak the language of the game',()=>{
 const swift=readFileSync('ios/App/Shared/PhoneCards.swift','utf8'),cases=[...swift.slice(swift.indexOf('enum Line'),swift.indexOf('static let languages')).matchAll(/case ([^\n]+)/g)].flatMap(m=>m[1]!.split(',').map(s=>s.trim()));
 const lines=Object.fromEntries([...swift.slice(swift.indexOf('static let lines')).matchAll(/^ {8}"([a-z]{2})": \[([\s\S]*?)\](?:,?\n(?= {8}"|\s{4}\]))/gm)].map(m=>[m[1]!,[...m[2]!.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x=>x[1]!)]));
 it('has one sentence for every line in every language, with the same numbers in it',()=>{
  assert.deepEqual(Object.keys(lines),LANGUAGES.map(l=>l.id));assert(cases.length>=24);
  for(const [language,own] of Object.entries(lines)){
   assert.equal(own.length,cases.length,language);
   own.forEach((text,i)=>{assert(text.trim(),language+' '+cases[i]);assert.equal(text.includes('#'),lines['tr']![i]!.includes('#'),`${language} ${cases[i]}`);assert.equal(text.split('[').length,text.split(']').length);if(language!=='tr')assert(!/[ğışİ]/.test(text),text);});
  }
 });
 it('names seven days in every language',()=>{const days=swift.match(/private static let days = \[([^\]]+)\]/)![1]!;for(const {id} of LANGUAGES)assert.equal([...days.match(new RegExp(`"${id}": "([^"]+)"`))![1]!].length,7,id);});
});
it('a word lost to another player and a hidden name are said in the language of the phone',()=>{
 const said=inside('en',`import {serverText} from './lib/i18n/server-text-phone.ts';import {playerName} from './lib/i18n/play-language.ts';
  console.log(JSON.stringify([serverText('Bu kelimeyi Ali kaptı.'),serverText('Bu kelimeyi Silinen oyuncu kaptı.'),playerName('Oyuncu'),playerName('Oyuncu 7')]));`);
 assert.deepEqual(said,['Ali already took this word.','Deleted player already took this word.','Player','Oyuncu 7']);
});
