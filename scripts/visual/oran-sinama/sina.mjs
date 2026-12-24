// Proves the proportion audit on known input: every defect in bozuk.html must be reported,
// no exemption may hide the cases in delik.html, the paint audit's countdown exemption must not
// spread to other full-screen layers (boya.html), and temiz.html must report nothing. Exits 1 otherwise.
// node scripts/visual/oran-sinama/sina.mjs
import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {launch} from '../chrome.mjs';import {ratioAudit} from '../oran-denetimi.mjs';import {paintAudit} from '../paint-audit.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const page=await launch();let bad=0;
try{
 await page.viewport(390,844,2,{top:47,bottom:34,left:0,right:0});
 await page.goto(pathToFileURL(path.join(here,'bozuk.html')).href,400);
 const broken=await page.evaluate(`(${ratioAudit})({top:47,bottom:34})`);
 const kinds=new Set(broken.map(x=>x.kind));
 for(const k of ['kayık ortalama','kenar kayması','asimetrik kenar','kayık liste','düzensiz boy','düzensiz aralık','kayık düğme yazısı','küçük dokunma alanı','güvenli alan','yazı düğmeye değiyor'])
  if(!kinds.has(k)){bad++;console.log('✗ bozuk girdide yakalanmadı:',k);}else console.log('✓ yakalandı:',k);
 // Exemptions must not hide these: each [kind, text] must be reported on delik.html.
 await page.goto(pathToFileURL(path.join(here,'delik.html')).href,400);
 const holes=await page.evaluate(`(${ratioAudit})({top:47,bottom:34})`);
 for(const [k,t] of [['örtülü düğme','ÖrtülüSimge'],['yazı düğmeye değiyor','KaydırılanUzunYazı'],['yazı düğmeye değiyor','GömülüEtiket'],['yazı düğmeye değiyor','KesikAmaDeğen'],['asimetrik kenar','AsimetrikRozetli']])
  if(!holes.some(x=>x.kind===k&&x.text.includes(t))){bad++;console.log('✗ istisna gizledi:',k,t);}else console.log('✓ istisna gizlemedi:',k,t);
 // Paint audit: only the named countdown may cover the page.
 await page.goto(pathToFileURL(path.join(here,'boya.html')).href,400);
 const paint=await page.evaluate('('+paintAudit.toString()+')()');
 if(!paint.some(x=>x.kind==='örtülü yazı'&&x.text.includes('Gizlenen'))){bad++;console.log('✗ boyama: tam ekran katmandaki düğmenin örttüğü yazı yakalanmadı');}else console.log('✓ boyama: örtülen yazı yakalandı');
 if(paint.some(x=>x.text.includes('Sayaç altında'))){bad++;console.log('✗ boyama: geri sayımın altı yanlış alarm');}else console.log('✓ boyama: geri sayım istisnası');
 // A label that takes no touches is judged like any other: seen on top it is fine, covered it is not.
 if(paint.some(x=>x.text.includes('Dokunmasız sayaç'))){bad++;console.log('✗ boyama: üstte duran dokunmasız yazı yanlış alarm');}else console.log('✓ boyama: üstte duran dokunmasız yazı');
 if(!paint.some(x=>x.kind==='örtülü yazı'&&x.text.includes('Dokunmasız gizli'))){bad++;console.log('✗ boyama: örtülen dokunmasız yazı yakalanmadı');}else console.log('✓ boyama: örtülen dokunmasız yazı yakalandı');
 if(!paint.some(x=>x.kind==='üst üste'&&x.text.includes('Çarpışan'))){bad++;console.log('✗ boyama: çarpışan iki yazı yakalanmadı');}else console.log('✓ boyama: çarpışan iki yazı yakalandı');
 if(paint.some(x=>x.kind==='üst üste'&&x.text.includes('Yakın'))){bad++;console.log('✗ boyama: yalnız satır kutusu değen yazı yanlış alarm');}else console.log('✓ boyama: yalnız satır kutusu değen yazı');
 await page.goto(pathToFileURL(path.join(here,'temiz.html')).href,400);
 const clean=await page.evaluate(`(${ratioAudit})({top:47,bottom:34})`);
 if(clean.length){bad++;console.log('✗ temiz girdide yanlış alarm:',JSON.stringify(clean,null,1));}else console.log('✓ temiz girdi: 0');
}finally{await page.close();}
process.exitCode=bad?1:0;
