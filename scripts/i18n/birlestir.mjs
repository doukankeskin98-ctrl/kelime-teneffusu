// node scripts/i18n/birlestir.mjs <liste.txt …>: "Türkçe || English || Deutsch" satırlarını lib/i18n/catalogue.json'a ekler ya da günceller.
import {readFileSync,writeFileSync} from 'node:fs';
const file=new URL('../../lib/i18n/catalogue.json',import.meta.url);
let table={};try{table=JSON.parse(readFileSync(file,'utf8'));}catch{}
for(const path of process.argv.slice(2))for(const line of readFileSync(path,'utf8').split('\n')){
 if(!line.trim())continue;const parts=line.split(' || ').map(s=>s.trim());
 if(parts.length!==3||parts.some(p=>!p))throw new Error('Bozuk satır: '+line);
 table[parts[0]]=[parts[1],parts[2]];
}
writeFileSync(file,'{\n'+Object.entries(table).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n');
console.log(Object.keys(table).length+' cümle');
