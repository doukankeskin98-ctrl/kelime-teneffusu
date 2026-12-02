// Kayıp stil kapısı (Claude, 2 Aralık 2026).
// Bileşenlerde (components/**/*.tsx, app/**/*.tsx; admin hariç) kullanılan bir CSS sınıfının
// taban sürümde kuralı varken bu sürümde HİÇ kuralı kalmadıysa ihlaldir.
// 0.58.4'te 263 sınıf bu şekilde stilsiz kaldı (Bonus turları, Günlük, Başarımlar, Serbest oyun...).
// Bilerek kitle değiştirilen sınıflar izin listesine gerekçesiyle yazılır.
// Kullanım (depo kökünde):
//   node kayip-stil-kontrolu.mjs <taban-commit> [izin-listesi.json]
//   örn. node kayip-stil-kontrolu.mjs 460fee1
// Çıkış: ihlal varsa 1, yoksa 0. İzin listesi biçimi: {"sinif-adi": "neden artık gerekmiyor"}
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';

const base=process.argv[2];
if(!base){console.error('Taban commit ver (örn. 460fee1).');process.exit(2);}
const allow=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):{};
if(!allow||Array.isArray(allow)||typeof allow!=='object'||Object.values(allow).some(reason=>typeof reason!=='string'||!reason.trim()))throw Error('Each style exception requires a reason.');
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:1e9});

function workFiles(...dirs){
 return git('ls-files','--cached','--others','--exclude-standard','--',...dirs).split('\n').filter(f=>f&&existsSync(f));
}
function cssClasses(rev){
  const files=(rev?git('ls-tree','-r','--name-only',rev,'app').split('\n'):workFiles('app')).filter(f=>f.endsWith('.css')&&!f.startsWith('app/admin'));
  const set=new Set();
  for(const f of files){
    const text=(rev?git('show',`${rev}:${f}`):readFileSync(f,'utf8')).replace(/\/\*[\s\S]*?\*\//g,'');
    for(const m of text.matchAll(/([^{}]+)\{/g))for(const c of m[1].matchAll(/\.([A-Za-z_][\w-]*)/g))set.add(c[1]);
  }
  return set;
}
function usedClasses(){
  const files=workFiles('components','app').filter(f=>f.endsWith('.tsx')&&!f.includes('admin'));
  const used=new Map();
  for(const f of files){
    const text=readFileSync(f,'utf8');
    const chunks=[...text.matchAll(/className=\{?["'`]([^"'`]+)["'`]/g),...text.matchAll(/["'`]([a-z][\w-]*(?: [a-z][\w-]*)*)["'`]/g)].map(m=>m[1]);
    for(const chunk of chunks)for(const c of chunk.split(/\s+/))
      if(/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(c)){if(!used.has(c))used.set(c,new Set());used.get(c).add(f.split('/').at(-1));}
  }
  return used;
}
const before=cssClasses(base),now=cssClasses(),used=usedClasses();
const lost=[...used].filter(([c])=>before.has(c)&&!now.has(c)&&!(c in allow)).sort(([a],[b])=>a.localeCompare(b));
const byFile=new Map();
for(const [c,files] of lost)for(const f of files){if(!byFile.has(f))byFile.set(f,[]);byFile.get(f).push(c);}
for(const [f,cs] of [...byFile].sort((a,b)=>b[1].length-a[1].length))console.log(`${f} (${cs.length}): ${cs.join(' ')}`);
console.log(`\n${lost.length} sınıf kullanılıyor ama ${base} sürümündeki kuralı silinmiş (izin listesi: ${Object.keys(allow).length}).`);
process.exit(lost.length?1:0);
