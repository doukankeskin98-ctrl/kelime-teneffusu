// Arena'nın diğer dillerdeki kelimeleri: node … scripts/i18n/arena-uret.mts [--denetle]
// Kaynak o dilin yolculuğu (pilot-data.ts); sunucu bütün bölümleri değil yalnız bu küçük listeyi taşır.
import {readFileSync,writeFileSync} from 'node:fs';
import {pilotWorlds} from '../../lib/i18n/pilot-data.ts';
import {MAIN_JOURNEY} from '../../lib/game/main-journey.ts';
const LANGUAGES=['en','de','es','fr'] as const,file=new URL('../../lib/game/arena-languages-data.ts',import.meta.url);
const theme=new Map(MAIN_JOURNEY.map(m=>[m.chapter.id,m.chapter.themeId]));
const out:Record<string,unknown>={};
for(const language of LANGUAGES){
 const pilot=pilotWorlds(language),topics:string[]=[],clues:string[]=[],known=new Set<string>();
 const fits=(word:string)=>{const n=[...word].length,back=[...word].reverse().join('');return n>=3&&n<=8&&!pilot.blocked.some(b=>word.includes(b)||back.includes(b));};
 for(const [id,level] of Object.entries(pilot.levels)){
  const words=level.placements.map(p=>p[0]).filter(fits);
  if(level.clues)for(const word of words){const clue=level.clues[word];if(!clue)throw new Error(`${language} ${id} ${word}: tanım yok`);if(!known.has(word)){known.add(word);clues.push(`${word}|${theme.get(id)??'gezi'}|${clue}`);}}
  // A riddle chapter lends its riddles; a topic round lists its words, so it never takes a riddle's name.
  else topics.push(`${id}|${theme.get(id)??'gezi'}|${level.band}|${words.join(' ')}`);
 }
 // Filler letters are as frequent as in the words themselves, so no board gives its answers away.
 const all=topics.flatMap(t=>[...t.split('|')[3]!.replaceAll(' ','')]),count=new Map<string,number>();for(const c of all)count.set(c,(count.get(c)??0)+1);
 const letters=[...count].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(([c,n])=>c.repeat(Math.max(1,Math.round(n/all.length*80)))).join('');
 out[language]={letters,blocked:pilot.blocked.join(' '),topics,clues};
}
const text=`/** Üretilir: scripts/i18n/arena-uret.mts. Elle değiştirme. */\nexport const ARENA_LANGUAGE_DATA=${JSON.stringify(out,null,1).replace(/^ {3,}/gm,'  ')} as const;\n`;
if(process.argv.includes('--denetle')){if(readFileSync(file,'utf8')!==text){console.error('Arena kelimeleri güncel değil: arena-uret.mts çalıştır.');process.exit(1);}console.log('Arena kelimeleri güncel.');}
else{writeFileSync(file,text);console.log((text.length/1024).toFixed(0)+' KB');}
