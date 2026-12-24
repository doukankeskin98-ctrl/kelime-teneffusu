/** Oyunlar bölümünün dil bankası: alıştırma, serbest oyun konuları, hikâyeler, İpucu avı. Üretici ve denetim aynı okumayı kullanır. */
import {readFileSync} from 'node:fs';
import {yaz} from './kurallar.mjs';
/** Serbest oyunun altı basamağı: kelime sayısı ve tahta ölçüsü (satır × sütun). Tahta hiçbir dilde 9×9'u geçmez. */
export const BASAMAK=[{kelime:5,R:8,C:7},{kelime:6,R:8,C:7},{kelime:7,R:9,C:8},{kelime:8,R:9,C:8},{kelime:9,R:9,C:9},{kelime:10,R:9,C:9}];
/** @param {'en'|'de'|'es'|'fr'} dil */
export function oyunlarOku(dil,kok=new URL('./oyunlar/',import.meta.url)){
 /** @type {{alistirma:string[],konular:{id:string,ad:string,alt:string,kelimeler:string[]}[],hikayeler:{id:string,ad:string,alt:string,son:string,hatira:string,adimlar:{kelime:string,ipucu:string,an:string}[]}[],bilmeceler:{id:string,ad:string,maddeler:[string,string][]}[]}} */
 const B={alistirma:[],konular:[],hikayeler:[],bilmeceler:[]};let yer='';
 for(const ham of readFileSync(new URL(dil+'.txt',kok),'utf8').split('\n')){
  const s=yaz(ham.trim(),dil);if(!s||s.startsWith('#'))continue;
  const bas=s.match(/^@(\S+) (.+)$/);
  if(bas){yer=bas[1];const p=bas[2].split('|').map(x=>x.trim());
   if(yer==='alistirma')B.alistirma=p[0].split(/\s+/);
   else if(yer==='konu')B.konular.push({id:p[0],ad:p[1],alt:p[2],kelimeler:[]});
   else if(yer==='hikaye')B.hikayeler.push({id:p[0],ad:p[1],alt:p[2],son:p[3],hatira:p[4],adimlar:[]});
   else if(yer==='bilmece')B.bilmeceler.push({id:p[0],ad:p[1],maddeler:[]});
   else throw new Error(`${dil}: bilinmeyen bölüm: ${s}`);
   if(p.some(x=>!x))throw new Error(`${dil}: boş alan: ${s}`);continue;}
  if(yer==='konu')B.konular.at(-1).kelimeler.push(...s.split(/\s+/));
  else if(yer==='hikaye'){const p=s.split(' = ').map(x=>x.trim());if(p.length!==3)throw new Error(`${dil}: hikâye adımı bozuk: ${s}`);B.hikayeler.at(-1).adimlar.push({kelime:p[0],ipucu:p[1],an:p[2]});}
  else if(yer==='bilmece')for(const x of s.split(/;(?=\s*[\p{Lu}]+=)/u)){const at=x.indexOf('=');if(at<1)throw new Error(`${dil}: tanımsız kelime: ${x}`);B.bilmeceler.at(-1).maddeler.push([x.slice(0,at).trim(),x.slice(at+1).trim()]);}
  else throw new Error(`${dil}: yeri belirsiz satır: ${s}`);
 }
 return B;
}
