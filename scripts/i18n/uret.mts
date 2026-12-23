/** Deneme dillerinin tahtalarını kurar ve lib/i18n/pilot-data.ts dosyasını yazar. Aynı banka aynı dosyayı verir.
 *  Kullanım: node --experimental-strip-types scripts/i18n/uret.mts [--denetle] */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {hash,random} from '../../lib/game/engine.ts';
import {DILLER,bankaOku,hedef,TEKRAR,UYGUNSUZ,tersi,eleVerir} from './kurallar.mjs';
type Cell=[number,number];type Yer={text:string;a:Cell;d:Cell};
type Bolum={band:string;grid:string[];placements:[string,number,number,number,number][];hiddenIds:string[];tier:string;clues?:Record<string,string>};
const YON:Cell[]=[[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]];
const capraz=(d:Cell)=>d[0]!==0&&d[1]!==0,ters=(d:Cell)=>YON.indexOf(d)>=4;
const hedefDosya=new URL('../../lib/i18n/pilot-data.ts',import.meta.url);
/** Bütün yönlerdeki geçişler: [satır, sütun, yön]. */
function gecisler(grid:string[][],text:string){const out:[number,number,Cell][]=[],h=[...text];
 for(let r=0;r<grid.length;r++)for(let c=0;c<grid[0]!.length;c++)if(grid[r]![c]===h[0])for(const d of YON)if(h.every((x,i)=>grid[r+d[0]*i]?.[c+d[1]*i]===x))out.push([r,c,d]);return out;}
