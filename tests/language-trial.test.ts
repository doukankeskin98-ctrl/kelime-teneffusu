import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {describe,it} from 'node:test';
import {sentences,translateModule} from '../build/i18n-transform.mjs';
import {LANGUAGE,LANGUAGES,LANGUAGE_CHOICE,TRIAL,type TrialLanguage} from '../lib/i18n/language.ts';
import {PILOT,type Pilot} from '../lib/i18n/pilot.ts';
import {pilotWorlds} from '../lib/i18n/pilot-data.ts';
import {offeredLanguage} from '../lib/i18n/offer.ts';
import {TITLE_LIMIT,saysRiddle,titleWidth} from '../lib/game/rack-rows.ts';
import {MAIN_JOURNEY} from '../lib/game/main-journey.ts';
import {worldChapter} from '../lib/game/world-presentation.ts';
import {languageAsked,languageStorage,languageStore,rememberLanguageAsked,type PlainStorage} from '../lib/platform/language-storage.ts';

const TRIALS=LANGUAGES.slice(1).map(l=>l.id as TrialLanguage),PILOT_WORLDS=Object.fromEntries(TRIALS.map(l=>[l,pilotWorlds(l)])) as Record<TrialLanguage,Pilot>;
const FLAGS=['--no-warnings','--experimental-strip-types','--experimental-transform-types'];
const run=(args:string[],env:Record<string,string>={})=>{const r=spawnSync(process.execPath,args,{encoding:'utf8',env:{...process.env,NODE_TEST_CONTEXT:'',...env},maxBuffer:5e7});return {code:r.status,text:r.stdout+r.stderr};};
/** Opens the game's own modules in a trial language, the way the phone build does. */
const inside=(language:string,code:string)=>{
 const r=run([...FLAGS,'--import','./scripts/i18n/dil-kancasi.mjs','--input-type=module-typescript','-e',code],{KT_DIL:language});
 assert.equal(r.code,0,r.text);return JSON.parse(r.text.trim().split('\n').at(-1)!);
};
const folder=mkdtempSync(path.join(tmpdir(),'kt-dil-'));
const memory=(rows:Record<string,string>={}):PlainStorage&{rows:Map<string,string>}=>{const m=new Map(Object.entries(rows));return {rows:m,getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v));},removeItem:k=>{m.delete(k);},key:i=>[...m.keys()][i]??null,clear:()=>m.clear(),get length(){return m.size;}};};

describe('The build makes sentences translatable and leaves the rest alone',()=>{
 const known=(s:string)=>['Kapat','{0} bölüm {1}','{0} harf','İndirildi'].includes(s);
 const out=(code:string)=>translateModule(code,'x.tsx',known);
 it('never translates the name a thing is found by: the riddle medal could not be struck in a trial language',()=>{
  assert.equal(out(`const a={id:'Kapat',kind:'Kapat',key:'Kapat'};`),null);assert.match(out(`const a={id:'Kapat',title:'Kapat'};`)!,/id:'Kapat',title:__t\("Kapat"\)/);
  const table=JSON.parse(readFileSync('lib/i18n/catalogue.json','utf8')) as Record<string,unknown>,built=translateModule(readFileSync('lib/game/medals.ts','utf8'),'lib/game/medals.ts',(s:string)=>Object.hasOwn(table,s))!;
  for(const id of ['kasif','yildiz','defter','uzak','bilmece','hafta'])assert(built.includes(`id:'${id}'`),id);
 });
 it('wraps text, attributes and templates, with their values',()=>{
  assert.match(out(`const a='Kapat';`)!,/__t\("Kapat"\)/);
  assert.match(out(`const a=<b title="Kapat"/>;`)!,/title=\{__t\("Kapat"\)\}/);
  assert.match(out('const a=`${n} harf`;')!,/__t\("\{0\} harf",n\)/);
  assert.match(out('const a=<b>{n} bölüm <i>kaldı</i></b>;')!,/__m\("\{0\} bölüm \{1\}",n,<i>kaldı<\/i>\)/);
 });
 it('translates both sides of a comparison, never a key or a case',()=>{
  assert.match(out(`const a=label==='İndirildi';`)!,/label===__t\("İndirildi"\)/);
  assert.equal(out(`switch(x){case 'Kapat':break;}`),null);
  assert.equal(out(`const a={'Kapat':1};`),null);
  assert.equal(out(`import x from 'Kapat';`),null);
 });
 it('does not touch a sentence the catalogue does not know',()=>{assert.equal(out(`const a='Bilinmeyen cümle';`),null);});
 it('keeps the space around a piece, so the gate can see it',()=>{assert.equal(sentences(`const a=n+' harf';`,'x.ts')[0]!.raw,' harf');});
});

