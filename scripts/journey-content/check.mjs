import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const here=fileURLToPath(new URL('.',import.meta.url));
const root=fileURLToPath(new URL('../../',import.meta.url));
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit',cwd:root});
const banks=readdirSync(here+'kelime-bankasi').filter(f=>/^yolculuk-v3-dunya-.*\.txt$/.test(f)).sort().map(f=>here+'kelime-bankasi/'+f);
for(const bank of banks)run(here+'araclar/kelime-denetimi.mjs',bank,'--oyun',root);
run('--experimental-strip-types',here+'araclar/tahta-denetimi.mts',root,here+'veri/yerlesim.json','--banka',banks.join(','));
run(here+'generate.mjs');
run('--experimental-strip-types',here+'araclar/zorluk-olcumu.mts',here+'veri/yerlesim.json');
// 53. dünyadan sonrası: 20 bölümlük dünyaların kendi bankası, tablosu ve denetimleri.
const yeni=here+'yeni-dunyalar/',temp=mkdtempSync(join(tmpdir(),'kt-banka-')),merged=join(temp,'banka.txt');
try{
 writeFileSync(merged,readdirSync(yeni+'banka').filter(f=>/^dunya-\d+-.*\.txt$/.test(f)).sort().map(f=>readFileSync(yeni+'banka/'+f,'utf8')).join('\n'));
 run(yeni+'araclar/kelime-denetimi-20.mjs',merged,'--oyun',root,'--ozet');
 run('--no-warnings','--experimental-strip-types',yeni+'araclar/tahta-denetimi-20.mjs',root,merged,yeni+'veri/yerlesim.json');
 run('--no-warnings','--experimental-strip-types',yeni+'araclar/bozuk-girdi-sinamasi.mjs',root,merged,yeni+'veri/yerlesim.json');
}finally{rmSync(temp,{recursive:true,force:true});}
run(yeni+'uret.mjs');
// Mevsim takvimleri: aynı sözlük ve tahta denetimleri, sonra oyuna gömülü tabloyla karşılaştırma.
const mevsim=here+'mevsim/';
for(const file of readdirSync(mevsim).filter(f=>f.endsWith('.txt')).sort()){
 run(yeni+'araclar/kelime-denetimi-20.mjs',mevsim+file,'--oyun',root,'--ozet');
 run('--no-warnings','--experimental-strip-types',yeni+'araclar/tahta-denetimi-20.mjs',root,mevsim+file,mevsim+file.replace('.txt','-yerlesim.json'));
}
run(mevsim+'uret.mjs');
