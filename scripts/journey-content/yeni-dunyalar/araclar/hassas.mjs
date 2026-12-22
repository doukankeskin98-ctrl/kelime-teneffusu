/** Aile dostu kelime süzgeci. Kelime denetimi, üretici ve tahta denetimi aynı dosyayı kullanır. */
import {readFileSync} from 'node:fs';
const oku=f=>readFileSync(new URL('../banka/'+f,import.meta.url),'utf8').split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('#')).map(s=>s.split('|').map(x=>x.trim()));
export const LISTE=oku('hassas-kelimeler.txt').map(([kok,tur,es,karar])=>({kok,tur,es,karar}));
for(const k of LISTE)if(!k.kok||!['tam','önek'].includes(k.es)||!['yasak','onay'].includes(k.karar))throw new Error('hassas-kelimeler.txt bozuk satır: '+JSON.stringify(k));
if(LISTE.length<50)throw new Error('hassas kelime listesi beklenenden kısa');
const ONAY=oku('hassas-onay.txt');
export function hassas(kelime,baslik){
 const k=LISTE.find(k=>k.es==='tam'?kelime===k.kok:kelime.startsWith(k.kok));if(!k)return null;
 if(k.karar==='onay'&&ONAY.some(([w,b,why])=>w===kelime&&b===baslik&&why))return null;
 return k;}
const D=[[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,-1],[-1,1]];
const TARA=LISTE.filter(k=>k.karar==='yasak'&&[...k.kok].length>=4).map(k=>k.kok);
/** 67. dünyadan sonra ayrıca taranır (yayımlanan tahtalar donmuştur, geriye dönük uygulanmaz). */
const TARA_67=['PKK','ANAL'];
/** Tahtada 8 yönde rastgele oluşan yasak kelime. Tek bir hedefin kendi yolunda kalan eşleşme sayılmaz. */
export function hassasDiziler(grid,placements,dunya){
 if(!Number.isInteger(dunya))throw new Error('hassasDiziler: dünya numarası gerekli');
 const g=grid.map(r=>[...r]),out=[];
 const paths=placements.map(([t,r1,c1,r2,c2])=>{const dr=Math.sign(r2-r1),dc=Math.sign(c2-c1);return new Set([...t].map((_,k)=>(r1+dr*k)+','+(c1+dc*k)));});
 for(const b of dunya>=67?[...TARA,...TARA_67]:TARA){const w=[...b];for(let r=0;r<g.length;r++)for(let c=0;c<g[0].length;c++)for(const [dr,dc] of D){
  if(!w.every((x,i)=>g[r+dr*i]?.[c+dc*i]===x))continue;const cells=w.map((_,i)=>(r+dr*i)+','+(c+dc*i));
  if(!paths.some(p=>cells.every(x=>p.has(x))))out.push(b);}}
 return out;}