describe('Turkish is untouched',()=>{
 it('is the only language of the web game',()=>{assert.equal(LANGUAGE_CHOICE,false);assert.equal(LANGUAGE,'tr');assert.equal(TRIAL,false);assert.equal(PILOT,null);});
 it('gives every sentence back unchanged and only fills the values in',()=>{
  const r=inside('tr',`const {t}=await import('./lib/i18n/index.ts');const c=(await import('./lib/i18n/catalogue.json',{with:{type:'json'}})).default;
   console.log(JSON.stringify(Object.keys(c).filter(k=>t(k,...Array.from({length:9},(_,i)=>'{'+i+'}'))!==k)));`);
  assert.deepEqual(r,[]);
 });
 it('stays Turkish on a phone until the player chooses',()=>{
  const r=inside('tr',`const l=await import('./lib/i18n/language.ts');const p=await import('./lib/i18n/pilot-worlds.ts');console.log(JSON.stringify([l.LANGUAGE,l.LANGUAGE_CHOICE,p.PILOT]));`);
  assert.deepEqual(r,['tr',true,null]);
 });
});

describe('A trial language keeps its own saves',()=>{
 const turkish={'kelime-teneffusu-v2':'{"saves":{"a":1}}','kt-active-owner':'u1','other:key':'x','kt-language-v1':'en'};
 it('never reads, changes or clears the Turkish journey',()=>{
  const phone=memory(turkish),own=languageStorage(phone,'en');
  assert.equal(own.getItem('kelime-teneffusu-v2'),null);assert.equal(own.length,0);
  own.setItem('kelime-teneffusu-v2','{"saves":{"b":2}}');own.setItem('kt-active-owner','misafir');own.removeItem('other:key');
  assert.equal(own.length,2);assert.deepEqual([own.key(0),own.key(1),own.key(2)],['kelime-teneffusu-v2','kt-active-owner',null]);
  own.clear();
  assert.deepEqual(Object.fromEntries(phone.rows),turkish);
 });
 it('keeps English and German apart, and shares only what belongs to the phone',()=>{
  const phone=memory(),en=languageStorage(phone,'en'),de=languageStorage(phone,'de');
  en.setItem('kelime-teneffusu-v2','en');de.setItem('kelime-teneffusu-v2','de');en.setItem('kt-sound-level-v1','40');
  assert.equal(en.getItem('kelime-teneffusu-v2'),'en');assert.equal(de.getItem('kelime-teneffusu-v2'),'de');assert.equal(de.getItem('kt-sound-level-v1'),'40');
  assert.equal(languageStorage(phone,'tr'),phone);
 });
 it('writes the second copy under its own name',async()=>{
  const seen:unknown[]=[],real={read:async(keys:string[])=>{seen.push(keys);return Object.fromEntries(keys.map(k=>[k,'v']));},change:async(a:unknown,b:unknown)=>{seen.push(a,b);return true;}};
  const own=languageStore(real as never,'de');
  assert.deepEqual(await own.read(['progress:misafir','active-owner']),{'progress:misafir':'v','active-owner':'v'});
  await own.change({'active-owner':null},{'progress:misafir':'x'} as never);
  assert.deepEqual(seen,[['progress:dil-de:progress:misafir','progress:dil-de:active-owner'],{'progress:dil-de:active-owner':null},{'progress:dil-de:progress:misafir':'x'}]);
  assert.equal(languageStore(real as never,'tr'),real);
 });
});

