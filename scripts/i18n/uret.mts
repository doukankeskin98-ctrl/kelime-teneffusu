/** Deneme dillerinin tahtalarını kurar ve lib/i18n/pilot-data.ts dosyasını yazar. Aynı banka aynı dosyayı verir.
 *  Kullanım: node --experimental-strip-types scripts/i18n/uret.mts [--dil=en,de] [--ozet] [--denetle] */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {hash,random} from '../../lib/game/engine.ts';
import {DILLER,bankaOku,hedef,TEKRAR,UYGUNSUZ,tersi,eleVerir} from './kurallar.mjs';
type Cell=[number,number];type Yer={text:string;a:Cell;d:Cell};
type Bolum={band:string;grid:string[];placements:[string,number,number,number,number][];hiddenIds:string[];tier:string;clues?:Record<string,string>};
const YON:Cell[]=[[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]];
const hedefDosya=new URL('../../lib/i18n/pilot-data.ts',import.meta.url);
/** Bütün yönlerdeki geçişler: [satır, sütun, yön]. */
/** Tahtanın bütün doğruları, iki yönde, tek metin: bir dizi burada geçmiyorsa tahtada da yoktur. */
function dogrular(grid:string[][]):string{const R=grid.length,C=grid[0]!.length,L:string[]=[];
 for(let r=0;r<R;r++)L.push(grid[r]!.map(h=>h||' ').join(''));for(let c=0;c<C;c++)L.push(grid.map(s=>s[c]||' ').join(''));
 for(let k=-(R-1);k<C;k++){let a='',b='';for(let r=0;r<R;r++){if(grid[r]![r+k]!==undefined)a+=grid[r]![r+k]||' ';if(grid[r]![C-1-r-k]!==undefined)b+=grid[r]![C-1-r-k]||' ';}L.push(a,b);}
 const tek=L.join('|');return tek+'|'+[...tek].reverse().join('');}
function gecisler(grid:string[][],text:string){const out:[number,number,Cell][]=[],h=[...text];
 for(let r=0;r<grid.length;r++)for(let c=0;c<grid[0]!.length;c++)if(grid[r]![c]===h[0])for(const d of YON)if(h.every((x,i)=>grid[r+d[0]*i]?.[c+d[1]*i]===x))out.push([r,c,d]);return out;}
