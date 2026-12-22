/** 20 bölümlük dünyaların tahta denetimi. Üreticiden bağımsız yeniden sayar. Hata varsa çıkış 1.
 * node --experimental-strip-types tahta-denetimi-20.mjs <oyun-kök> <banka.txt> <yerlesim.json> */
import {readFileSync} from 'node:fs';
import {hedef20,bolumNo} from './zorluk-20.mjs';import {hassas,hassasDiziler} from './hassas.mjs';import {gizlenemez} from './gizli.mjs';
const [root,bankPath,file]=process.argv.slice(2);
const {boardIssues,PRESENTATION_RULES}=await import(root+'/lib/game/board-quality.ts');
const {uygunsuzDiziler}=await import(root+'/scripts/journey-content/araclar/uygunsuz-tarama.mjs');
const {puan}=await import(root+'/scripts/journey-content/araclar/zorluk-tablosu.mjs');
const eski=JSON.parse(readFileSync(root+'/scripts/journey-content/veri/yerlesim.json','utf8')).levels;
const errs=[];const E=(n,m)=>errs.push(n+' '+m);
const banka=new Map();let w=0,id='';
for(const l of readFileSync(bankPath,'utf8').split('\n').map(s=>s.trim())){if(!l||l.startsWith('#'))continue;const m=l.match(/^@dunya (\d+) (\S+)/);if(m){w=+m[1];id=m[2];continue;}
 const [n,t,raw]=l.split('|').map(s=>s.trim());const clue=raw.includes('=');const items=clue?raw.split(';').map(x=>x.split('=').map(s=>s.trim())):raw.split(/\s+/).map(x=>[x]);
 banka.set(bolumNo(w,+n),{id:id+'-'+(+n),w,pos:+n,t,clue,m:new Map(items.map(([k,v])=>[k.replace('!',''),v]))});}
const {levels}=JSON.parse(readFileSync(file,'utf8'));
if(levels.length!==banka.size)E('-',`tabloda ${levels.length}, bankada ${banka.size} bölüm`);
const last=new Map(),titles=new Set(eski.map(l=>l.band));for(const l of eski)for(const x of l.words)last.set(x,l.n);
let prev=null,pw=0;
for(const [i,o] of levels.entries()){const b=banka.get(o.n);if(!b||b.id!==o.id){E(o.n,'kimlik bankada yok: '+o.id);continue;}if(o.fail){E(o.n,o.fail);continue;}
 if(o.n!==[...banka.keys()][i])E(o.n,'sıra bozuk');
 const H=hedef20(b.pos,b.clue,b.w),R=o.grid.length,C=[...o.grid[0]].length,g=o.grid.map(r=>[...r]);
 if(o.band!==b.t)E(o.n,'başlık bankadakinden farklı');if(titles.has(o.band))E(o.n,'başlık tekrar: '+o.band);titles.add(o.band);
 if(R!==H.R||C!==H.C||g.some(r=>r.length!==C))E(o.n,`tahta ${C}×${R}, ${H.C}×${H.R} olmalı`);
 if(g.flat().some(x=>!/^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]$/.test(x)))E(o.n,'alfabe dışı harf');
 if(o.tier!==H.tier)E(o.n,'zorluk etiketi');if(o.words.length!==H.words||new Set(o.words).size!==H.words)E(o.n,`kelime ${o.words.length}, ${H.words} olmalı`);
 if(JSON.stringify(o.words)!==JSON.stringify(o.placements.map(p=>p[0])))E(o.n,'liste ve yerleşim farklı');
 let diag=0,rev=0;const use=new Map(),yon=new Map();
 for(const [t,r1,c1,r2,c2] of o.placements){const dr=Math.sign(r2-r1),dc=Math.sign(c2-c1),n=[...t].length;
  if(r1+dr*(n-1)!==r2||c1+dc*(n-1)!==c2)E(o.n,t+': yol bozuk');
  for(let k=0;k<n;k++){const key=(r1+dr*k)+','+(c1+dc*k);if(g[r1+dr*k]?.[c1+dc*k]!==[...t][k]){E(o.n,t+': tahtada okunmuyor');break;}use.set(key,(use.get(key)??0)+1);}
  if(dr&&dc)diag++;if(dc<0||(dc===0&&dr<0))rev++;yon.set(dr+','+dc,(yon.get(dr+','+dc)??0)+1);
  if(!b.m.has(t))E(o.n,t+': bu başlığın bankasında yok');const h=hassas(t,o.band);if(h)E(o.n,`${t}: hassas (${h.tur})`);
  if(last.has(t)&&o.n-last.get(t)<=40)E(o.n,`${t}: ${o.n-last.get(t)} bölüm önce vardı`);last.set(t,o.n);
  if(b.clue&&o.clues?.[t]!==b.m.get(t))E(o.n,t+': tanım bankadakinden farklı');}
 if(!b.clue&&o.clues)E(o.n,'bilmece değil ama tanım var');
 const Y=H.yon,cross=[...use.values()].filter(v=>v>1).length;
 if(diag<Y.caprazAz||diag>Y.caprazCok)E(o.n,'çapraz '+diag);if(rev<Y.tersAz||rev>Y.tersCok)E(o.n,'ters '+rev);if(yon.size<Y.yonAz||Math.max(...yon.values())>Y.yonCok)E(o.n,'yön dağılımı');if(cross<H.crossMin)E(o.n,'kesişme '+cross);
 const hid=(o.hiddenIds??[]).map(x=>o.words[parseInt(x)]);if(hid.length!==H.hidden||new Set(hid).size!==hid.length||hid.some(x=>!x||[...x].length<4))E(o.n,'gizli kelime sayısı/kimliği');
 for(const x of o.words)if((hid.includes(x)||b.clue)&&o.band.toLocaleUpperCase('tr-TR').includes(x))E(o.n,'başlık '+x+' kelimesini ele veriyor');
 for(const x of hid){const neden=x&&gizlenemez(x,o.band,o.n,b.w);if(neden)E(o.n,`gizli ${x}: ${neden}`);}
 const tg=o.words.map((x,i)=>({id:i+'.0',label:x,text:x,group:i}));
 for(const s of boardIssues({version:2,size:Math.max(R,C),grid:g,targets:tg,placements:o.placements.map(([,a,b,c,d],i)=>({...tg[i],a:[a,b],b:[c,d]}))},PRESENTATION_RULES))E(o.n,'oyun denetimi: '+s.kind+' '+s.text);
 for(const s of uygunsuzDiziler(o.grid,o.placements))E(o.n,'uygunsuz dizi '+s.dizi);for(const s of hassasDiziler(o.grid,o.placements,b.w))E(o.n,'hassas dizi '+s);
 if(b.w!==pw){prev=null;pw=b.w;}
 if(H.zincir){const s=puan({words:o.words.length,letters:o.words.reduce((a,x)=>a+[...x].length,0),diag,rev,crossings:cross,R,C,long:o.words.filter(x=>[...x].length>=8).length,hidden:hid.length});if(prev!==null&&s<prev+1)E(o.n,`zorluk ${s.toFixed(1)}, önceki ${prev.toFixed(1)}`);prev=s;}}
console.log(`Tahta denetimi: ${levels.length} bölüm · HATA ${errs.length}`);for(const e of errs)console.log('  '+e);process.exit(errs.length?1:0);
