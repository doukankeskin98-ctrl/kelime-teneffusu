/** Deneme dillerinin tahtalarını kurar ve lib/i18n/pilot-data.ts dosyasını yazar. Aynı banka aynı dosyayı verir.
 *  Kullanım: node --experimental-strip-types scripts/i18n/uret.mts [--dil=en,de] [--ozet] [--denetle] */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {kur,type Dil} from './kurucu.mts';
import {DILLER,bankaOku,hedef,TEKRAR,UYGUNSUZ,tersi,eleVerir} from './kurallar.mjs';
type Bolum={band:string;grid:string[];placements:[string,number,number,number,number][];hiddenIds:string[];tier:string;clues?:Record<string,string>};
const hedefDosya=new URL('../../lib/i18n/pilot-data.ts',import.meta.url);
const sonuc:Record<string,unknown>={},ozet:string[]=[];let hata=0;
// Diller birbirinden bağımsızdır: seçim yoksa her biri kendi sürecinde, aynı anda kurulur.
const secili=process.argv.find(a=>a.startsWith('--dil='))?.slice(6).split(','),kanal=process.argv.includes('--kanal');
if(!secili){const parca=await Promise.all((Object.keys(DILLER) as Dil[]).map(dil=>new Promise<{dil:Dil;sonuc:unknown;ozet:string[];hata:number}>((tamam,bozuk)=>{
 const c=fork(fileURLToPath(import.meta.url),[`--dil=${dil}`,'--kanal'],{execArgv:process.execArgv});let gelen=false;
 c.on('message',m=>{gelen=true;tamam(m as never);});c.on('error',bozuk);c.on('exit',k=>{if(!gelen)bozuk(new Error(`${dil}: süreç ${k} koduyla bitti`));});})));
 for(const p of parca){sonuc[p.dil]=p.sonuc;ozet.push(...p.ozet);hata+=p.hata;}}