describe('The trial journey',()=>{
 for(const language of TRIALS)it(`has ten whole worlds in ${language}`,()=>{
  const r=inside(language,`const {EXPEDITIONS}=await import('./lib/game/discovery.ts');const {MAIN_JOURNEY}=await import('./lib/game/main-journey.ts');const {bonusBoard,BONUS_WORDS,scanBonus}=await import('./lib/game/journey-bonus.ts');const {presentationBoard}=await import('./lib/game/journey-presentation.ts');
   const {normalize}=await import('./lib/game/catalog.ts');const {PILOT}=await import('./lib/i18n/pilot-worlds.ts');
   const lost=Object.values(PILOT.levels).flatMap(l=>l.placements.map(p=>p[0])).filter(w=>normalize(w)!==w);
   console.log(JSON.stringify({blocked:PILOT.blocked,lost,worlds:EXPEDITIONS.map(e=>[e.id,e.title,e.chapterIds.length]),chapters:MAIN_JOURNEY.length,bonus:EXPEDITIONS.map(e=>{const b=presentationBoard(bonusBoard(e.id),'bonus:'+e.id),word=BONUS_WORDS[e.id];return {word,grid:b.grid.map(x=>x.join('')),same:scanBonus(b.grid,word).length===b.targets.length};})}));`);
  assert.deepEqual(r.worlds.map((w:unknown[])=>w[0]),PILOT_WORLDS[language].worlds.map(w=>w.id));
  assert.deepEqual(r.worlds.map((w:unknown[])=>w[1]),PILOT_WORLDS[language].worlds.map(w=>w.title));
  assert.equal(r.chapters,200);assert.equal(r.worlds.length,10);for(const w of r.worlds)assert.equal(w[2],19);// The twentieth is the celebration.
  // Ñ is a letter of its own: a word must reach its target line whole.
  assert.deepEqual(r.lost,[]);
  // Its loose letters are drawn: in no direction may they spell what nobody should read.
  const lines=(grid:string[])=>[[0,1],[1,0],[1,1],[1,-1]].flatMap(([dr,dc])=>grid.flatMap((row,y)=>[...row].flatMap((_,x)=>{if(grid[y-dr!]?.[x-dc!]!==undefined)return [];let line='';for(let i=y,j=x;grid[i]?.[j]!==undefined;i+=dr!,j+=dc!)line+=grid[i]![j]!;return [line,[...line].reverse().join('')];})));
  const rude=(grid:string[],word:string)=>lines(grid).flatMap(line=>(r.blocked as string[]).filter(term=>line.includes(term)&&!word.includes(term)));
  assert.deepEqual(rude(['XXXK','XXCX','XUXX','FXXX'],'TULIP'),['FUCK']);
  for(const b of r.bonus)assert.deepEqual(rude(b.grid,b.word),[],'bonus '+b.word);
  // The bonus board once kept the frozen Turkish letters under an English word.
  const letters={en:/^[A-Z]+$/,de:/^[A-ZÄÖÜ]+$/,es:/^[A-ZÑ]+$/,fr:/^[A-Z]+$/}[language];
  for(const [i,b] of r.bonus.entries()){assert.equal(b.word,PILOT_WORLDS[language].details[PILOT_WORLDS[language].worlds[i]!.id]!.bonus);assert.ok(b.same,b.word);for(const row of b.grid)assert.match(row,letters);}
 });
 for(const language of TRIALS)it(`keeps every special board of ${language} readable, reachable and clean`,()=>{
  const r=run([...FLAGS,'--import','./scripts/i18n/dil-kancasi.mjs','tests/special-boards.test.ts'],{KT_DIL:language});assert.equal(r.code,0,r.text.slice(-3000));assert.match(r.text,/ice never hides/);
 });
 it('counts one and many in the player’s language',()=>{
  const code=`const {t}=await import('./lib/i18n/index.ts');console.log(JSON.stringify([t('{0} bulundu · {1} kelime kaldı','CAT',1),t('{0} bulundu · {1} kelime kaldı','CAT',2),t(' harf'),t('Bu cümle yok')]));`;
  assert.deepEqual(inside('en',code).slice(0,2),['CAT found · 1 word to go','CAT found · 2 words to go']);
  assert.deepEqual(inside('de',code).slice(0,2),['CAT gefunden · noch 1 Wort','CAT gefunden · noch 2 Wörter']);
  assert.deepEqual(inside('es',code).slice(0,2),['CAT encontrada · falta 1 palabra','CAT encontrada · faltan 2 palabras']);
  assert.deepEqual(inside('fr',code).slice(0,2),['CAT trouvé · encore 1 mot','CAT trouvé · encore 2 mots']);
  // French says “0 mot”; the others say “0 words”.
  const none=`const {t}=await import('./lib/i18n/index.ts');console.log(JSON.stringify(t('{0} kelime',0)));`;
  assert.deepEqual(['en','de','es','fr'].map(l=>inside(l,none)),['0 words','0 Wörter','0 palabras','0 mot']);
  assert.equal(inside('en',code)[3],'Bu cümle yok');
 });
});

