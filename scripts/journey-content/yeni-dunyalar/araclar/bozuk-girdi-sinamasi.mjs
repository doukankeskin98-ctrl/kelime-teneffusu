/** Denetimin gerçekten yakaladığını kanıtlar: temiz tablo geçmeli, her bozuk kopya çıkış 1 vermeli. */
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {tmpdir} from 'node:os';import {join} from 'node:path';
const [root,bank,file]=process.argv.slice(2);const dir=mkdtempSync(join(tmpdir(),'bozuk-'));const src=readFileSync(file,'utf8');
const run=(f,b=bank)=>spawnSync(process.execPath,['--no-warnings','--experimental-strip-types',new URL('tahta-denetimi-20.mjs',import.meta.url).pathname.replace(/%20/g,' '),root,b,f],{encoding:'utf8'});
const koy=(g,w,r,c,dr,dc)=>[...w].forEach((x,i)=>{const s=[...g[r+dr*i]];s[c+dc*i]=x;g[r+dr*i]=s.join('');});
const bozuk={
 'kelime değişti':L=>{L[0].words[0]='MASA';L[0].placements[0][0]='MASA';},
 'başlık değişti':L=>{L[4].band='Uzay';},
 'bölüm eksik':L=>{L.pop();},
 'gizli kelime eksik':L=>{L[6].hiddenIds.pop();},
 'harf bozuk':L=>{const [t,r,c]=L[2].placements[0];koy(L[2].grid,t[0]==='Z'?'A':'Z',r,c,0,1);},
 'tanım değişti':L=>{const k=L[3].words[0];L[3].clues[k]='Yanlış tanım';},
 'tahtada ŞARAP':L=>{// tek bir hedefin yolu içinde kalmayan bir satıra yaz (öyle bir yer muaftır)
  const o=L[12],yol=o.placements.map(([t,r1,c1,r2,c2])=>new Set([...t].map((_,k)=>(r1+Math.sign(r2-r1)*k)+','+(c1+Math.sign(c2-c1)*k))));
  const r=o.grid.findIndex((_,r)=>!yol.some(p=>[0,1,2,3,4].every(c=>p.has(r+','+c))));koy(o.grid,'ŞARAP',r,0,0,1);},
 'eski bölümden kelime (KIZAK)':L=>{L[1].words[1]='KIZAK';L[1].placements[1][0]='KIZAK';},
 'zorluk etiketi':L=>{L[18].tier='kolay';},
 'tahtada PKK (67+)':L=>{// 67. dünyada, hiçbir hedefin yolunda olmayan üç hücre yan yana aranır
  const i=(67-53)*20;for(const o of L.slice(i)){const dolu=new Set(o.placements.flatMap(([t,r1,c1,r2,c2])=>[...t].map((_,k)=>(r1+Math.sign(r2-r1)*k)+','+(c1+Math.sign(c2-c1)*k))));
   for(let r=0;r<o.grid.length;r++)for(let c=0;c+2<[...o.grid[0]].length;c++)if([0,1,2].every(k=>!dolu.has(r+','+(c+k)))){koy(o.grid,'PKK',r,c,0,1);return;}}throw new Error('boş üçlü yok');},
 'gizli kelimeyi başlık ele veriyor (67+)':L=>{const o=L.find(o=>o.n===667);o.hiddenIds[0]=o.words.indexOf('DANSÇI')+'.0';},
 'gizlenmez listesindeki kelime gizli (67+)':L=>{const o=L.find(o=>o.n===680);o.hiddenIds[0]=o.words.indexOf('KULAK')+'.0';},
};
let kotu=0;const t=run(file);console.log('temiz tablo →',t.status===0?'geçti':'GEÇMEDİ');if(t.status)kotu++;
for(const [ad,f] of Object.entries(bozuk)){const j=JSON.parse(src);f(j.levels);const p=join(dir,'x.json');writeFileSync(p,JSON.stringify(j));const s=run(p);const ARA={'tahtada ŞARAP':/hassas dizi ŞARAP/,'tahtada PKK (67+)':/hassas dizi PKK/,'gizli kelimeyi başlık ele veriyor (67+)':/gizli DANSÇI: başlıktaki DANS/,'gizlenmez listesindeki kelime gizli (67+)':/gizli KULAK: gizlenmez/};const aranan=ARA[ad]?ARA[ad].test(s.stdout):true;const ok=s.status===1&&aranan;if(!ok)kotu++;console.log(ad,'→',ok?'yakalandı':'KAÇTI');}
process.exit(kotu?1:0);
