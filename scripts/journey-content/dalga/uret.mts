/** Zorluk dalgasının verisini üretir: node … scripts/journey-content/dalga/uret.mts [--yaz | --denetle | --liste]
 *  Gizli kelime azalırken en zor yerleşen kelime açılır; artarken başlığın ele vermediği, bilinen bir kelime gizlenir. */
import {readFileSync,writeFileSync} from 'node:fs';
import {AUTHORED_JOURNEY} from '../../../lib/game/authored-journey.ts';
import {EXPEDITIONS,expeditionBonusId} from '../../../lib/game/discovery.ts';
import {mainChapter} from '../../../lib/game/main-journey.ts';
import {hedef,rahat} from './dalga-tablosu.mjs';
import {bolumPuani} from './puan.mts';
import {gizlenemez} from '../yeni-dunyalar/araclar/gizli.mjs';
const read=(name:string)=>readFileSync(new URL(name,import.meta.url),'utf8');
const rank=new Map(read('../kaynaklar/tr_50k.txt').split('\n').map((s,i)=>[s.split(' ')[0]!.toLocaleUpperCase('tr-TR'),i]));
const closed=new Map(read('gizlenmez.txt').split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('#')).map(s=>{const [n,words]=s.split('|').map(x=>x.trim());return [Number(n),new Set(words!.split(/\s+/))] as const;}));
const out:Record<string,string[]>={},list:string[]=[],errors:string[]=[],short:string[]=[];
// A breather (place from zero) never passes the hard chapter before it by more than this.
const BREATH:Record<number,[number,number]>={9:[7,2],14:[12,2],16:[15,-4]};
const done=new Map<string,number>();
const most=(id:string)=>Math.floor(AUTHORED_JOURNEY[id]!.placements.length*.6);
EXPEDITIONS.forEach((world,w)=>[...world.chapterIds,expeditionBonusId(world)].forEach((id,i,all)=>{
 const level=AUTHORED_JOURNEY[id],aim=hedef(w+1,i+1) as number|null,number=mainChapter(id)?.number;
 if(!level||aim===null||level.clues||number===undefined)return;
 // One hidden word is worth four points. At most three words in five may hide, and only an opening or a breather may ease.
 // Nothing in a twenty-chapter world passes its finale.
 const finale=all.length===20&&i!==18?all[18]!:undefined,rest=finale?BREATH[i]:undefined,hard=rest?done.get(all[rest[0]]!):undefined,
  peak=finale?Math.floor((Math.min(bolumPuani(finale,most(finale)),hard===undefined?999:hard+rest![1])-bolumPuani(id,0))/4):99;
 let want=Math.min(peak,Math.max(rahat(w+1,i+1)?1:level.hiddenIds.length,Math.min(most(id),all.length===20&&i===18?99:Math.round((aim-bolumPuani(id,0))/4))));
 const words=level.placements.map(([text,r,c,y,x],g)=>{const dr=Math.sign(y-r),dc=Math.sign(x-c);return {id:g+'.0',text,hard:(dr&&dc?2:0)+(dr<0||dr===0&&dc<0?3:0)+[...text].length*.5};});
 let hidden=words.filter(o=>level.hiddenIds.includes(o.id));
 const before=hidden.length;
 while(hidden.length>want){const worst=[...hidden].sort((a,b)=>b.hard-a.hard)[0]!;hidden=hidden.filter(o=>o!==worst);}
 if(hidden.length<want){
  const free=words.filter(o=>!hidden.includes(o)&&!gizlenemez(o.text,level.band,number,99)&&!closed.get(number)?.has(o.text)&&[...o.text].length>=4&&[...o.text].length<=9)
   .sort((a,b)=>(rank.get(a.text)??99999)-(rank.get(b.text)??99999));
  // The first two words of the list always stay readable: they set the subject.
  for(const o of free.filter(o=>words.indexOf(o)>1)){if(hidden.length>=want)break;hidden.push(o);list.push(`${number} | ${level.band} | ${o.text}`);}
  // A board without enough fair words to hide stays one or two short of its aim.
  if(hidden.length<want&&want-hidden.length<=2){short.push(`${number} ${level.band}: ${want} yerine ${hidden.length}`);want=hidden.length;}
 }
 done.set(id,bolumPuani(id,hidden.length));
 if(hidden.length!==want)errors.push(`${number} ${level.band}: ${want} istendi, ${hidden.length} olabildi`);
 if(hidden.length>words.length*.6)errors.push(`${number}: ${words.length} kelimenin ${hidden.length} tanesi gizli`);
 if(hidden.length!==before||hidden.some(o=>!level.hiddenIds.includes(o.id)))out[id]=words.filter(o=>hidden.includes(o)).map(o=>o.id);
}));
const text=`/** Üretilmiş dosya: scripts/journey-content/dalga/uret.mts --yaz. Zorluk dalgası: hangi kelime yalnız ilk harfiyle görünür.\n * Yalnız gösterimdir; tahta, cevap, kayıt ve yıldız aynı kalır. */\nexport const WAVE_HIDDEN:Readonly<Record<string,readonly string[]>>={\n${Object.entries(out).map(([id,ids])=>` '${id}':[${ids.map(x=>`'${x}'`).join(',')}],`).join('\n')}\n};\n`;
const file=new URL('../../../lib/game/difficulty-wave-data.ts',import.meta.url),mode=process.argv[2];
if(mode==='--liste')console.log(list.join('\n'));
if(mode==='--yaz'&&!errors.length)writeFileSync(file,text);
if(mode==='--denetle'&&readFileSync(file,'utf8')!==text)errors.push('difficulty-wave-data.ts güncel değil: --yaz ile yeniden üret');
if(mode==='--liste')console.error(short.join('\n'));
for(const e of errors)console.error('HATA',e);
console.error(`${Object.keys(out).length} bölüm değişti, ${list.length} kelime yeni gizlendi, ${errors.length} hata`);
process.exit(errors.length?1:0);