describe('The language gates',()=>{
 it('the boards are the ones the word lists give',()=>{const r=run([...FLAGS,'scripts/i18n/uret.mts','--denetle']);assert.equal(r.code,0,r.text);});
 const check=(change?:(worlds:typeof PILOT_WORLDS)=>void)=>{
  const copy=structuredClone(PILOT_WORLDS) as typeof PILOT_WORLDS;change?.(copy);const file=path.join(folder,'tahta.ts');writeFileSync(file,`const DATA=${JSON.stringify(copy)};export const pilotWorlds=language=>DATA[language];`);
  return run([...FLAGS,'scripts/i18n/tahta-denetimi.mjs','--dosya',file]);
 };
 it('the independent board check passes them and refuses damaged ones',()=>{
  assert.equal(check().code,0);
  const level=(w:typeof PILOT_WORLDS,language:TrialLanguage,id:string)=>w[language].levels[id] as unknown as {grid:string[];hiddenIds:string[];placements:unknown[][]};
  for(const [name,change] of [
   ['a letter',w=>{const l=level(w,'en','amsterdam-bahar-5');l.grid[l.placements[0]![1] as number]='Z'.repeat(8);}],
   ['a rude row',w=>{level(w,'en','kyoto-sonbahar-20').grid[0]='ASSASSASS';}],
   ['a Turkish letter',w=>{level(w,'de','amsterdam-bahar-2').grid[7]='ŞŞŞŞŞŞŞ';}],
   ['an accent on a Spanish board',w=>{const l=level(w,'es','nil-gun-batimi-3');l.grid[0]=l.grid[0]!.replace(/./,'É');}],
   ['a changed French clue',w=>{(w.fr.levels['paris-aksamustu-7'] as unknown as {clues:Record<string,string>}).clues['TAXI']='Un taxi jaune';}],
   ['a missing hidden word',w=>{level(w,'en','kyoto-sonbahar-1').hiddenIds.pop();}],
   ['a missing chapter',w=>{delete (w.de.levels as Record<string,unknown>)['izlanda-ates-buz-7'];}],
  ] as [string,(w:typeof PILOT_WORLDS)=>void][])assert.equal(check(change).code,1,name);
 });
 it('every sentence a trial player can meet is translated',()=>{const r=run(['scripts/i18n/denetle.mjs','--liste']);assert.equal(r.code,0,r.text);});
 it('the translation gate refuses a missing, a broken and an unused sentence',()=>{
  const table=JSON.parse(readFileSync('lib/i18n/catalogue.json','utf8')) as Record<string,string[]>;
  const gate=(change:(t:Record<string,string[]>)=>void)=>{const copy=structuredClone(table);change(copy);const file=path.join(folder,'katalog.json');writeFileSync(file,JSON.stringify(copy));return run(['scripts/i18n/denetle.mjs','--katalog',file]).code;};
  assert.equal(gate(()=>{}),0);
  assert.equal(gate(t=>{delete t['{0} harf'];}),1);
  assert.equal(gate(t=>{delete t['kelime'];}),1);
  assert.equal(gate(t=>{t['{0} harf']![0]='letters';}),1);
  assert.equal(gate(t=>{t['Kapat']![2]='Kapatış';}),1);
  assert.equal(gate(t=>{t['Kapat']!.pop();}),1);
  assert.equal(gate(t=>{t['Kelimeler']![3]=' ';}),1);
  assert.equal(gate(t=>{t['Nasıl oynanır?']![3]='Comment jouer ?';}),1);
  assert.equal(gate(t=>{t['Kodda olmayan cümle']=['a','b','c','d'];}),1);
 });
});