type Dil=keyof typeof DILLER;
/** Harfleri uçan (balon) bölümlerde iki ayrı kelimenin harfleri yan yana gelip uygunsuz bir dizi kurabiliyor; o bölüm başka bir çekilişle kurulur. */
const CEKILIS:Record<string,string>={'fr:91':'b','fr:159':'b'};
function kur(dil:Dil,anahtar:string,secilen:string[],yasak:string[],H:ReturnType<typeof hedef>):{grid:string[][];yerler:Yer[];puan:number}|null{
 const yasaklar=[...UYGUNSUZ[dil],...yasak],dolgu=[...DILLER[dil].dolgu],sira=[...secilen].sort((a,b)=>b.length-a.length);let best:{grid:string[][];yerler:Yer[];puan:number}|null=null,sayi=0;
 const harfler=sira.map(w=>[...w].map(h=>h.codePointAt(0)!)),enCok=Math.max(2,Math.ceil(sira.length/4));
 // İlk 260 denemede tek tahta çıkmayan kelime takımı zaten sığmıyordur: vakit kaybetmeden yedeğe geçilir.
 for(let deneme=0;deneme<1500&&sayi<24&&(sayi>0||deneme<260);deneme++){
  const rand=random(hash(`${dil}:${anahtar}${CEKILIS[dil+':'+anahtar]??''}:${deneme}`)),grid=Array.from({length:H.R},()=>Array<string>(H.C).fill('')),yerler:Yer[]=[],say=[0,0,0,0,0,0,0,0];let cap=0,rev=0,adim=0;
  // Tahta aramada düz bir dizidir (0 = boş); böylece binlerce aday hızla denenir.
  const {R,C}=H,duz=new Int32Array(R*C),carpan=H.yon.kes[1]!<9?.6:2,yasakKes=H.yon.kes[1]===0;
  const koy=(i:number):boolean=>{
   if(i===sira.length)return true;if(++adim>1500)return false;
   const w=harfler[i]!,n=w.length,kalan=sira.length-i;if(H.yon.cap[0]!-cap>kalan||H.yon.ters[0]!-rev>kalan)return false;
   const iyi:{r:number;c:number;y:number;s:number}[]=[];
   for(let y=0;y<8;y++){const d=YON[y]!,cr=d[0]!==0&&d[1]!==0,te=y>=4;
    if(cr?cap>=H.yon.cap[1]!:H.yon.cap[0]!-cap>=kalan)continue;if(te?rev>=H.yon.ters[1]!:H.yon.ters[0]!-rev>=kalan)continue;
    if(say[y]!>=enCok)continue;
    const ek=(cr&&cap<H.yon.cap[0]!?2:0)+(te&&rev<H.yon.ters[0]!?2:0),adimlik=d[0]*C+d[1];
    const r0=d[0]<0?n-1:0,r1=d[0]>0?R-n:R-1,c0=d[1]<0?n-1:0,c1=d[1]>0?C-n:C-1;
    for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
     let kes=0,k=0;for(let q=r*C+c;k<n;k++,q+=adimlik){const g=duz[q]!;if(g!==0){if(g!==w[k])break;kes++;}}
     if(k<n||kes===n||yasakKes&&kes)continue;
     const p=kes*carpan+rand()*2.6+ek;
     // Yalnız en iyi beş aday tutulur; eşitlikte önce gelen önde kalır.
     if(iyi.length<5||p>iyi[4]!.s){let at=iyi.length;while(at>0&&p>iyi[at-1]!.s)at--;iyi.splice(at,0,{r,c,y,s:p});if(iyi.length>5)iyi.pop();}}}
   for(const s of iyi){
    const d=YON[s.y]!,cr=d[0]!==0&&d[1]!==0,te=s.y>=4,adimlik=d[0]*C+d[1],once=new Int32Array(n);
    for(let k=0,q=s.r*C+s.c;k<n;k++,q+=adimlik){once[k]=duz[q]!;duz[q]=w[k]!;}
    yerler.push({text:sira[i]!,a:[s.r,s.c],d});say[s.y]!++;if(cr)cap++;if(te)rev++;
    if(koy(i+1))return true;
    yerler.pop();say[s.y]!--;if(cr)cap--;if(te)rev--;for(let k=0,q=s.r*C+s.c;k<n;k++,q+=adimlik)duz[q]=once[k]!;}
   return false;};
  if(!koy(0)||cap<H.yon.cap[0]!||rev<H.yon.ters[0]!||new Set(yerler.map(y=>y.d)).size<H.yon.yonAz)continue;
  for(const y of yerler)[...y.text].forEach((h,k)=>{grid[y.a[0]+y.d[0]*k]![y.a[1]+y.d[1]*k]=h;});
  const kullan=new Map<string,number>();for(const y of yerler)[...y.text].forEach((_,k)=>{const a=`${y.a[0]+y.d[0]*k},${y.a[1]+y.d[1]*k}`;kullan.set(a,(kullan.get(a)??0)+1);});
  const kesisme=[...kullan.values()].filter(n=>n>1).length;if(kesisme<H.yon.kes[0]!||kesisme>H.yon.kes[1]!)continue;
  const icinde=(r:number,c:number,d:Cell,n:number)=>yerler.some(y=>{const h=new Set([...y.text].map((_,k)=>`${y.a[0]+y.d[0]*k},${y.a[1]+y.d[1]*k}`));return Array.from({length:n},(_,k)=>h.has(`${r+d[0]*k},${c+d[1]*k}`)).every(Boolean);});
  const temizMi=()=>{const metin=dogrular(grid);for(const y of yerler)if(gecisler(grid,y.text).some(([r,c,d])=>!icinde(r,c,d,y.text.length)))return false;
   for(const k of yasaklar)if(metin.includes(k)&&gecisler(grid,k).some(([r,c,d])=>!icinde(r,c,d,k.length)))return false;return true;};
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
