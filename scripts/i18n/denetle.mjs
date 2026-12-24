// Çeviri kapısı: node scripts/i18n/denetle.mjs [--liste] [--katalog <dosya>] [--disarida <dosya>]
// Deneme dillerinde açılabilen her dosyadaki her görünür cümle ya çevrilmiş ya da nedeniyle dışarıda bırakılmış olmalı. Eksik varsa çıkış 1.
import {readFileSync,existsSync} from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {sentences} from '../../build/i18n-transform.mjs';
import {LANGUAGES} from '../../lib/i18n/language.ts';import {yaz} from './kurallar.mjs';
const diller=LANGUAGES.slice(1).map(l=>l.id);
const root=fileURLToPath(new URL('../../',import.meta.url));
const option=(name,file)=>{const i=process.argv.indexOf(name);return JSON.parse(readFileSync(i<0?root+file:process.argv[i+1],'utf8'));};
const table=option('--katalog','lib/i18n/catalogue.json'),skip=option('--disarida','scripts/i18n/disarida.json');
/** Görünür olabilecek metin: Türkçe harf, büyük harfle başlayan sözcük, birden çok sözcük, boşlukla eklenen parça ya da değerli kalıp. */
const visible=(text,raw=text)=>{const s=text.trim(),plain=s.replace(/\{\d+\}/g,' ').trim();if(!/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(plain))return false;
 return /[çğıöşüÇĞİÖŞÜâ]/.test(plain)||/^[A-Z][a-z]{2,}/.test(plain)||/[a-z]{2,} [a-z]{2,}/i.test(plain)||/[\d}] [a-z]{2,}/.test(s)||/^\s[a-z]{2,}|[a-z]{2,}\s$/.test(raw);};
const technical=text=>/^[\w./:#?=&%{}-]*[/:#=_][\w./:#?=&%{}-]*$/.test(text)||/^(M|m|l|translate|rotate|scale|url|var|calc|matrix)[ (]?[-\d{.]/.test(text)||/\b(px|deg|svh|auto|solid|none|cubic-bezier)\b/.test(text);
const seen=new Set(),queue=['mobile/main.tsx'];
const resolve=(from,spec)=>{const base=spec.startsWith('@/')?root+spec.slice(2):spec.startsWith('.')?path.resolve(path.dirname(root+from),spec):null;if(!base)return;for(const c of [base,base+'.ts',base+'.tsx',base+'/index.ts'])if(existsSync(c)&&/\.tsx?$/.test(c))return path.relative(root,c);};
while(queue.length){const file=queue.pop();if(seen.has(file))continue;seen.add(file);if(skip.dosyalar[file])continue;
 const code=readFileSync(root+file,'utf8');for(const m of code.matchAll(/(?:^|[\s;}])(import|export)\s+(type\s+)?[^'"()]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^import ['"]([^'"]+)['"]/gm)){if(m[2])continue;const next=resolve(file,m[3]??m[4]??m[5]);if(next)queue.push(next);}}
const missing=[],used=new Set(),compared=new Map();
for(const file of [...seen].sort()){if(skip.dosyalar[file]||file.startsWith('lib/i18n/'))continue;
 const rules=skip.cumleler[file]??[],patterns=rules.filter(r=>r.startsWith('/')).map(r=>new RegExp(r.slice(1,-1))),ignore=new Set(rules.filter(r=>!r.startsWith('/'))),unused=new Set(ignore);
 for(const s of sentences(readFileSync(root+file,'utf8'),root+file)){
  if(s.role==='compare'){compared.set(s.message,(compared.get(s.message)??[]).concat(file+':'+s.line));continue;}if(s.role!=='text')continue;
  if(Object.hasOwn(table,s.message)){used.add(s.message);continue;}if(ignore.has(s.message)){unused.delete(s.message);continue;}if(patterns.some(p=>p.test(s.message)))continue;
  if(s.jsx&&/[a-zçğıöşü]{2,}/i.test(s.message.replace(/\{\d+\}/g,''))||visible(s.message,s.raw)&&!technical(s.message))missing.push([file,s.line,s.message]);}
 for(const u of unused)missing.push([file,0,'disarida.json’da var ama dosyada yok: '+u]);}
const errors=[];
for(const [message,texts] of Object.entries(table)){
 if(texts.length!==diller.length||texts.some(x=>typeof x!=='string'||!x.trim())){errors.push(`her dilde bir çeviri olmalı (${diller.join(', ')}): ${message}`);continue;}
 const slots=text=>[...new Set([...text.matchAll(/\{(\d+)/g)].map(m=>m[1]))].sort().join();
 for(const [i,text] of texts.entries()){const name=diller[i];if(yaz(text,name)!==text)errors.push(`${name}: noktalama boşluğu yanlış (birlestir.mjs düzeltir): ${message}`);if(/\{\d+\|[^}]*$|\{\d+\|[^|}]*\}/.test(text))errors.push(`${name}: tekil/çoğul kalıbı bozuk: ${message} → ${text}`);
  if(slots(text)!==slots(message)&&!skip.degerler?.[message])errors.push(`${name}: değer yerleri farklı: ${message} → ${text}`);}
 if(/[ğışİ]/.test(texts.join(' ').replaceAll('Kelime Teneffüsü','')))errors.push('çeviride Türkçe harf: '+message);
 if(!used.has(message)&&!skip.kullanilmayan?.includes(message))errors.push('katalogda var, kodda yok: '+message);
 if(compared.has(message)&&used.has(message)&&!skip.karsilastirma?.[message])errors.push(`çevrilen cümle kodda değer olarak karşılaştırılıyor: ${message} (${compared.get(message).join(', ')})`);}
if(process.argv.includes('--liste')){let last='';for(const [f,l,m] of missing){if(f!==last)console.log('## '+f);last=f;console.log(l+'\t'+m);}}
for(const e of errors)console.log(e);
console.log(`Çeviri kapısı: ${seen.size} dosya · ${Object.keys(table).length} cümle · eksik ${missing.length} · hata ${errors.length}`);
process.exit(missing.length+errors.length?1:0);