describe('A new player is asked once in the language of the phone',()=>{
 it('offers a language the game knows, English to the rest and nothing to Turkish readers',()=>{
  for(const [phone,offer] of [[['tr-TR'],null],[['tr'],null],[['tr-TR','en-US'],null],[['en-TR','tr-TR'],null],[['en-US'],'en'],[['en-GB','de-DE'],'en'],[['de-AT'],'de'],[['es-419'],'es'],[['fr-CA','en-CA'],'fr'],[['it-IT','fr-FR'],'fr'],[['it-IT','tr-TR'],null],[['ja-JP'],'en'],[['zh-Hans-CN'],'en'],[[],null],[[''],null]] as const)
   assert.equal(offeredLanguage(phone),offer,phone.join());
 });
 it('does not ask on a phone in English that lives in Turkey, though the web view leaves Turkish out of the list',()=>{
  // Measured in the iOS 26 simulator with the languages en-TR, tr-TR: the question opened.
  for(const zone of ['Europe/Istanbul','Asia/Istanbul','Turkey'])assert.equal(offeredLanguage(['en-US','en'],zone),null,zone);
  assert.equal(offeredLanguage(['en-US','en'],'Europe/London'),'en');assert.equal(offeredLanguage(['de-DE'],'Europe/Berlin'),'de');
  for(const own of ['de','es','fr'])assert.equal(offeredLanguage([own+'-'+own.toUpperCase()],'Europe/Istanbul'),own,'a German, Spanish or French phone is asked in Turkey too');
 });
 it('remembers the answer for the whole phone, also when the language is chosen in Settings',()=>{
  const phone=memory();assert.equal(languageAsked(phone),false);
  rememberLanguageAsked(languageStorage(phone,'en'));assert.equal(languageAsked(phone),true);assert.equal(languageAsked(languageStorage(phone,'de')),true);
  assert.equal(languageAsked({getItem(){throw new Error('closed');}}),true);
  assert.match(readFileSync('components/game/LanguageSettings.tsx','utf8'),/rememberLanguageAsked\(\);\s*if\(chooseLanguage\(chosen\)\)/);
 });
 it('closes by itself when a save or an invitation arrives after the question opened',()=>assert.match(readFileSync('components/game/LanguageOffer.tsx','utf8'),/if\(!offer\|\|!fresh\)return null;/));
 it('never switches by itself: only the button writes the choice',()=>{
  const code=readFileSync('components/game/LanguageOffer.tsx','utf8');
  assert.equal(code.match(/chooseLanguage\(/g)!.length,1);assert.match(code,/const go=\(\)=>\{[^}]*rememberLanguageAsked\(\);if\(chooseLanguage\(offer\)\)location\.reload\(\)/);
  assert.match(readFileSync('components/game/App.tsx','utf8'),/LANGUAGE_CHOICE&&!TRIAL_LANGUAGE&&<LanguageOffer fresh=/);
 });
});

describe('A chapter title keeps to one line on the smallest phone',()=>{
 const trial=TRIALS.flatMap(l=>Object.entries(PILOT_WORLDS[l].levels).map(([id,level])=>({id:l+' '+id,title:level.band,clues:!!level.clues})));
 const turkish=MAIN_JOURNEY.map(({chapter:c})=>({id:c.id,title:worldChapter(c.id,c.revision)?.topic??c.title,clues:!!c.clues}));
 it('is never wider than the 320 px band can hold (measured with scripts/visual/dil-taramasi.mjs)',()=>{
  assert.deepEqual([...trial,...turkish].filter(t=>!t.clues&&titleWidth(t.title)>TITLE_LIMIT).map(t=>`${t.id} ${t.title} ${titleWidth(t.title)}`),[]);
 });
 it('says "riddle" once: in the title or in the tag, never in both',()=>{
  assert(trial.filter(t=>t.clues).every(t=>saysRiddle(t.title)));assert(!trial.some(t=>!t.clues&&saysRiddle(t.title)));
  assert(saysRiddle('Paris bilmecesi'));assert(!saysRiddle('Yüzen çiçek pazarı'));
 });
});

describe('Every medal can be struck in a trial journey',()=>{
 for(const language of TRIALS)it(language,()=>{
  const goals=inside(language,`const {MEDALS}=await import('./lib/game/medals.ts');console.log(JSON.stringify(Object.fromEntries(MEDALS.map(m=>[m.id,m.at]))))`) as Record<string,number[]>;
  const pilot=PILOT_WORLDS[language],levels=Object.values(pilot.levels),most:Record<string,number>={kasif:pilot.worlds.length,yildiz:levels.length*3,defter:levels.reduce((sum,l)=>sum+l.placements.length,0),uzak:pilot.worlds.length,bilmece:levels.filter(l=>l.clues).length};
  for(const [id,limit] of Object.entries(most)){assert(goals[id]![2]!<=limit,`${id} ${goals[id]} > ${limit}`);assert(goals[id]![0]!<goals[id]![1]!&&goals[id]![1]!<goals[id]![2]!);}
 });
});
