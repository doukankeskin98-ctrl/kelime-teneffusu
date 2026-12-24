/** Deneme dillerinin tahtalarını bankadan bağımsız doğrular. Üreticinin hiçbir sonucuna güvenmez; hata varsa çıkış kodu 1.
 *  Kullanım: node --experimental-strip-types scripts/i18n/tahta-denetimi.mjs [--dosya <pilot-data.ts>] */
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
/** LOCHER ile Löcher aynı köktendir: karşılaştırma noktasız harfle yapılır. */
const sade=x=>x.normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ß','SS');
import {DILLER,EGRI,UYGUNSUZ,bankaOku,eleVerir,tersi,yalin,TEKRAR} from './kurallar.mjs';
const at=process.argv.indexOf('--dosya'),dosya=at>0?pathToFileURL(resolve(process.argv[at+1])):new URL('../../lib/i18n/pilot-data.ts',import.meta.url);
const {pilotWorlds}=await import(dosya.href);
const HATA=[],YON=[[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]];
let tahta=0;
for(const dil of Object.keys(DILLER)){
 const P=pilotWorlds(dil),kural=DILLER[dil],son=new Map(),e=(yer,s)=>HATA.push(`${dil} ${yer}: ${s}`),banka=bankaOku(dil);
 if(!P){HATA.push(`${dil}: dil yok`);continue;}
 if(P.worlds.length!==EGRI.length)e('dünya',`${EGRI.length} dünya bekleniyordu, ${P.worlds.length}`);
 if(Object.keys(P.levels).length!==EGRI.length*20)e('bölüm',`${EGRI.length*20} bölüm bekleniyordu, ${Object.keys(P.levels).length}`);
 for(const d of banka){
  const w=P.worlds.find(x=>x.id===d.id),det=P.details[d.id];
  if(!w||w.title!==d.baslik||w.number!==d.no)e(d.id,'dünya adı ya da sırası bankadan farklı');
  if(det?.pieces?.length!==6||det?.notes?.length!==6)e(d.id,'altı çıkartma ve altı not olmalı');
  for(const p of det?.pieces??[])if(p.length>24)e(d.id,`çıkartma adı uzun: ${p}`);
  if(!kural.harf.test(det?.bonus??''))e(d.id,'bonus kelimesi bozuk');
  if(d.bolumler.length!==20)e(d.id,'20 bölüm olmalı');
  let onceki=0;
  for(const b of d.bolumler){
   const yer=`${(d.no-1)*20+b.sira} ${b.baslik}`,L=P.levels[`${d.id}-${b.sira}`],n=(d.no-1)*20+b.sira;if(!L){e(yer,'tahta yok');continue;}tahta++;
   const R=L.grid.length,C=[...L.grid[0]].length,G=L.grid.map(s=>[...s]);
   if(R>9||C>9||R<8||C<7)e(yer,`ölçü ${C}×${R}`);if(G.some(s=>s.length!==C))e(yer,'satırlar eşit değil');
   if(L.grid.some(s=>!kural.harf.test(s)))e(yer,'alfabede olmayan harf');
   if(L.band!==b.baslik)e(yer,'başlık bankadan farklı');
   const kelimeler=L.placements.map(p=>p[0]),[bek,gizBek]=EGRI[d.no-1][b.sira-1];
   if(kelimeler.length!==(b.bilmece?8:bek))e(yer,`kelime sayısı ${kelimeler.length}, beklenen ${bek}`);
   if(kelimeler.length>12)e(yer,'12 kelimeden çok');if(new Set(kelimeler).size!==kelimeler.length)e(yer,'aynı kelime iki kez');
   if(L.hiddenIds.length!==(b.bilmece?0:gizBek))e(yer,`gizli sayısı ${L.hiddenIds.length}, beklenen ${gizBek}`);
   for(const id of L.hiddenIds){const w=kelimeler[Number(id.split('.')[0])];if(!w||!/^\d+\.0$/.test(id)){e(yer,`gizli kimlik bozuk: ${id}`);continue;}if(w.length<4)e(yer,`3 harfli gizli: ${w}`);if(eleVerir(w,b.baslik,dil))e(yer,`başlık gizliyi ele veriyor: ${w}`);}
   if(b.bilmece){for(const w of kelimeler){const t=L.clues?.[w];if(!t||t!==b.tanim[w])e(yer,`tanım bankadan farklı: ${w}`);else{if(yalin(t,dil).split(/[^A-ZÄÖÜÑß]+/).map(sade).some(x=>x===sade(w)||x.length>3&&w.length>3&&x.slice(0,4)===sade(w).slice(0,4)))e(yer,`tanım cevabı söylüyor: ${w}`);if(t.length>62)e(yer,`tanım uzun (${t.length}): ${w}`);}}}
   else if(L.clues)e(yer,'bilmece olmayan bölümde tanım var');
   const hucreler=[];let cap=0,ters=0;
   for(const [w,r1,c1,r2,c2] of L.placements){
    if(!b.kelimeler.includes(w))e(yer,`bankada olmayan kelime: ${w}`);if(!kural.harf.test(w)||w.length<3||w.length>9)e(yer,`kelime bozuk: ${w}`);
    const uz=w.length-1,dr=(r2-r1)/uz,dc=(c2-c1)/uz;if(![-1,0,1].includes(dr)||![-1,0,1].includes(dc)||!dr&&!dc){e(yer,`doğru üstünde değil: ${w}`);continue;}
    if([...w].some((h,k)=>G[r1+dr*k]?.[c1+dc*k]!==h))e(yer,`tahtada yazmıyor: ${w}`);
    hucreler.push(new Set([...w].map((_,k)=>`${r1+dr*k},${c1+dc*k}`)));if(dr&&dc)cap++;if(dc<0||!dc&&dr<0)ters++;
    if(son.has(w)&&n-son.get(w)<TEKRAR)e(yer,`${w} ${n-son.get(w)} bölüm önce de vardı`);
   }
   if(d.no===1&&b.sira===1&&(cap||ters))e(yer,'ilk bölüm yalnız düz olmalı');if(d.no===1&&b.sira<4&&ters)e(yer,'4. bölümden önce ters kelime');
   if((d.no>1||b.sira>4)&&(!cap||!ters))e(yer,'çapraz ya da ters kelime yok');
   for(const a of kelimeler)for(const c of kelimeler)if(a!==c&&(c.includes(a)||c.includes(tersi(a))))e(yer,`${a}, ${c} içinde de okunuyor`);
   const ara=(k,fn)=>{const h=[...k];for(let r=0;r<R;r++)for(let c=0;c<C;c++)if(G[r][c]===h[0])for(const [y,x] of YON)if(h.every((q,i)=>G[r+y*i]?.[c+x*i]===q)){const yol=h.map((_,i)=>`${r+y*i},${c+x*i}`);if(!hucreler.some(s=>yol.every(a=>s.has(a))))fn();}};
   for(const w of kelimeler)ara(w,()=>e(yer,`${w} tahtada ikinci kez okunuyor`));
   for(const k of UYGUNSUZ[dil])ara(k,()=>e(yer,`uygunsuz dizi: ${k}`));
   for(const w of b.kelimeler)if(!kelimeler.includes(w))ara(w,()=>e(yer,`yedek kelime tahtada okunuyor: ${w}`));
   for(const w of kelimeler)son.set(w,n);
   if(!b.bilmece&&b.sira<20&&kelimeler.length<onceki-1)e(yer,'öncekinden belirgin kolay');if(!b.bilmece)onceki=kelimeler.length;
  }}
}
if(HATA.length){console.error(HATA.join('\n'));console.error(`\n${HATA.length} HATA, ${tahta} tahta`);process.exit(1);}
console.log(`Temiz: ${tahta} tahta, ${Object.keys(DILLER).length} dil`);
