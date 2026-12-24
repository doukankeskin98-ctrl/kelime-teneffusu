// node scripts/i18n/birlestir.mjs <liste.txt …>: "Türkçe || English || Deutsch || Español || Français" satırlarını lib/i18n/catalogue.json'a ekler ya da günceller.
import {readFileSync,writeFileSync} from 'node:fs';
import {LANGUAGES} from '../../lib/i18n/language.ts';
import {yaz} from './kurallar.mjs';
const file=new URL('../../lib/i18n/catalogue.json',import.meta.url),diller=LANGUAGES.slice(1).map(l=>l.id);
let table={};try{table=JSON.parse(readFileSync(file,'utf8'));}catch{}
for(const path of process.argv.slice(2))for(const line of readFileSync(path,'utf8').split('\n')){
 if(!line.trim())continue;const [turkce,...parts]=line.split(' || ').map(s=>s.trim());
 if(parts.length!==diller.length||!turkce||parts.some(p=>!p))throw new Error('Bozuk satır: '+line);
 table[turkce]=parts.map((p,i)=>yaz(p,diller[i]));
}
writeFileSync(file,'{\n'+Object.entries(table).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n');
console.log(Object.keys(table).length+' cümle');
