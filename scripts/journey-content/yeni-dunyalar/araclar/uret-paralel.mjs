/** TASLAK üretimi: dünyaları ayrı süreçlerde kurar (~1,5 dk; tek süreçte ~7 dk). Zorluk eğrisini ve kelime yetersizliğini hızlı görmek içindir.
 *  Dünyalar arası tekrar yalnız ilk kelime seçimine göre bilinir; bir dünya sonradan kelime değiştirirse 40 bölüm kuralı bozulabilir.
 *  Bozulursa listeler ve 1 ile çıkar. Oyuna girecek tablo her zaman uretici-20.mts ile TEK süreçte üretilir.
 *  node uret-paralel.mjs <oyun-kök> <banka.txt> <çıktı-klasörü> <önceki.json …>   (SUREC=4: aynı anda çalışan süreç) */
import {spawn} from 'node:child_process';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const [root,bank,out,...prev]=process.argv.slice(2);const dunyalar=[...readFileSync(bank,'utf8').matchAll(/^@dunya (\d+) /gm)].map(m=>m[1]);
const kuyruk=[...dunyalar],betik=new URL('uretici-20.mts',import.meta.url).pathname,t0=Date.now();let bozuk=0;
const calis=async()=>{for(let d;(d=kuyruk.shift());)await new Promise(ok=>{let err='';const p=spawn(process.execPath,['--no-warnings','--experimental-strip-types',decodeURI(betik),root,bank,`${out}/d${d}`,...prev],{env:{...process.env,DUNYA:d},stdio:['ignore','ignore','pipe']});
 p.stderr.on('data',x=>err+=x);p.on('close',k=>{if(k){bozuk++;console.log(d,'çıkış',k,err.slice(-400));}else console.log(d,Math.round((Date.now()-t0)/1000)+' sn');ok();});});};
mkdirSync(out,{recursive:true});await Promise.all(Array.from({length:+(process.env.SUREC??4)},calis));if(bozuk)process.exit(1);
const levels=dunyalar.flatMap(d=>JSON.parse(readFileSync(`${out}/d${d}/yerlesim.json`,'utf8')).levels).sort((a,b)=>a.n-b.n),iyi=levels.filter(o=>!o.fail),top=f=>iyi.reduce((s,o)=>s+f(o),0),k=top(o=>o.words.length);
const ozet={uretim:'yolculuk-20',bolum:levels.length,hata:levels.length-iyi.length,ortKelime:+(k/iyi.length).toFixed(2),ortGizli:+(top(o=>o.hidden)/iyi.length).toFixed(2),caprazOran:+(top(o=>o.diag)/k).toFixed(2),tersOran:+(top(o=>o.rev)/k).toFixed(2),kesismesiz:iyi.filter(o=>!o.crossings).length,uyarili:iyi.filter(o=>o.uyari).length};
writeFileSync(out+'/yerlesim.json',JSON.stringify({ozet,levels}));console.log(JSON.stringify(ozet));for(const o of levels)if(o.fail||o.uyari)console.log(o.n,o.band,o.fail??o.uyari);let tekrar=0;const son=new Map();for(const o of iyi)for(const x of o.words){const m=son.get(x);if(m!==undefined&&o.n-m<=40){tekrar++;console.log(o.n,x,`${o.n-m} bölüm önce vardı`);}son.set(x,o.n);}process.exit(ozet.hata||tekrar?1:0);
