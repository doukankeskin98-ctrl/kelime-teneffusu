/** Zorluk dalgasının verisini üretir: node … scripts/journey-content/dalga/uret.mts [--yaz | --denetle | --liste]
 *  Gizli kelime azalırken en zor yerleşen kelime açılır; artarken başlığın ele vermediği, bilinen bir kelime gizlenir. */
import {readFileSync,writeFileSync} from 'node:fs';
import {AUTHORED_JOURNEY} from '../../../lib/game/authored-journey.ts';
import {EXPEDITIONS,expeditionBonusId} from '../../../lib/game/discovery.ts';
import {mainChapter} from '../../../lib/game/main-journey.ts';
import {dalga} from './dalga-tablosu.mjs';
import {gizlenemez} from '../yeni-dunyalar/araclar/gizli.mjs';
const read=(name:string)=>readFileSync(new URL(name,import.meta.url),'utf8');
const rank=new Map(read('../kaynaklar/tr_50k.txt').split('\n').map((s,i)=>[s.split(' ')[0]!.toLocaleUpperCase('tr-TR'),i]));
const closed=new Map(read('gizlenmez.txt').split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('#')).map(s=>{const [n,words]=s.split('|').map(x=>x.trim());return [Number(n),new Set(words!.split(/\s+/))] as const;}));
const out:Record<string,string[]>={},list:string[]=[],errors:string[]=[];
EXPEDITIONS.forEach((world,w)=>[...world.chapterIds,expeditionBonusId(world)].forEach((id,i)=>{
 const level=AUTHORED_JOURNEY[id],want=dalga(w+1,i+1) as number|null,number=mainChapter(id)?.number;
 if(!level||want===null||level.clues||number===undefined)return;
 const words=level.placements.map(([text,r,c,y,x],g)=>{const dr=Math.sign(y-r),dc=Math.sign(x-c);return {id:g+'.0',text,hard:(dr&&dc?2:0)+(dr<0||dr===0&&dc<0?3:0)+[...text].length*.5};});
 let hidden=words.filter(o=>level.hiddenIds.includes(o.id));
 const before=hidden.length;
 while(hidden.length>want){const worst=[...hidden].sort((a,b)=>b.hard-a.hard)[0]!;hidden=hidden.filter(o=>o!==worst);}
 if(hidden.length<want){
  const free=words.filter(o=>!hidden.includes(o)&&!gizlenemez(o.text,level.band,number,99)&&!closed.get(number)?.has(o.text)&&[...o.text].length>=4&&[...o.text].length<=9)
   .sort((a,b)=>(rank.get(a.text)??99999)-(rank.get(b.text)??99999));
  // The first two words of the list always stay readable: they set the subject.
  for(const o of free.filter(o=>words.indexOf(o)>1)){if(hidden.length>=want)break;hidden.push(o);list.push(`${number} | ${level.band} | ${o.text}`);}
 }
 if(hidden.length!==want)errors.push(`${number} ${level.band}: ${want} istendi, ${hidden.length} olabildi`);
 if(hidden.length>words.length*.6)errors.push(`${number}: ${words.length} kelimenin ${hidden.length} tanesi gizli`);
 if(hidden.length!==before||hidden.some(o=>!level.hiddenIds.includes(o.id)))out[id]=words.filter(o=>hidden.includes(o)).map(o=>o.id);
}));
const text=`/** Üretilmiş dosya: scripts/journey-content/dalga/uret.mts --yaz. Zorluk dalgası: hangi kelime yalnız ilk harfiyle görünür.\n * Yalnız gösterimdir; tahta, cevap, kayıt ve yıldız aynı kalır. */\nexport const WAVE_HIDDEN:Readonly<Record<string,readonly string[]>>={\n${Object.entries(out).map(([id,ids])=>` '${id}':[${ids.map(x=>`'${x}'`).join(',')}],`).join('\n')}\n};\n`;
const file=new URL('../../../lib/game/difficulty-wave-data.ts',import.meta.url),mode=process.argv[2];
if(mode==='--liste')console.log(list.join('\n'));
if(mode==='--yaz'&&!errors.length)writeFileSync(file,text);
if(mode==='--denetle'&&readFileSync(file,'utf8')!==text)errors.push('difficulty-wave-data.ts güncel değil: --yaz ile yeniden üret');
for(const e of errors)console.error('HATA',e);
console.error(`${Object.keys(out).length} bölüm değişti, ${list.length} kelime yeni gizlendi, ${errors.length} hata`);
process.exit(errors.length?1:0);
