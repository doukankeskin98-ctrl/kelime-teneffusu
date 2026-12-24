/** Bir kelime takımını tahtaya yerleştirir. Hem dünya bölümleri (uret.mts) hem Oyunlar bölümü (oyun-uret.mts) bunu kullanır. */
import {hash,random} from '../../lib/game/engine.ts';
import {DILLER,UYGUNSUZ} from './kurallar.mjs';
export type Cell=[number,number];export type Yer={text:string;a:Cell;d:Cell};
/** Tahtanın ölçüsü ve sınırları: [en az, en çok] çapraz, ters ve kesişme sayısı; en az kaç ayrı yön. */
export interface Olcu {R:number;C:number;yon:{cap:number[];ters:number[];kes:number[];yonAz:number}}
const YON:Cell[]=[[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]];
/** Bütün yönlerdeki geçişler: [satır, sütun, yön]. */
/** Tahtanın bütün doğruları, iki yönde, tek metin: bir dizi burada geçmiyorsa tahtada da yoktur. */
function dogrular(grid:string[][]):string{const R=grid.length,C=grid[0]!.length,L:string[]=[];
 for(let r=0;r<R;r++)L.push(grid[r]!.map(h=>h||' ').join(''));for(let c=0;c<C;c++)L.push(grid.map(s=>s[c]||' ').join(''));
 for(let k=-(R-1);k<C;k++){let a='',b='';for(let r=0;r<R;r++){if(grid[r]![r+k]!==undefined)a+=grid[r]![r+k]||' ';if(grid[r]![C-1-r-k]!==undefined)b+=grid[r]![C-1-r-k]||' ';}L.push(a,b);}
 const tek=L.join('|');return tek+'|'+[...tek].reverse().join('');}
function gecisler(grid:string[][],text:string){const out:[number,number,Cell][]=[],h=[...text];
 for(let r=0;r<grid.length;r++)for(let c=0;c<grid[0]!.length;c++)if(grid[r]![c]===h[0])for(const d of YON)if(h.every((x,i)=>grid[r+d[0]*i]?.[c+d[1]*i]===x))out.push([r,c,d]);return out;}
export type Dil=keyof typeof DILLER;
/** Harfleri uçan (balon) bölümlerde iki ayrı kelimenin harfleri yan yana gelip uygunsuz bir dizi kurabiliyor; o bölüm başka bir çekilişle kurulur. */
const CEKILIS:Record<string,string>={'fr:91':'b','fr:159':'b'};
export function kur(dil:Dil,anahtar:string,secilen:string[],yasak:string[],H:Olcu):{grid:string[][];yerler:Yer[];puan:number}|null{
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
