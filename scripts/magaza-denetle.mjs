// Mağaza metinlerinin Apple sınırları: node scripts/magaza-denetle.mjs [dosya]. Aşan ya da eksik alan varsa çıkış 1.
import {readFileSync} from 'node:fs';
const NAME=11,file=process.argv[2]??'docs/magaza/magaza-metinleri-diller.md',text=readFileSync(file,'utf8');let bad=0;
const say=(ok,row)=>{if(!ok)bad++;console.log((ok?'  ':'✗ ')+row);};
const parts=text.split(/^## /m).slice(1);for(const lang of ['en','de','es','fr'])if(!parts.some(p=>p.startsWith(lang+'\n')))say(false,lang+' yok');
for(const part of parts){
 const lang=part.slice(0,2),field=k=>part.match(new RegExp(`^${k}: (.+)$`,'m'))?.[1]??'',body=part.split(/^metin:\n/m)[1]?.trim()??'';
 const name=field('ad').replace('[AD]','x'.repeat(NAME)),keys=field('anahtar'),words=(field('ad')+' '+field('altbaslik')).toLowerCase().split(/[^\p{L}]+/u);
 for(const [k,value,limit] of [['ad',name,30],['altbaslik',field('altbaslik'),30],['tanitim',field('tanitim'),170],['metin',body,4000]])say(value&&[...value].length<=limit,`${lang} ${k} ${[...value].length}/${limit}`);
 say(keys&&Buffer.byteLength(keys)<=100,`${lang} anahtar ${Buffer.byteLength(keys)}/100 bayt`);
 const twice=keys.toLowerCase().split(',').filter((k,i,a)=>a.indexOf(k)!==i||words.includes(k));say(!twice.length,`${lang} anahtar tekrarı: ${twice.join(', ')||'yok'}`);
 say(!/, /.test(keys),`${lang} anahtarda virgülden sonra boşluk yok`);
}
process.exit(bad?1:0);