else for(const dil of Object.keys(DILLER) as Dil[]){
 if(!secili.includes(dil))continue;
 const dunyalar=bankaOku(dil),son=new Map<string,number>(),levels:Record<string,Bolum>={},details:Record<string,unknown>={};
 for(const d of dunyalar){details[d.id]={pieces:d.parca,notes:d.not,bonus:d.bonus};
  for(const b of d.bolumler){
   const t0=performance.now();
   const n=(d.no-1)*20+b.sira,H=hedef(d.no,b.sira,b.bilmece,b.kelimeler.filter(w=>w.length>8).length),dar=Math.min(H.C,H.R),genis=Math.max(H.C,H.R);
   const sec=(haric:Set<string>)=>{const ch:string[]=[];let uzun=0,uc=0;for(const w of b.kelimeler){if(ch.length===H.kelime)break;
    if(haric.has(w)||w.length>genis||n-(son.get(w)??-1e9)<TEKRAR)continue;if(ch.some(c=>c.includes(w)||w.includes(c)||c.includes(tersi(w))||w.includes(tersi(c))))continue;
    if(w.length>dar){if(uzun)continue;uzun++;}if(w.length===3){if(uc>=2)continue;uc++;}ch.push(w);}return ch;};
   let secilen=sec(new Set()),kurulan=secilen.length===H.kelime?kur(dil,`${n}`,secilen,b.kelimeler.filter(w=>!secilen.includes(w)),H):null;
   if(!kurulan)for(const w of [...secilen].sort((a,b)=>b.length-a.length)){const alt=sec(new Set([w]));if(alt.length<H.kelime)continue;const k=kur(dil,`${n}:${w}`,alt,b.kelimeler.filter(x=>!alt.includes(x)),H);if(k){secilen=alt;kurulan=k;break;}}
   if(process.argv.includes('--sure'))console.error(dil,n,Math.round(performance.now()-t0),'ms');
   if(!kurulan){hata++;ozet.push(`${dil} ${d.no}-${b.sira} ${b.baslik}: KURULAMADI (${secilen.length}/${H.kelime} kelime) ${b.kelimeler.filter(w=>!secilen.includes(w)).map(w=>son.has(w)&&n-son.get(w)!<TEKRAR?`${w}<${son.get(w)}`:w).join(' ')}`);continue;}
   for(const w of secilen)son.set(w,n);
   // Gizlenen kelime konunun merkezinden gelir (bankada önde), başlık onu ele vermez, ilk harfi listede tek olur.
   const uygun=secilen.filter(w=>w.length>=4&&w.length<=8&&!eleVerir(w,b.baslik,dil)),ilk=new Set<string>(),gizli:string[]=[];
   for(const w of uygun)if(gizli.length<H.gizli&&!ilk.has(w[0]!)){gizli.push(w);ilk.add(w[0]!);}
   for(const w of uygun)if(gizli.length<H.gizli&&!gizli.includes(w))gizli.push(w);
   if(gizli.length<H.gizli){hata++;ozet.push(`${dil} ${n}: gizli kelime yetmedi`);}
   levels[`${d.id}-${b.sira}`]={band:b.baslik,grid:kurulan.grid.map(r=>r.join('')),placements:secilen.map(w=>{const y=kurulan.yerler.find(y=>y.text===w)!;return [w,y.a[0],y.a[1],y.a[0]+y.d[0]*(w.length-1),y.a[1]+y.d[1]*(w.length-1)];}),
    hiddenIds:gizli.map(w=>`${secilen.indexOf(w)}.0`),tier:H.tier,...(b.bilmece?{clues:Object.fromEntries(secilen.map(w=>[w,b.tanim[w]!]))}:{})};
   ozet.push(`${dil} ${String(n).padStart(2)} ${H.tier.padEnd(7)} ${H.C}×${H.R} ${secilen.length}k ${gizli.length}g  ${b.baslik}: ${secilen.map(w=>gizli.includes(w)?w[0]+'✱':w).join(' ')}`);
  }}
 sonuc[dil]={worlds:dunyalar.map(d=>({number:d.no,id:d.id,title:d.baslik})),details,alphabet:[...new Set(DILLER[dil].dolgu)].join(''),blocked:UYGUNSUZ[dil],levels};
}
if(kanal){const dil=secili![0]!;await new Promise(t=>process.send!({dil,sonuc:sonuc[dil],ozet,hata},t));process.exit(0);}
if(process.argv.includes('--ozet'))console.log(ozet.join('\n'));else console.log(ozet.filter(s=>/KURULAMADI|yetmedi/.test(s)).join('\n')||`${Object.values(sonuc).reduce((n:number,p)=>n+Object.keys((p as {levels:object}).levels).length,0)} tahta kuruldu`);
if(hata){console.error(`${hata} HATA`);process.exit(1);}
// Her dil tek bir JSON metnidir: oyun yalnız seçilen dilin metnini açar, Türkçe oynayan hiçbirini açmaz.
const kod=`// Generated by scripts/i18n/uret.mts from scripts/i18n/dunyalar. Do not edit.\nimport type {Pilot} from './pilot.ts';\nimport type {TrialLanguage} from './language.ts';\nconst DATA:Readonly<Record<TrialLanguage,string>>={\n${Object.entries(sonuc).map(([dil,p])=>` ${dil}:${JSON.stringify(JSON.stringify(p))}`).join(',\n')}\n};\nexport const pilotWorlds=(language:TrialLanguage):Pilot=>JSON.parse(DATA[language]) as Pilot;\n`;
if(process.argv.includes('--denetle')){if(!existsSync(hedefDosya)||readFileSync(hedefDosya,'utf8')!==kod){console.error('pilot-data.ts bankayla aynı değil: uret.mts yeniden çalıştırılmalı.');process.exit(1);}console.log('pilot-data.ts güncel');}
else if(!secili)writeFileSync(hedefDosya,kod);