function kur(dil:'en'|'de',anahtar:string,secilen:string[],yasak:string[],H:ReturnType<typeof hedef>):{grid:string[][];yerler:Yer[];puan:number}|null{
 const dolgu=[...DILLER[dil].dolgu],sira=[...secilen].sort((a,b)=>b.length-a.length);let best:{grid:string[][];yerler:Yer[];puan:number}|null=null,sayi=0;
 for(let deneme=0;deneme<1500&&sayi<24;deneme++){
  const rand=random(hash(`${dil}:${anahtar}:${deneme}`)),grid=Array.from({length:H.R},()=>Array<string>(H.C).fill('')),yerler:Yer[]=[],say=new Map<Cell,number>();let cap=0,rev=0,adim=0;
  const koy=(i:number):boolean=>{
   if(i===sira.length)return true;if(++adim>1500)return false;
   const w=[...sira[i]!],kalan=sira.length-i;if(H.yon.cap[0]!-cap>kalan||H.yon.ters[0]!-rev>kalan)return false;
   const aday:{a:Cell;d:Cell;s:number}[]=[];
   for(const d of YON){
    if(capraz(d)?cap>=H.yon.cap[1]!:H.yon.cap[0]!-cap>=kalan)continue;if(ters(d)?rev>=H.yon.ters[1]!:H.yon.ters[0]!-rev>=kalan)continue;
    if((say.get(d)??0)>=Math.max(2,Math.ceil(sira.length/4)))continue;
    for(let r=0;r<H.R;r++)for(let c=0;c<H.C;c++){const y=r+d[0]*(w.length-1),x=c+d[1]*(w.length-1);if(y<0||x<0||y>=H.R||x>=H.C)continue;
     let kes=0,uy=true;for(let k=0;k<w.length;k++){const g=grid[r+d[0]*k]![c+d[1]*k];if(g){if(g!==w[k]){uy=false;break;}kes++;}}
     if(!uy||kes===w.length||H.yon.kes[1]===0&&kes)continue;
     aday.push({a:[r,c],d,s:kes*(H.yon.kes[1]!<9?.6:2)+rand()*2.6+(capraz(d)&&cap<H.yon.cap[0]!?2:0)+(ters(d)&&rev<H.yon.ters[0]!?2:0)});}}
   aday.sort((a,b)=>b.s-a.s);
   for(const s of aday.slice(0,5)){
    const once=w.map((h,k)=>{const eski=grid[s.a[0]+s.d[0]*k]![s.a[1]+s.d[1]*k]!;grid[s.a[0]+s.d[0]*k]![s.a[1]+s.d[1]*k]=h;return eski;});
    yerler.push({text:sira[i]!,a:s.a,d:s.d});say.set(s.d,(say.get(s.d)??0)+1);if(capraz(s.d))cap++;if(ters(s.d))rev++;
    if(koy(i+1))return true;
    yerler.pop();say.set(s.d,say.get(s.d)!-1);if(capraz(s.d))cap--;if(ters(s.d))rev--;w.forEach((_,k)=>{grid[s.a[0]+s.d[0]*k]![s.a[1]+s.d[1]*k]=once[k]!;});}
   return false;};
  if(!koy(0)||cap<H.yon.cap[0]!||rev<H.yon.ters[0]!||new Set(yerler.map(y=>y.d)).size<H.yon.yonAz)continue;
  const kullan=new Map<string,number>();for(const y of yerler)[...y.text].forEach((_,k)=>{const a=`${y.a[0]+y.d[0]*k},${y.a[1]+y.d[1]*k}`;kullan.set(a,(kullan.get(a)??0)+1);});
  const kesisme=[...kullan.values()].filter(n=>n>1).length;if(kesisme<H.yon.kes[0]!||kesisme>H.yon.kes[1]!)continue;
  const icinde=(r:number,c:number,d:Cell,n:number)=>yerler.some(y=>{const h=new Set([...y.text].map((_,k)=>`${y.a[0]+y.d[0]*k},${y.a[1]+y.d[1]*k}`));return Array.from({length:n},(_,k)=>h.has(`${r+d[0]*k},${c+d[1]*k}`)).every(Boolean);});
  const temizMi=()=>{for(const y of yerler)if(gecisler(grid,y.text).some(([r,c,d])=>!icinde(r,c,d,y.text.length)))return false;
   for(const k of [...UYGUNSUZ[dil],...yasak])if(gecisler(grid,k).some(([r,c,d])=>!icinde(r,c,d,k.length)))return false;return true;};
  if(!temizMi())continue;
  let temiz=false;
  for(let f=0;f<60&&!temiz;f++){for(let r=0;r<H.R;r++)for(let c=0;c<H.C;c++)if(!kullan.has(`${r},${c}`))grid[r]![c]=dolgu[Math.floor(rand()*dolgu.length)]!;temiz=temizMi();}
  if(!temiz)continue;sayi++;
  // Kelimeler tahtaya yayılsın: her çeyrekte harf olsun, kesişme zengin olsun.
  const ceyrek=[0,0,0,0];for(const a of kullan.keys()){const [r,c]=a.split(',').map(Number) as Cell;ceyrek[(r*2<H.R?0:2)+(c*2<H.C?0:1)]!++;}
  const puan=(H.yon.kes[1]!<9?0:kesisme*2)+Math.min(...ceyrek)*1.5+new Set(yerler.map(y=>y.d)).size;
  if(!best||puan>best.puan)best={grid:grid.map(r=>[...r]),yerler:[...yerler],puan};
 }
 return best;
}
const sonuc:Record<string,unknown>={},ozet:string[]=[];let hata=0;
for(const dil of ['en','de'] as const){
 const dunyalar=bankaOku(dil),son=new Map<string,number>(),levels:Record<string,Bolum>={},details:Record<string,unknown>={};
 for(const d of dunyalar){details[d.id]={pieces:d.parca,notes:d.not,bonus:d.bonus};
  for(const b of d.bolumler){
   const n=(d.no-1)*20+b.sira,H=hedef(d.no,b.sira,b.bilmece,b.kelimeler.filter(w=>w.length>8).length),dar=Math.min(H.C,H.R),genis=Math.max(H.C,H.R);
   const sec=(haric:Set<string>)=>{const ch:string[]=[];let uzun=0,uc=0;for(const w of b.kelimeler){if(ch.length===H.kelime)break;
    if(haric.has(w)||w.length>genis||n-(son.get(w)??-1e9)<TEKRAR)continue;if(ch.some(c=>c.includes(w)||w.includes(c)||c.includes(tersi(w))||w.includes(tersi(c))))continue;
    if(w.length>dar){if(uzun)continue;uzun++;}if(w.length===3){if(uc>=2)continue;uc++;}ch.push(w);}return ch;};
   let secilen=sec(new Set()),kurulan=secilen.length===H.kelime?kur(dil,`${n}`,secilen,b.kelimeler.filter(w=>!secilen.includes(w)),H):null;
   if(!kurulan)for(const w of [...secilen].sort((a,b)=>b.length-a.length)){const alt=sec(new Set([w]));if(alt.length<H.kelime)continue;const k=kur(dil,`${n}:${w}`,alt,b.kelimeler.filter(x=>!alt.includes(x)),H);if(k){secilen=alt;kurulan=k;break;}}
   if(!kurulan){hata++;ozet.push(`${dil} ${d.no}-${b.sira} ${b.baslik}: KURULAMADI (${secilen.length}/${H.kelime} kelime)`);continue;}
   for(const w of secilen)son.set(w,n);
   // Gizlenen kelime konunun merkezinden gelir (bankada önde), başlık onu ele vermez, ilk harfi listede tek olur.
   const uygun=secilen.filter(w=>w.length>=4&&w.length<=8&&!eleVerir(w,b.baslik,DILLER[dil].locale)),ilk=new Set<string>(),gizli:string[]=[];
   for(const w of uygun)if(gizli.length<H.gizli&&!ilk.has(w[0]!)){gizli.push(w);ilk.add(w[0]!);}
   for(const w of uygun)if(gizli.length<H.gizli&&!gizli.includes(w))gizli.push(w);
   if(gizli.length<H.gizli){hata++;ozet.push(`${dil} ${n}: gizli kelime yetmedi`);}
   levels[`${d.id}-${b.sira}`]={band:b.baslik,grid:kurulan.grid.map(r=>r.join('')),placements:secilen.map(w=>{const y=kurulan.yerler.find(y=>y.text===w)!;return [w,y.a[0],y.a[1],y.a[0]+y.d[0]*(w.length-1),y.a[1]+y.d[1]*(w.length-1)];}),
    hiddenIds:gizli.map(w=>`${secilen.indexOf(w)}.0`),tier:H.tier,...(b.bilmece?{clues:Object.fromEntries(secilen.map(w=>[w,b.tanim[w]!]))}:{})};
   ozet.push(`${dil} ${String(n).padStart(2)} ${H.tier.padEnd(7)} ${H.C}×${H.R} ${secilen.length}k ${gizli.length}g  ${b.baslik}: ${secilen.map(w=>gizli.includes(w)?w[0]+'✱':w).join(' ')}`);
  }}
 sonuc[dil]={worlds:dunyalar.map(d=>({number:d.no,id:d.id,title:d.baslik})),details,alphabet:[...new Set(DILLER[dil].dolgu)].join(''),levels};
}
if(process.argv.includes('--ozet'))console.log(ozet.join('\n'));else console.log(ozet.filter(s=>/KURULAMADI|yetmedi/.test(s)).join('\n')||'120 tahta kuruldu');
if(hata){console.error(`${hata} HATA`);process.exit(1);}
const satir=(dil:string)=>{const p=sonuc[dil] as {levels:Record<string,Bolum>};const {levels,...rest}=p;return ` ${dil}:{...${JSON.stringify(rest)},levels:{\n${Object.entries(levels).map(([k,v])=>`  ${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n }}`;};
const kod=`// Generated by scripts/i18n/uret.mts from scripts/i18n/dunyalar. Do not edit.\nimport type {Pilot} from './pilot.ts';\nexport const PILOT_WORLDS:Readonly<Record<'en'|'de',Pilot>>={\n${satir('en')},\n${satir('de')}\n};\n`;
if(process.argv.includes('--denetle')){if(!existsSync(hedefDosya)||readFileSync(hedefDosya,'utf8')!==kod){console.error('pilot-data.ts bankayla aynı değil: uret.mts yeniden çalıştırılmalı.');process.exit(1);}console.log('pilot-data.ts güncel');}
else writeFileSync(hedefDosya,kod);
