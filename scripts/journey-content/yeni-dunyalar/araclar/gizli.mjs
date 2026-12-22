/** Hangi kelime gizlenemez? 67. dünyadan sonra üretici ve tahta denetimi aynı kuralı kullanır (yayımlanan 53–66 değişmez).
 *  1) Başlıkta geçen ya da başlıktaki bir kelimeyle ilk 3 harfi aynı olan kelime: başlık cevabı verir (dans → DANSÇI) ya da yanlış cevaba götürür (limon → LİMAN).
 *  2) banka/gizlenmez.txt: başlıkla bağı zayıf olan kelime. Listede açık durur, gizlenirse tahmin edilemez. */
import {readFileSync} from 'node:fs';
const buyuk=s=>s.toLocaleUpperCase('tr-TR');
const ELLE=new Map(readFileSync(new URL('../banka/gizlenmez.txt',import.meta.url),'utf8').split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('#')).map(s=>{
 const [bolum,kelimeler,neden]=s.split('|').map(x=>x.trim());if(!/^\d+$/.test(bolum)||!kelimeler||!neden)throw new Error('gizlenmez.txt bozuk satır: '+s);return [Number(bolum),new Set(kelimeler.split(/\s+/))];}));
export const GIZLENMEZ=ELLE;
export function gizlenemez(kelime,baslik,bolum,dunya){
 if(dunya<67)return null;
 for(const t of buyuk(baslik).split(/[^A-ZÇĞIİÖŞÜÂÎÛ]+/u)){if(!t)continue;if([...t].length>=3&&[...kelime].slice(0,3).join('')===[...t].slice(0,3).join(''))return 'başlıktaki '+t+' ele veriyor';}
 if(buyuk(baslik).includes(kelime))return 'başlıkta geçiyor';
 if(ELLE.get(bolum)?.has(kelime))return 'gizlenmez.txt';
 return null;}
